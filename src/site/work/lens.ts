/**
 * What makes the rim of the bar bend light: a picture the size of the bar, drawn once for its shape. For every
 * point it says from where the page is seen there: red is how far to the side, green how far up or down, and grey
 * (128) is no change, which is what an SVG feDisplacementMap reads. The glass is flat in the middle. At the rim its
 * surface curves away, and the page is seen from further in, more the nearer the edge.
 */
export const RIM = 11;    // px: how wide the curved part is
export const BEND = 19;   // px: how far off the page is seen at the very edge

export function lens(width: number, height: number) {
  // Drawn twice as fine as the bar: a coarser picture shows as steps along the round ends.
  const canvas = document.createElement('canvas'), wide = width * 2, tall = height * 2;
  canvas.width = wide; canvas.height = tall;
  const ctx = canvas.getContext('2d')!, image = ctx.createImageData(wide, tall), r = height / 2;
  for (let row = 0; row < tall; row++) {
    for (let column = 0; column < wide; column++) {
      const x = column / 2 + 0.25, y = row / 2 + 0.25;
      // From the pill's spine to this point: straight up or down along it, and past its ends away from the end's centre.
      const dx = x - Math.min(Math.max(x, r), width - r), dy = y - r, away = Math.hypot(dx, dy) || 1;
      const near = Math.min(1, Math.max(0, 1 - (r - away) / RIM));
      // A quarter of a circle: hardly any slope where the rim begins, and very steep at its end.
      const bend = (1 - Math.sqrt(1 - near * near)) * 127;
      image.data.set([128 - (dx / away) * bend, 128 - (dy / away) * bend, 128, 255], (row * wide + column) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return { map: canvas.toDataURL(), width, height };
}

/** Only Chromium runs an SVG filter behind an element. (Chrome on an iPhone is Safari inside, and does not say "Chrome/".) */
export const bends = () => /Chrom(e|ium)\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#x)');
