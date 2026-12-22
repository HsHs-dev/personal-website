/**
 * Cuts a scanned stamp out of whatever it was scanned on, along its own perforations.
 * Takes and gives back raw RGBA; returns the part worth keeping as well ({ left, top, width, height }).
 */
export function cutOut(px, w, h, { triangle = false, onWhite = false, plain = false } = {}) {
  const at = (x, y) => (y * w + x) * 4;
  const ring = [];
  for (let x = 0; x < w; x++) for (const y of [0, 1, h - 2, h - 1]) ring.push(at(x, y));
  for (let y = 2; y < h - 2; y++) for (const x of [0, 1, w - 2, w - 1]) ring.push(at(x, y));
  const light = (i) => px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
  const whole = { left: 0, top: 0, width: w, height: h };
  // What it lies on: black card (most scans), or else a plain white page. Anything else is left as it is.
  const dark = ring.filter((i) => light(i) < 80), white = ring.filter((i) => light(i) > 236);
  const [ground, near] = plain ? [ring, 30] : dark.length > ring.length * 0.2 && !onWhite ? [dark, 62] : white.length > ring.length * (onWhite ? 0.2 : 0.85) ? [white, 13] : [null, 0];
  if (!ground) return whole;
  const middle = (c) => { const all = ground.map((i) => px[i + c]).sort((a, b) => a - b); return all[all.length >> 1]; };
  const [r, g, b] = [middle(0), middle(1), middle(2)];
  const isGround = (i) => Math.hypot(px[i] - r, px[i + 1] - g, px[i + 2] - b) < near;

  // The stamp's own box: rows and columns that are nearly all ground lie outside it.
  const share = (n, index) => { let k = 0; for (let j = 0; j < n; j++) if (isGround(index(j))) k++; return k / n; };
  const outside = triangle ? 0.995 : 0.86;
  let top = 0, bottom = h - 1, left = 0, right = w - 1;
  while (top < h * 0.3 && share(w, (x) => at(x, top)) > outside) top++;
  while (bottom > h * 0.7 && share(w, (x) => at(x, bottom)) > outside) bottom--;
  while (left < w * 0.3 && share(h, (y) => at(left, y)) > outside) left++;
  while (right > w * 0.7 && share(h, (y) => at(right, y)) > outside) right--;

  // Flood in from the edge, no deeper than a tooth is long, so a dark stamp is never eaten.
  const deep = triangle ? Infinity : Math.max(3, Math.min(right - left, bottom - top) * 0.045);
  const gone = new Uint8Array(w * h), next = [];
  const visit = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || gone[y * w + x]) return;
    if (Math.min(x - left, right - x, y - top, bottom - y) > deep || !isGround(at(x, y))) return;
    gone[y * w + x] = 1; next.push(x, y);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < left || x > right || y < top || y > bottom) { gone[y * w + x] = 1; next.push(x, y); }
  for (let x = left; x <= right; x++) { visit(x, top); visit(x, bottom); }
  for (let y = top; y <= bottom; y++) { visit(left, y); visit(right, y); }
  while (next.length) { const y = next.pop(), x = next.pop(); visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1); }

  // One pixel more, half see-through: the scan's own blur of paper into ground would leave a dark line.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h || gone[Y * w + X]) n++; }
    px[at(x, y) + 3] = gone[y * w + x] ? 0 : Math.round(255 * (1 - Math.min(1, n / 5)));
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}
