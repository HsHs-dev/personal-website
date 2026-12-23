import { SIZE } from './television';

export const clear = (c: CanvasRenderingContext2D, colour = '#000') => { c.fillStyle = colour; c.fillRect(0, 0, SIZE, SIZE); };
/** A picture set dot by dot, `side` dots a side, laid over the whole screen. */
export function plate(side: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const own = canvas.getContext('2d', { willReadFrequently: true })!, image = own.createImageData(side, side), data = new Uint32Array(image.data.buffer);
  data.fill(0xff000000);
  return { data, lay(c: CanvasRenderingContext2D) { own.putImageData(image, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(canvas, 0, 0, SIZE, SIZE); } };
}
export const rgb = (r: number, g: number, b: number) => 0xff000000 | (b << 16) | (g << 8) | r;
