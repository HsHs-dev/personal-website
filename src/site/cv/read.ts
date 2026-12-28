import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

/**
 * Reads my CV out of its PDF: every line where it is on paper, with its words, its bold and its links. The build does it
 * (scripts/cv.mjs), and so does the desk with a new one before it goes online, so both see the same.
 *
 * It expects what a one-column CV has: a large name, section headings larger than the text, entries that begin in bold
 * (their dates at the right), and "•" lists. My phone number stays in the PDF: a link to it is not copied to the page.
 */
export type Run = { text: string; bold?: boolean; size?: number; href?: string };
export type Line = { x: number; y: number; size: number; space?: number; right?: boolean; runs: Run[] };
export type Kind = 'name' | 'title' | 'heading' | 'entry' | 'item' | 'text';
export type Raw = { kind: Kind; lines: Line[] };
export type CvFile = { /** The day the PDF was made. */ updated: string | null; pages: { width: number; height: number; left: number; blocks: Raw[] }[] };
/** How wide some words are in the sheet's own typeface, at a size of 1. */
export type WidthOf = (text: string, bold: boolean) => number;

type RawPiece = { text: string; x: number; y: number; size: number; width: number; bold: boolean; href?: string };
type RawLine = { x: number; y: number; size: number; width: number; pieces: RawPiece[]; bullet: boolean };
type SizedRun = Run & { size: number };

const round = (n: number) => Math.round(n * 100) / 100;

/** The words of a page as lines: { x, y (of the baseline, from the top), size, width, runs }. A wide gap starts a new line of its own (a date at the right edge). */
async function readLines(page: PDFPageProxy, widthOf: WidthOf): Promise<RawLine[]> {
  const { height } = page.getViewport({ scale: 1 });
  await page.getOperatorList();
  const { items } = await page.getTextContent();
  const links = ((await page.getAnnotations()) as { url?: string; rect: number[] }[]).filter((a) => a.url);
  const bold = new Map<string, boolean>();
  const isBold = (name: string) => { if (!bold.has(name)) bold.set(name, /bold|black|heavy/i.test((page.commonObjs.get(name) as { name?: string } | null)?.name ?? '')); return bold.get(name)!; };
  const pieces = items.filter((i): i is TextItem => 'str' in i && !!i.str).map((i): RawPiece => {
    const [, , , up, x, y] = i.transform as number[];
    const middle = [x + i.width / 2, y + up * 0.3];
    const link = links.find(({ rect: [a, b, c, d] }) => middle[0] >= a - 0.5 && middle[0] <= c + 0.5 && middle[1] >= b - 1 && middle[1] <= d + 1);
    return { text: i.str, x, y: height - y, size: i.transform[0] as number, width: i.width, bold: isBold(i.fontName), href: i.str.trim() ? link?.url : undefined };
  });
  const rows: RawPiece[][] = [];
  for (const piece of pieces) {
    const row = rows.find((r) => Math.abs(r[0].y - piece.y) < 1.5);
    if (row) row.push(piece); else rows.push([piece]);
  }
  const lines: RawLine[] = [];
  for (const row of rows.sort((a, b) => a[0].y - b[0].y)) {
    row.sort((a, b) => a.x - b.x);
    let line: RawLine | null = null, end = 0, bullet = false;
    for (const piece of row) {
      // A space as wide as a letter is a gap, not a space.
      if (!piece.text.trim() && piece.width > piece.size * 0.9) continue;
      if (/^\s*•/.test(piece.text) && !line) {
        bullet = true;
        const rest = piece.text.replace(/^\s*•\s*/, '');
        if (!rest) { end = Infinity; continue; }
        // The bullet and its text came as one piece: the text is as wide as its letters, up to the same end.
        const width = widthOf(rest, piece.bold) * piece.size;
        piece.x += piece.width - width; piece.width = width; piece.text = rest;
      }
      if (!line || (piece.x - end > piece.size * 0.9 && piece.text.trim())) {
        if (!piece.text.trim()) { end = piece.x + piece.width; continue; }
        line = { x: piece.x, y: piece.y, size: piece.size, width: 0, pieces: [], bullet };
        bullet = false;
        lines.push(line);
      } else if (piece.x - end > piece.size * 0.12 && !/\s$/.test(line.pieces.at(-1)!.text) && !/^\s/.test(piece.text)) line.pieces.push({ ...piece, text: ' ', href: undefined });
      line.pieces.push(piece);
      end = piece.x + piece.width;
      if (piece.text.trim()) line.width = end - line.x;
    }
  }
  return lines;
}

/** Neighbouring words that look the same and lead to the same place, as one. Spaces inside a link belong to it. */
function runs(pieces: RawPiece[]) {
  const out: SizedRun[] = [];
  pieces.forEach((piece, i) => {
    const space = !piece.text.trim();
    const before = out.at(-1), after = pieces[i + 1];
    const href = space && before?.href && before.href === after?.href ? before.href : piece.href;
    const isBold = space && before ? before.bold : piece.bold;
    if (before && !!before.bold === !!isBold && before.href === href && (space || Math.abs(before.size - piece.size) < 0.2)) before.text += piece.text;
    else out.push({ text: piece.text, size: space && before ? before.size : piece.size, ...(isBold && { bold: true }), ...(href && { href }) });
  });
  out[0].text = out[0].text.trimStart();
  out.at(-1)!.text = out.at(-1)!.text.trimEnd();
  return out.filter((r) => r.text);
}

/** A phone number and the bar beside it go. */
function withoutPhone(list: SizedRun[]) {
  const at = list.findIndex((r) => r.href?.startsWith('tel:'));
  if (at < 0) return list;
  const rest = list.toSpliced(at, 1);
  if (rest[at] && !rest[at].href && /^\s*\|\s*$/.test(rest[at].text)) rest.splice(at, 1);
  else if (rest[at - 1] && /\|\s*$/.test(rest[at - 1].text)) rest[at - 1].text = rest[at - 1].text.replace(/\s*\|\s*$/, '');
  return rest;
}

/** A CV (an open PDF) as a file of blocks, lines and runs: each line where it is on paper. */
export async function readCv(doc: PDFDocumentProxy, widthOf: WidthOf): Promise<CvFile> {
  const pages: CvFile['pages'] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { width, height } = page.getViewport({ scale: 1 });
    const lines = await readLines(page, widthOf);
    const usual = [...lines].map((l) => round(l.size)).sort((a, b) => a - b)[lines.length >> 1];
    const left = Math.min(...lines.map((l) => l.x));
    const blocks: Raw[] = [];
    let named = pages.length > 0, last: RawLine | null = null;
    for (const raw of lines) {
      const list = withoutPhone(runs(raw.pieces));
      if (!list.length) continue;
      const text = list.map((r) => r.text).join('');
      const phone = list.reduce((sum, r) => sum + r.text.length, 0) !== runs(raw.pieces).reduce((sum, r) => sum + r.text.length, 0);
      const main = Math.max(...list.map((r) => r.size));
      // (Only what is smaller than its line keeps a size of its own.)
      const own: Run[] = list.map(({ size, ...run }) => (main - size < 0.2 ? run : { text: run.text, size: round(size), ...(run.bold && { bold: true }), ...(run.href && { href: run.href }) }));
      const line: Line = { x: round(raw.x), y: round(raw.y), size: round(main), runs: own };
      // How much wider its spaces are set than the font's own, so that a line ends where it does on paper.
      const natural = own.reduce((sum, r) => sum + widthOf(r.text, !!r.bold) * (r.size ?? raw.size), 0);
      const spaces = text.split(' ').length - 1;
      if (!phone && spaces && Math.abs(raw.width - natural) > 0.2) line.space = Math.round(((raw.width - natural) / spaces / raw.size) * 1000) / 1000;
      const start = (kind: Kind) => { blocks.push({ kind, lines: [line] }); };
      const block = blocks.at(-1);
      if (raw.bullet) start('item');
      else if (block && last && Math.abs(last.y - raw.y) < 1.5) { line.right = true; block.lines.push(line); if (block.kind === 'text') block.kind = 'entry'; continue; }
      else if (!named && raw.size > usual * 1.5) { start('name'); named = true; }
      else if (raw.size > usual * 1.1 && list.every((r) => r.bold)) start(blocks.at(-1)?.kind === 'name' ? 'title' : 'heading');
      else if (block && Math.abs(block.lines[0].size - line.size) < 0.3 && last && raw.y - last.y < raw.size * 1.4 && Math.abs(raw.x - last.x) < 3 && !list[0].bold && ['text', 'item'].includes(block.kind)) block.lines.push(line);
      else start('text');
      last = raw;
    }
    pages.push({ width: round(width), height: round(height), left: round(left), blocks });
  }
  const { info } = (await doc.getMetadata()) as { info: { ModDate?: string; CreationDate?: string } };
  return { updated: /^D:(\d{4})(\d\d)(\d\d)/.exec(info.ModDate ?? info.CreationDate ?? '')?.slice(1).join('-') ?? null, pages };
}

/** Why the page can't be made from it, in words, or null. */
export function unreadable({ pages }: CvFile): string | null {
  const count = (kind: Kind) => pages.flatMap((p) => p.blocks).filter((b) => b.kind === kind).length;
  if (!pages.some((p) => p.blocks.length)) return 'there is no text in it (a scan, or a picture of a CV)';
  if (!count('name')) return 'my name was not found: it has to be the largest line, at the top';
  if (count('name') > 1 || count('heading') < 2) return 'its sections were not found: their headings have to be bold, and larger than the text';
  return null;
}
