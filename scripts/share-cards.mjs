// Link previews: one picture per page, 1200x630, drawn at build time from the cards listed in
// src/content/share.ts. Each is an SVG laid out here (text measured with fontkit, so titles wrap and
// shrink to fit, Arabic included), rendered by resvg with the site's own fonts, saved as a JPEG.
//
// The layout, on a 4px grid: a 64px margin; the words on the left (a line above the title, the title,
// a line or two under it), the page's picture on the right (x 736 to 1136), and along the bottom
// Hassan's portrait, the site's name and its address, the same on every card.
import { Resvg } from '@resvg/resvg-js';
import { decompress } from 'wawoff2';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const W = 1200, H = 630, M = 64;
const COLUMN = 640; // the words' width when there is a picture beside them
const ZONE = { x: 736, y: 64, w: 400, h: 468 }; // the picture's room

export const palettes = {
  home: { bg: '#13232b', deep: '#0b161b', ink: '#f6ecd6', muted: '#b4c0bb', accent: '#ebc878', glow: '#ffcf8a' },
  about: { bg: '#121529', deep: '#090b16', ink: '#f3eedf', muted: '#aeb3cb', accent: '#ffe08a', glow: '#ffd36e' },
  work: { bg: '#21160f', deep: '#120c08', ink: '#f6e9da', muted: '#c8b19f', accent: '#eaaa5c', glow: '#ffb870' },
  library: { bg: '#1c2822', deep: '#111a15', ink: '#f1ead6', muted: '#a9b8a7', accent: '#9fd6a9', glow: '#ffd68c' },
  garden: { bg: '#10241f', deep: '#091512', ink: '#eef3e2', muted: '#a6bfb0', accent: '#d8f07a', glow: '#d8f07a' },
  // The Contact page's front door: painted boards in the sky's blue.
  contact: { bg: '#a9cce2', deep: '#7fb0d2', ink: '#15304a', muted: '#2f4f69', accent: '#a82f24', glow: '#fff6d8', behind: '#f8efdc' },
  plain: { bg: '#1b1d28', deep: '#101118', ink: '#f2ede2', muted: '#b2b5c2', accent: '#ffb39a', glow: '#ffcf8a' },
};

// ——— Fonts: the site's own, unpacked once from the woff2 files Fontsource ships ———
const FONT_FILES = {
  'Fraunces:600': ['fraunces/files/fraunces-latin-600-normal', 'fraunces/files/fraunces-latin-ext-600-normal'],
  'Bricolage Grotesque:400': ['bricolage-grotesque/files/bricolage-grotesque-latin-400-normal', 'bricolage-grotesque/files/bricolage-grotesque-latin-ext-400-normal'],
  'Bricolage Grotesque:600': ['bricolage-grotesque/files/bricolage-grotesque-latin-600-normal', 'bricolage-grotesque/files/bricolage-grotesque-latin-ext-600-normal'],
  'Aref Ruqaa:400': ['aref-ruqaa/files/aref-ruqaa-arabic-400-normal', 'aref-ruqaa/files/aref-ruqaa-latin-400-normal'],
  'Aref Ruqaa:700': ['aref-ruqaa/files/aref-ruqaa-arabic-700-normal', 'aref-ruqaa/files/aref-ruqaa-latin-700-normal'],
};
async function loadFonts(cache) {
  await mkdir(cache, { recursive: true });
  const files = [], faces = {};
  for (const [key, parts] of Object.entries(FONT_FILES)) {
    faces[key] = [];
    for (const part of parts) {
      const ttf = join(cache, part.split('/').pop() + '.ttf');
      // (The static @fontsource packages are read from disk here, not imported: keep them in package.json.)
      if (!existsSync(ttf)) await writeFile(ttf, Buffer.from(await decompress(await readFile('node_modules/@fontsource/' + part + '.woff2'))));
      files.push(ttf);
      faces[key].push(fontkit.create(await readFile(ttf)));
    }
  }
  return { files, faces };
}

// Handwriting, for the envelope: one file with every weight in it.
const CAVEAT = 'node_modules/@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2';

const arabic = /[\u0600-\u06FF]/;

export async function createRenderer({ cache = 'node_modules/.cache/share-fonts', publicDir = 'public' } = {}) {
  const { files, faces } = await loadFonts(cache);
  faces['Caveat:600'] = [fontkit.create(Buffer.from(await decompress(await readFile(CAVEAT)))).getVariation({ wght: 600 })];
  // Text is shaped here (fontkit: kerning, Arabic joining) and drawn as outlines, so what is drawn is
  // exactly what was measured. Each letter comes from the first of the font's files that has it (the
  // Latin and Latin Extended halves Fontsource ships), Arabic from Aref Ruqaa.
  const shapes = new Map();
  function shape(text, key, size, spacing = 0) {
    const cacheKey = key + '|' + size + '|' + spacing + '|' + text;
    if (shapes.has(cacheKey)) return shapes.get(cacheKey);
    const arabicFaces = faces[key.startsWith('Aref') ? key : key.endsWith('400') ? 'Aref Ruqaa:400' : 'Aref Ruqaa:700'];
    const pick = (ch) => {
      const list = arabic.test(ch) ? arabicFaces : faces[key];
      return list.find((face) => face.hasGlyphForCodePoint(ch.codePointAt(0))) ?? list[0];
    };
    // Runs of letters from one face (a space keeps to the face before it).
    const runs = [];
    for (const ch of text) {
      const face = ch === ' ' && runs.length ? runs.at(-1).face : pick(ch);
      if (runs.length && runs.at(-1).face === face) runs.at(-1).text += ch;
      else runs.push({ face, text: ch });
    }
    // A line that starts in Arabic reads right to left: its runs are laid out from the right.
    if (arabic.test(text.trimStart()[0] ?? '')) runs.reverse();
    let x = 0, d = '';
    for (const run of runs) {
      const rtl = arabic.test(run.text);
      const glyphs = run.face.layout(run.text, undefined, rtl ? 'arab' : undefined, undefined, rtl ? 'rtl' : 'ltr');
      const k = size / run.face.unitsPerEm;
      glyphs.glyphs.forEach((glyph, i) => {
        const at = glyphs.positions[i];
        d += glyph.path.scale(k, -k).translate(x + at.xOffset * k, -at.yOffset * k).toSVG();
        x += at.xAdvance * k + spacing;
      });
    }
    const out = { d, width: Math.max(0, x - spacing) };
    shapes.set(cacheKey, out);
    return out;
  }
  const width = (text, key, size) => shape(text, key, size).width;
  /** A line of text as a filled outline, its start (or middle, or end) at x, its baseline at y. */
  function text(line, key, size, x, y, fill, { anchor = 'start', spacing = 0 } = {}) {
    const { d, width: w } = shape(line, key, size, spacing);
    const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    return `<path transform="translate(${left.toFixed(1)} ${y})" d="${d}" fill="${fill}"/>`;
  }

  /** Words into lines no wider than max; a last line that would not fit ends in an ellipsis. */
  function wrap(text, font, size, max, lines) {
    const words = text.split(/\s+/).filter(Boolean), out = [];
    let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (width(next, font, size) <= max || !line) line = next;
      else { out.push(line); line = word; }
    }
    if (line) out.push(line);
    if (out.length <= lines) return { lines: out, cut: false };
    const kept = out.slice(0, lines);
    let last = kept[lines - 1];
    while (last && width(last + '…', font, size) > max) last = last.replace(/\s*\S+$/, '');
    kept[lines - 1] = last + '…';
    return { lines: kept, cut: true };
  }

  const images = new Map();
  /** A picture from public/ as a PNG data URI, at most `box` px on its longer side, with its size. */
  async function picture(src, box = 900) {
    const key = src + '|' + box;
    if (images.has(key)) return images.get(key);
    const path = join(publicDir, src.replace(/^\//, '').split('?')[0]);
    if (!existsSync(path)) return null;
    const image = sharp(path).resize(box, box, { fit: 'inside', withoutEnlargement: true }).png();
    const { data, info } = await image.toBuffer({ resolveWithObject: true });
    const out = { href: 'data:image/png;base64,' + data.toString('base64'), w: info.width, h: info.height };
    images.set(key, out);
    return out;
  }

  /** The title: the largest size (76 down to 44) at which it fits the column in three lines; Arabic, in
   *  Aref Ruqaa, set 1.3 times larger (it is small on its body). */
  function fitTitle(title, column) {
    const rtl = arabic.test(title), font = rtl ? 'Aref Ruqaa:700' : 'Fraunces:600';
    let fit;
    for (const size of [76, 68, 60, 52, 44]) {
      const shown = size * (rtl ? 1.3 : 1);
      fit = { size, shown, rtl, font, ...wrap(title, font, shown, column, 3) };
      if (!fit.cut) break;
    }
    return fit;
  }

  async function svg(card, extras = {}) {
    const p = palettes[card.palette] ?? palettes.plain;
    const hasPicture = !!card.picture;
    const column = hasPicture ? COLUMN : W - 2 * M;
    const title = fitTitle(card.title, column);
    const { rtl, font: titleFont } = title;
    const shown = title.shown;
    const lead = Math.round(shown * (rtl ? 1.3 : 1.08));
    const titleTop = 136 + Math.round(shown * (rtl ? 0.62 : 0.74)); // the title's top 32px under the line above it
    const titleBottom = titleTop + lead * (title.lines.length - 1);
    const textTop = titleBottom + 64;
    const textLines = card.text ? Math.max(0, Math.min(3, Math.floor((488 - textTop) / 40) + 1)) : 0;
    const words = card.text && textLines ? wrap(card.text, 'Bricolage Grotesque:400', 28, column, textLines) : { lines: [] };
    const face = await picture('/brand/hall-face-128.webp', 96);

    const parts = [];
    parts.push(`<defs>
      <radialGradient id="glow" cx="0.78" cy="0.42" r="0.62"><stop offset="0" stop-color="${p.glow}" stop-opacity="0.22"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="${p.deep}" stop-opacity="0"/><stop offset="1" stop-color="${p.deep}" stop-opacity="0.85"/></linearGradient>
      <radialGradient id="door-light" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#fff3d6"/><stop offset="1" stop-color="#ffb860"/></radialGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#000" flood-opacity="0.55"/></filter>
      <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <radialGradient id="halo"><stop offset="0" stop-color="${p.glow}" stop-opacity="0.3"/><stop offset="0.5" stop-color="${p.glow}" stop-opacity="0.1"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
      <clipPath id="portrait"><rect x="${M}" y="532" width="48" height="48" rx="12"/></clipPath>
    </defs>`);
    parts.push(`<rect width="${W}" height="${H}" fill="${p.bg}"/>`);
    parts.push(texture(card, p));
    parts.push(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`);
    const drawing = hasPicture ? await drawPicture(card.picture, p, extras) : '', fade = `<rect width="${W}" height="${H}" fill="url(#fade)"/>`;
    parts.push(...(card.picture?.kind === 'envelope' ? [fade, drawing] : [drawing, fade]));

    // The words.
    parts.push(`<rect x="${M}" y="94" width="12" height="12" rx="3" fill="${p.accent}"/>`);
    parts.push(text(card.eyebrow.toUpperCase(), 'Bricolage Grotesque:600', 20, M + 24, 106, p.accent, { spacing: 3.2 }));
    // Arabic reads from the right, but the card's words all start on its left edge: each line is set
    // right to left and placed so its start (its right end) lands where its width says.
    title.lines.forEach((line, i) => parts.push(text(line, titleFont, shown, M, titleTop + i * lead, p.ink)));
    words.lines.forEach((line, i) => parts.push(text(line, 'Bricolage Grotesque:400', 28, M, textTop + i * 40, p.muted)));

    // Along the bottom: the portrait, the name, the address (and a note's dates).
    if (face) {
      parts.push(`<rect x="${M}" y="532" width="48" height="48" rx="12" fill="${p.behind ?? p.accent}" opacity="0.9"/>`);
      parts.push(`<image href="${face.href}" x="${M}" y="532" width="48" height="48" clip-path="url(#portrait)" preserveAspectRatio="xMidYMid slice"/>`);
    }
    parts.push(text('Hassan’s Digital Space', 'Bricolage Grotesque:600', 22, M + 64, 553, p.ink));
    parts.push(text('hshsdev.pages.dev' + (card.aside ? '  ·  ' + card.aside : ''), 'Bricolage Grotesque:400', 20, M + 64, 580, p.muted));

    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('\n')}</svg>`;
  }

  /** The room's own surface, faintly: the hall's stars, the library's panelling, the garden's fireflies. */
  function texture(card, p) {
    let seed = 7;
    for (const ch of card.path || 'home') seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const out = [];
    if (card.palette === 'library') {
      for (let x = 0; x < W; x += 96) out.push(`<rect x="${x}" y="0" width="4" height="${H}" fill="#000" opacity="0.14"/>`);
    } else if (card.palette === 'contact') {
      for (let x = 30; x < W; x += 176) out.push(`<rect x="${x}" y="0" width="3" height="${H}" fill="#143a58" opacity="0.17"/><rect x="${x + 3}" y="0" width="3" height="${H}" fill="#fff" opacity="0.28"/>`);
    } else if (card.palette === 'garden') {
      for (let i = 0; i < 16; i++) {
        const x = random() * W, y = random() * 520, r = 2 + random() * 2;
        out.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r * 3).toFixed(1)}" fill="${p.accent}" opacity="0.12" filter="url(#soft)"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${p.accent}" opacity="0.55"/>`);
      }
    } else {
      for (let i = 0; i < 28; i++) {
        const x = random() * W, y = random() * 500, s = random() < 0.2 ? 6 : 4;
        out.push(`<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${s}" height="${s}" fill="${p.ink}" opacity="${(0.12 + random() * 0.18).toFixed(2)}"/>`);
      }
    }
    return out.join('');
  }

  async function drawPicture(pic, p, extras) {
    const cx = ZONE.x + ZONE.w / 2;
    if (pic.kind === 'door' || pic.kind === 'portrait') {
      // The doorway stands on the bottom of the picture's room, its warm light spilling around it.
      const scale = 4.4, w = 60 * scale, h = 96 * scale, x = cx - w / 2, y = ZONE.y + ZONE.h - h + 8;
      const halo = `<ellipse cx="${cx}" cy="${y + h * 0.6}" rx="${w * 1.3}" ry="${h * 0.8}" fill="url(#halo)"/>`;
      if (pic.kind === 'door') return halo + `<g transform="translate(${x} ${y}) scale(${scale})" filter="url(#shadow)">${extras.door(pic.door)}</g>`;
      // Home: Hassan himself in the lit doorway.
      const face = await picture('/brand/hall-face-384.webp', 384);
      const aw = 300, ah = 440, ax = cx - aw / 2, ay = ZONE.y + ZONE.h - ah + 8, r = aw / 2;
      const arch = (inset) => `M${ax + inset} ${ay + ah} V${ay + r} A${r - inset} ${r - inset} 0 0 1 ${ax + aw - inset} ${ay + r} V${ay + ah} Z`;
      return halo + `<g filter="url(#shadow)"><path d="${arch(0)}" fill="#4a2b1a"/><path d="${arch(16)}" fill="#efb85c"/><path d="${arch(40)}" fill="#ffd98f"/></g>` +
        (face ? `<image href="${face.href}" x="${cx - 130}" y="${ay + ah - 290}" width="260" height="260" preserveAspectRatio="xMidYMax meet"/>` : '') +
        `<rect x="${ax - 16}" y="${ay + ah - 8}" width="${aw + 32}" height="12" rx="2" fill="#4a2b1a"/>`;
    }
    if (pic.kind === 'envelope') {
      // The Contact page's own envelope (contact.css): airmail, with a real stamp, waiting for a name. Wider than the pictures of other cards, as its words are few.
      const w = 568, h = 376, edge = 16, x = W - M - w + 16, y = 112, pen = '#1d3a78', stamp = await picture(pic.stamp, 500), high = 104, wide = high * stamp.w / stamp.h;
      const colours = ['#c23a2e', '#f8efdc', '#2a4f92', '#f8efdc'];
      let edging = '';
      for (let i = 0, at = -h; at < w + h; i++, at += 26) edging += `<path d="M${at} ${h} L${at + h} 0 H${at + h + 26.5} L${at + 26.5} ${h} Z" fill="${colours[i % 4]}"/>`;
      const line = (words, top, length) => text(words, 'Caveat:600', 30, 48, top - 12, '#5a6f9d') + `<rect x="40" y="${top}" width="${length}" height="1.5" fill="#6b5a45" opacity="0.45"/>`;
      return `<clipPath id="envelope"><rect width="${w}" height="${h}" rx="6"/></clipPath><linearGradient id="paper" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#fcf6e8"/><stop offset="1" stop-color="#f5ead3"/></linearGradient>
        <filter id="lies" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="20" stdDeviation="16" flood-color="#0f1e32" flood-opacity="0.42"/></filter><filter id="stuck" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#141e32" flood-opacity="0.45"/></filter>
        <g transform="rotate(3 ${x + w / 2} ${y + h / 2}) translate(${x} ${y})"><rect width="${w}" height="${h}" rx="6" fill="#f8efdc" filter="url(#lies)"/><g clip-path="url(#envelope)">${edging}</g>
        <rect x="${edge}" y="${edge}" width="${w - 2 * edge}" height="${h - 2 * edge}" fill="url(#paper)"/>
        ${line('Your name', 88, 232)}${line('Email, for a reply', 144, 232)}
        <image href="${stamp.href}" x="${w - 40 - wide}" y="40" width="${wide}" height="${high}" transform="rotate(1.5 ${w - 40 - wide / 2} 92)" filter="url(#stuck)"/>
        ${pic.to.map((words, i) => text(words, 'Caveat:600', 42, 216, 228 + i * 48, pen)).join('')}</g>`;
    }
    if (pic.kind === 'cover') {
      const h = 420, w = Math.min(340, Math.round(h * pic.aspect)), x = cx - w / 2, y = ZONE.y + (ZONE.h - h) / 2 - 4;
      const image = pic.src ? await picture(pic.src, 840) : null;
      const shade = `<linearGradient id="spine" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0.35"/><stop offset="0.05" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.09" stop-color="#000" stop-opacity="0"/></linearGradient>`;
      let face;
      if (image) face = `<image href="${image.href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
      else {
        // No cover found: a cloth binding with its title stamped in gold.
        const fontKey = arabic.test(pic.title) ? 'Aref Ruqaa:700' : 'Fraunces:600';
        const lines = wrap(pic.title, fontKey, 34, w - 64, 4).lines;
        face = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${pic.spine}"/><rect x="${x + 16}" y="${y + 16}" width="${w - 32}" height="${h - 32}" fill="none" stroke="#e8c97a" stroke-opacity="0.6" stroke-width="2"/>` +
          lines.map((line, i) => text(line, fontKey, 34, cx, y + h / 2 - ((lines.length - 1) * 44) / 2 + i * 44 + 12, '#f0d68f', { anchor: 'middle' })).join('');
      }
      return `<defs>${shade}</defs><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#000" filter="url(#shadow)"/>` +
        `<clipPath id="cover"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/></clipPath><g clip-path="url(#cover)">${face}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#spine)"/></g>`;
    }
    if (pic.kind === 'shot') {
      const image = await picture(pic.src, 900);
      if (!image) return '';
      const scale = Math.min(ZONE.w / image.w, 420 / image.h), w = Math.round(image.w * scale), h = Math.round(image.h * scale);
      const x = cx - w / 2, y = ZONE.y + (ZONE.h - h) / 2;
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="#000" filter="url(#shadow)"/>` +
        `<clipPath id="shot"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16"/></clipPath>` +
        `<image href="${image.href}" x="${x}" y="${y}" width="${w}" height="${h}" clip-path="url(#shot)" preserveAspectRatio="xMidYMid slice"/>` +
        `<rect x="${x + 0.75}" y="${y + 0.75}" width="${w - 1.5}" height="${h - 1.5}" rx="15.25" fill="none" stroke="${p.ink}" stroke-opacity="0.16" stroke-width="1.5"/>`;
    }
    if (pic.kind === 'drawing') {
      // A note's drawing on a sheet of paper; until it is drawn, a painted bed (the one on the note's card).
      const w = ZONE.w, h = 340, x = ZONE.x, y = ZONE.y + (ZONE.h - h) / 2;
      const image = pic.src && !pic.src.endsWith('.svg') ? await picture(pic.src, 900) : null;
      const bed = image ? null : await picture(`/garden/paint/cover-${extras.bedOf(pic.seed)}-night.webp`, 1100);
      const inner = image ? `<image href="${image.href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`
        : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#16302a"/><image href="${bed.href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax slice"/>`;
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#000" filter="url(#shadow)"/><clipPath id="sheet"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20"/></clipPath>` +
        `<g clip-path="url(#sheet)">${inner}</g><rect x="${x + 0.75}" y="${y + 0.75}" width="${w - 1.5}" height="${h - 1.5}" rx="19.25" fill="none" stroke="${p.ink}" stroke-opacity="0.14" stroke-width="1.5"/>`;
    }
    return '';
  }

  /** Draw one card to a JPEG. */
  async function render(card, out, extras) {
    const markup = await svg(card, extras);
    const png = new Resvg(markup, { fitTo: { mode: 'width', value: W }, font: { fontFiles: files, loadSystemFonts: false, defaultFontFamily: faces['Bricolage Grotesque:600'][0].name.records.preferredFamily?.en } }).render().asPng();
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, await sharp(png).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());
    return markup;
  }

  return { render, svg, wrap, width, fitTitle };
}
