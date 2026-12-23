/**
 * npm run cv (and every build): reads my CV, public/cv.pdf, into src/site/cv/cv.json, so the page at /cv
 * is the same sheet: every line where it is on paper, with its words, its bold and its links. To change
 * the CV, replace public/cv.pdf, run this, and commit both.
 *
 * It expects what a one-column CV has: a large name, section headings larger than the text, entries that
 * begin in bold (their dates at the right), and "•" lists. My phone number stays in the PDF: it is not
 * copied to the page.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import * as fontkit from 'fontkit';

const round = (n) => Math.round(n * 100) / 100;

const widthOf = (fonts, text, bold, size) => { const font = fonts[bold ? 'bold' : 'regular']; return (font.layout(text).advanceWidth / font.unitsPerEm) * size; };

/** The words of a page as lines: { x, y (of the baseline, from the top), size, width, runs }. A wide gap starts a new line of its own (a date at the right edge). */
async function readLines(page, fonts) {
  const { height } = page.getViewport({ scale: 1 });
  await page.getOperatorList();
  const { items } = await page.getTextContent();
  const links = (await page.getAnnotations()).filter((a) => a.url).map((a) => ({ url: a.url, rect: a.rect }));
  const bold = new Map();
  const isBold = (name) => { if (!bold.has(name)) bold.set(name, /bold|black|heavy/i.test(page.commonObjs.get(name)?.name ?? '')); return bold.get(name); };
  const pieces = items.filter((i) => i.str).map((i) => {
    const [x, y] = [i.transform[4], i.transform[5]];
    const middle = [x + i.width / 2, y + i.transform[3] * 0.3];
    const link = links.find(({ rect: [a, b, c, d] }) => middle[0] >= a - 0.5 && middle[0] <= c + 0.5 && middle[1] >= b - 1 && middle[1] <= d + 1);
    return { text: i.str, x, y: height - y, size: i.transform[0], width: i.width, bold: isBold(i.fontName), href: i.str.trim() ? link?.url : undefined };
  });
  const rows = [];
  for (const piece of pieces) {
    const row = rows.find((r) => Math.abs(r[0].y - piece.y) < 1.5);
    if (row) row.push(piece); else rows.push([piece]);
  }
  const lines = [];
  for (const row of rows.sort((a, b) => a[0].y - b[0].y)) {
    row.sort((a, b) => a.x - b.x);
    let line = null, end = 0, bullet = false;
    for (const piece of row) {
      // A space as wide as a letter is a gap, not a space.
      if (!piece.text.trim() && piece.width > piece.size * 0.9) continue;
      if (/^\s*•/.test(piece.text) && !line) {
        bullet = true;
        const rest = piece.text.replace(/^\s*•\s*/, '');
        if (!rest) { end = Infinity; continue; }
        // The bullet and its text came as one piece: the text is as wide as its letters, up to the same end.
        const width = widthOf(fonts, rest, piece.bold, piece.size);
        piece.x += piece.width - width; piece.width = width; piece.text = rest;
      }
      if (!line || (piece.x - end > piece.size * 0.9 && piece.text.trim())) {
        if (!piece.text.trim()) { end = piece.x + piece.width; continue; }
        line = { x: piece.x, y: piece.y, size: piece.size, pieces: [], bullet };
        bullet = false;
        lines.push(line);
      } else if (piece.x - end > piece.size * 0.12 && !/\s$/.test(line.pieces.at(-1).text) && !/^\s/.test(piece.text)) line.pieces.push({ ...piece, text: ' ', href: undefined });
      line.pieces.push(piece);
      end = piece.x + piece.width;
      if (piece.text.trim()) line.width = end - line.x;
    }
  }
  return lines;
}

/** Neighbouring words that look the same and lead to the same place, as one. Spaces inside a link belong to it. */
function runs(pieces) {
  const out = [];
  pieces.forEach((piece, i) => {
    const space = !piece.text.trim();
    const before = out.at(-1), after = pieces[i + 1];
    const href = space && before?.href && before.href === after?.href ? before.href : piece.href;
    const isBold = space && before ? before.bold : piece.bold;
    if (before && !!before.bold === !!isBold && before.href === href && (space || Math.abs(before.size - piece.size) < 0.2)) before.text += piece.text;
    else out.push({ text: piece.text, size: space && before ? before.size : piece.size, ...(isBold && { bold: true }), ...(href && { href }) });
  });
  out[0].text = out[0].text.trimStart();
  out.at(-1).text = out.at(-1).text.trimEnd();
  return out.filter((r) => r.text);
}

/** A phone number and the bar beside it go. */
function withoutPhone(list) {
  const at = list.findIndex((r) => r.href?.startsWith('tel:'));
  if (at < 0) return list;
  const rest = list.toSpliced(at, 1);
  if (rest[at] && !rest[at].href && /^\s*\|\s*$/.test(rest[at].text)) rest.splice(at, 1);
  else if (rest[at - 1] && /\|\s*$/.test(rest[at - 1].text)) rest[at - 1].text = rest[at - 1].text.replace(/\s*\|\s*$/, '');
  return rest;
}

export async function readCv(bytes, fonts) {
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array(bytes), fontExtraProperties: true, verbosity: VerbosityLevel.ERRORS }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { width, height } = page.getViewport({ scale: 1 });
    const lines = await readLines(page, fonts);
    const usual = [...lines].map((l) => round(l.size)).sort((a, b) => a - b)[lines.length >> 1];
    const left = Math.min(...lines.map((l) => l.x));
    const blocks = [];
    let named = pages.length > 0, last = null;
    for (const raw of lines) {
      const list = withoutPhone(runs(raw.pieces));
      const text = list.map((r) => r.text).join('');
      const phone = list.reduce((sum, r) => sum + r.text.length, 0) !== runs(raw.pieces).reduce((sum, r) => sum + r.text.length, 0);
      const main = Math.max(...list.map((r) => r.size));
      list.forEach((r) => { if (main - r.size < 0.2) delete r.size; else r.size = round(r.size); });
      const line = { x: round(raw.x), y: round(raw.y), size: round(main), runs: list };
      // How much wider its spaces are set than the font's own, so that a line ends where it does on paper.
      const natural = list.reduce((sum, r) => sum + widthOf(fonts, r.text, r.bold, r.size ?? raw.size), 0);
      const spaces = text.split(' ').length - 1;
      if (!phone && spaces && Math.abs(raw.width - natural) > 0.2) line.space = Math.round(((raw.width - natural) / spaces / raw.size) * 1000) / 1000;
      const start = (kind) => { blocks.push({ kind, lines: [line] }); };
      const block = blocks.at(-1);
      if (raw.bullet) start('item');
      else if (block && last && Math.abs(last.y - raw.y) < 1.5) { line.right = true; block.lines.push(line); if (block.kind === 'text') block.kind = 'entry'; continue; }
      else if (!named && raw.size > usual * 1.5) { start('name'); named = true; }
      else if (raw.size > usual * 1.1 && list.every((r) => r.bold)) start(blocks.at(-1)?.kind === 'name' ? 'title' : 'heading');
      else if (block && Math.abs(block.lines[0].size - line.size) < 0.3 && raw.y - last.y < raw.size * 1.4 && Math.abs(raw.x - last.x) < 3 && !list[0].bold && ['text', 'item'].includes(block.kind)) block.lines.push(line);
      else start('text');
      last = raw;
    }
    pages.push({ width: round(width), height: round(height), left: round(left), blocks });
  }
  const { info } = await doc.getMetadata();
  return { updated: /^D:(\d{4})(\d\d)(\d\d)/.exec(info.ModDate ?? info.CreationDate ?? '')?.slice(1).join('-') ?? null, pages };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { decompress } = await import('wawoff2');
  const font = async (weight) => fontkit.create(Buffer.from(await decompress(await readFile(`src/site/cv/fonts/heros-${weight}.woff2`))));
  const cv = await readCv(await readFile('public/cv.pdf'), { regular: await font('regular'), bold: await font('bold') });
  const count = (kind) => cv.pages.flatMap((p) => p.blocks).filter((b) => b.kind === kind).length;
  if (count('name') !== 1 || count('heading') < 2) throw new Error('public/cv.pdf was read, but not understood: no name or no headings found. See scripts/cv.mjs for what it expects.');
  await writeFile('src/site/cv/cv.json', JSON.stringify(cv, null, 1) + '\n');
  console.log(`CV of ${cv.updated}: ${cv.pages.length} page, ${count('heading')} sections, ${count('entry')} entries.`);
}
