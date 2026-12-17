import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

/** Covers are saved this tall at most: sharp on high-density screens when a book is drawn out. */
export const COVER_HEIGHT = 900;

/**
 * What a downloaded picture is: its size, and whether it is a real cover at all. Catalogues answer a
 * missing cover with a 1-pixel image or a grey "image not available" card; those have almost no detail
 * (low entropy), and are refused. A picture someone chose themselves is trusted further: a plain
 * typographic cover (black words on white, as Steal Like an Artist has) has little entropy too, so only
 * a picture of one flat colour is refused then.
 */
export async function inspectCover(bytes, { chosen = false } = {}) {
  const { width = 0, height = 0 } = await sharp(bytes, { failOn: 'error' }).metadata();
  if (width < 80 || height < 100) throw new Error('not a usable cover (' + width + '×' + height + ')');
  const { entropy, channels } = await sharp(bytes).stats();
  const flat = channels.slice(0, 3).every((channel) => channel.stdev < 4);
  // A catalogue's "no image" card is small as well as plain; a real cover can be mostly white (Outliers
  // is), so only a small plain picture, or one of a single flat colour, is taken for a placeholder.
  if (flat || (!chosen && entropy < 2.2 && height < 260)) throw new Error('a placeholder, not a cover');
  const aspect = width / height;
  // Books are portrait: about 0.5 to 0.88 as wide as they are tall. Square or landscape pictures are
  // usually a crop or a promotional image, so they rank lower.
  const shape = aspect >= 0.5 && aspect <= 0.88 ? 1 : 0.45;
  return { width, height, score: Math.min(height, 1600) * shape };
}

/**
 * A cover, made ready for the shelf: resized to at most COVER_HEIGHT and saved as WebP, with the colour
 * its spine will have (the average of the edge the spine is on: the left for left-to-right books, the
 * right for Arabic and other right-to-left ones), kept to a believable cloth or board shade.
 */
export async function processCover(bytes, { rtl = false, chosen = false } = {}) {
  const { width, height } = await inspectCover(bytes, { chosen });
  const webp = await sharp(bytes).rotate().resize({ height: COVER_HEIGHT, withoutEnlargement: true }).webp({ quality: 84, effort: 5 }).toBuffer();
  const strip = Math.max(2, Math.round(width * 0.12));
  // (sharp's stats() reads the input, not the crop, so the strip is cut out first and then measured.)
  const edge = await sharp(bytes).extract({ left: rtl ? width - strip : 0, top: 0, width: strip, height }).png().toBuffer();
  const { channels } = await sharp(edge).stats();
  const [r, g, b] = channels.map((channel) => channel.mean / 255);
  return { webp, spine: spineColour(r, g, b), height: Math.min(height, COVER_HEIGHT), aspect: Math.round((width / height) * 100) / 100 };
}

/** A cover from a link, or a file on this computer. An SVG cover (some publishers, Hindawi for one, serve
 *  their covers as SVG) is drawn at COVER_HEIGHT, so its lettering is as sharp as it can be. */
export async function readCoverSource(source) {
  let bytes;
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'hshsdev-library (+https://hshsdev.pages.dev)' } });
    if (!response.ok) throw new Error('could not download the cover (' + response.status + ')');
    bytes = Buffer.from(await response.arrayBuffer());
  } else bytes = await readFile(source);
  return rasterise(bytes);
}

/** SVG to a PNG COVER_HEIGHT tall; anything else as it is. */
export async function rasterise(bytes) {
  const { format, height = 0 } = await sharp(bytes).metadata();
  if (format !== 'svg' || !height) return bytes;
  return sharp(bytes, { density: Math.min(600, (72 * COVER_HEIGHT) / height) }).resize({ height: COVER_HEIGHT }).png().toBuffer();
}

/**
 * The best cover among the catalogues' candidates: each is downloaded and inspected, placeholders and
 * broken links are skipped, and the biggest book-shaped one wins. Stops early once one is plainly good.
 */
export async function bestCover(urls, { log = () => {} } = {}) {
  let best;
  for (const url of [...new Set(urls)].slice(0, 10)) {
    try {
      const bytes = await readCoverSource(url);
      const found = await inspectCover(bytes);
      log('  cover ' + found.width + '×' + found.height + ' from ' + new URL(url).hostname);
      if (!best || found.score > best.score) best = { ...found, bytes, url };
      if (best.score >= 1400) break;
    } catch (error) {
      // not a usable picture: try the next source
      log('  skipped ' + new URL(url).hostname + ': ' + error.message);
    }
  }
  return best;
}

/** An average colour, as a spine: lightness kept between 16% and 62%, the hue and saturation as found. */
export function spineColour(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  l = Math.min(0.62, Math.max(0.16, l));
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

/** Right-to-left titles (Arabic, Persian, Urdu, Hebrew…): their books have the spine on the right. */
export const isRightToLeft = (title) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(title);
