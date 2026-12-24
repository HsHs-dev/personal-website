import type { Drawn } from '../../content/aboutModel';
import type { Stroke } from '../../guestbook/doc';

type P = [number, number];
/** Only the points that say something: a line loses none of its corners, and strays from the hand by less than `off`. */
function plain(points: P[], off: number): P[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)!], [dx, dy] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dx, dy);
  const far = (p: P) => (long ? Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / long : Math.hypot(p[0] - a[0], p[1] - a[1]));
  let at = 0, most = 0;
  points.forEach((p, i) => { const d = far(p); if (d > most) { most = d; at = i; } });
  return most <= off ? [a, b] : [...plain(points.slice(0, at + 1), off).slice(0, -1), ...plain(points.slice(at), off)];
}

/**
 * What was drawn on the pad, as an outline for the path: as large as the others, standing where they stand,
 * however large or small it was drawn. Null if there is nothing to see.
 */
export function asOutline(strokes: Pick<Stroke, 'points'>[]): Drawn | null {
  const lines = strokes.map(({ points }) => points.map(([x, y]): P => [x, y])).filter((points) => points.length > 1), all = lines.flat();
  if (!all.length) return null;
  const [left, right, top, bottom] = [Math.min(...all.map(([x]) => x)), Math.max(...all.map(([x]) => x)), Math.min(...all.map(([, y]) => y)), Math.max(...all.map(([, y]) => y))];
  if (right - left < 8 && bottom - top < 8) return null;
  const k = Math.min(62 / Math.max(1, right - left), 50 / Math.max(1, bottom - top)), round = (n: number) => Math.round(n * 10) / 10;
  const place = ([x, y]: P): P => [round((x - (left + right) / 2) * k), round((y - bottom) * k + 18)];
  // Rougher, if it takes more points than there is room for.
  for (let off = 0.5; ; off *= 1.6) {
    const outline = lines.map((points) => plain(points.map(place), off)).slice(0, 20);
    if (outline.flat().length <= 300) return outline;
  }
}

/** The part of a canvas that has something on it, with a little air; null if it is empty. */
export function trimmed(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const { width, height } = canvas, { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
  let [left, right, top, bottom] = [width, -1, height, -1];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  if (right < 0) return null;
  // Square, as every drawing of the set is, so it stands beside them at the same size.
  const side = Math.max(right - left, bottom - top) * 1.06 + 4, out = document.createElement('canvas');
  out.width = out.height = Math.round(side);
  out.getContext('2d')!.drawImage(canvas, Math.round(side / 2 - (left + right) / 2), Math.round(side / 2 - (top + bottom) / 2));
  return out;
}

/** What is behind the drawing of an icon: its colour, a little darker towards the bottom as the drawn ones are, and the letters on it. */
export function iconGround(c: CanvasRenderingContext2D, colour: string, letters: string) {
  const { width: side } = c.canvas, [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)), shade = c.createLinearGradient(0, 0, 0, side);
  shade.addColorStop(0, colour); shade.addColorStop(1, `rgb(${[r, g, b].map((v, i) => Math.round(v * 0.74 + [16, 18, 42][i] * 0.26)).join(' ')})`);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = shade; c.fillRect(0, 0, side, side);
  if (!letters) return;
  c.font = `700 ${side * 0.54}px "Inter Variable", Inter, system-ui, sans-serif`;
  c.textAlign = 'center';
  const { width, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = c.measureText(letters), k = Math.min(1, (side * 0.76) / width);
  // (Whichever can be read on it.)
  c.fillStyle = (r * 299 + g * 587 + b * 114) / 1000 > 186 ? '#15171c' : '#ffffff';
  c.setTransform(k, 0, 0, k, side / 2, side / 2 + ((up - down) / 2) * k);
  c.fillText(letters, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
