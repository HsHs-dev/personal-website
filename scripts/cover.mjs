import sharp from 'sharp';

/**
 * A downloaded cover, made ready for the shelf: checked to be a real picture (not a 1-pixel "no cover"
 * placeholder or an error page), resized to a standard height and saved as WebP, with the colour its
 * spine will have on the bookcase (the average of the cover's left edge, kept to a believable cloth or
 * board shade, never too pale or too dark).
 */
export async function processCover(bytes) {
  const image = sharp(bytes, { failOn: 'error' });
  const { width = 0, height = 0 } = await image.metadata();
  if (width < 80 || height < 100) throw new Error('not a usable cover (' + width + '×' + height + ')');
  const webp = await sharp(bytes).rotate().resize({ height: 600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const strip = Math.max(2, Math.round(width * 0.12));
  const { channels } = await sharp(bytes).extract({ left: 0, top: 0, width: strip, height }).stats();
  const [r, g, b] = channels.map((channel) => channel.mean / 255);
  return { webp, spine: spineColour(r, g, b) };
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
