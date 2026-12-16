import * as THREE from 'three';

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * What the afternoon sun looks like after passing a window: four tall panes split by a cross of
 * mullions, edges softened by distance. The spotlight projects this, so the light that lands on the
 * wall and doors already has the window's shape. Everything stays inside the cone's circle.
 */
/** The window's four panes as [left, top, right, bottom], in fractions of the texture (top-down). */
const X0 = 0.29, X1 = 0.71, Y0 = 0.17, Y1 = 0.83, BAR = 0.022, SILL = 0.38, MID = (X0 + X1) / 2;
export const WINDOW_PANES: [number, number, number, number][] = [
  [X0, Y0, MID - BAR / 2, Y0 + SILL - BAR / 2], [MID + BAR / 2, Y0, X1, Y0 + SILL - BAR / 2],
  [X0, Y0 + SILL + BAR / 2, MID - BAR / 2, Y1], [MID + BAR / 2, Y0 + SILL + BAR / 2, X1, Y1],
];

/**
 * The window's light as the sun projects it, with a tree outside: branches and leaves sit between
 * the sun and the glass, so their shadows arrive inside the beam, skewed exactly like it, falling
 * across the doors and vanishing wherever a door blocks the sun. update(time) sways the branches.
 */
export function createWindowGobo(seed = 7) {
  // 256 square, no mipmaps: each sway update uploads a quarter of the data and generates nothing.
  const size = 256;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const make = (w: number, h: number) => { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return { canvas, c: canvas.getContext('2d')! }; };

  // The panes, drawn once: soft edges come from drawing small and scaling up (works in every browser).
  const panes = make(128, 128);
  {
    const { c } = panes;
    const glow = c.createRadialGradient(64, 58, 2, 64, 64, 54);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(1, '#d9d0c4');
    c.fillStyle = glow;
    for (const [a, b, d, e] of WINDOW_PANES) c.fillRect(a * 128, b * 128, (d - a) * 128, (e - b) * 128);
  }

  // The tree, drawn in its natural proportions on a 512 square, then squeezed to half width: the low sun
  // stretches the window's light about twice as wide on the wall, which brings the leaves back to shape.
  // Drawn at half resolution and scaled up when used: the edges come out soft, as a real shadow's do.
  const leaves = make(128, 256);
  {
    const { c } = leaves;
    c.scale(0.25, 0.5);
    c.fillStyle = c.strokeStyle = '#000';
    c.lineCap = c.lineJoin = 'round';
    const leaf = (x: number, y: number, r: number, a: number) => {
      c.beginPath(); c.ellipse(x, y, r, r * 0.42, a, 0, Math.PI * 2); c.fill();
    };
    const spray = (x: number, y: number, a: number, n: number) => {
      for (let k = 0; k < n; k++) {
        const t = k / n, d = 6 + t * 26;
        leaf(x + Math.cos(a) * d + (random() - 0.5) * 14, y + Math.sin(a) * d + (random() - 0.5) * 14, 7 + random() * 7, a + (random() - 0.5) * 1.4);
      }
    };
    const limb = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
      const bend = (random() - 0.5) * 0.7;
      const points: [number, number][] = [];
      for (let i = 0; i <= 14; i++) { const t = i / 14, a = angle + bend * t * t; points.push([x + Math.cos(a) * length * t, y + Math.sin(a) * length * t]); }
      c.lineWidth = width;
      c.beginPath(); points.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
      points.forEach(([px, py], i) => {
        if (i < 3 || random() > 0.7) return;
        const side = random() < 0.5 ? -1 : 1, ta = angle + side * (0.6 + random() * 0.6), tl = 18 + random() * 30;
        const tx = px + Math.cos(ta) * tl, ty = py + Math.sin(ta) * tl;
        c.lineWidth = Math.max(1.5, width * 0.35);
        c.beginPath(); c.moveTo(px, py); c.lineTo(tx, ty); c.stroke();
        spray(tx, ty, ta, 5 + Math.floor(random() * 5));
      });
      if (depth > 0) for (const k of [5, 9]) limb(points[k][0], points[k][1], angle + (random() < 0.5 ? -1 : 1) * (0.4 + random() * 0.35), length * 0.55, width * 0.6, depth - 1);
    };
    limb(-20, 30, 0.42, 520, 9, 2);
    limb(-20, 190, 0.12, 430, 7, 2);
    limb(160, -20, 1.25, 300, 6, 1);
  }

  const { canvas, c } = make(size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;

  function update(time: number) {
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, size, size);
    c.imageSmoothingEnabled = true;
    c.drawImage(panes.canvas, 0, 0, size, size);
    // The tree over the glass, plus a fainter, farther copy out of step: branches moving in a breeze.
    const [x0, y0] = [WINDOW_PANES[0][0] * size, WINDOW_PANES[0][1] * size];
    const k = size / 512; // the tree was laid out on a 512 texture
    const layer = (scale: number, dx: number, dy: number, phase: number, speed: number, alpha: number, flip: boolean) => {
      // A slow swing, a quicker flutter on top, and now and then a gust that pushes the branches further.
      const gust = Math.max(0, Math.sin(time * 0.21 + phase)) ** 3;
      const sway = Math.sin(time * speed + phase) * (0.7 + gust) + Math.sin(time * speed * 2.6 + phase * 1.7) * 0.3;
      c.save();
      c.globalAlpha = alpha;
      c.translate(x0 + dx * k, y0 + dy * k);
      c.rotate(sway * 0.075);
      c.translate(sway * 9 * k, sway * 4 * k);
      if (flip) { c.scale(1, -1); c.translate(0, -512 * scale * k); }
      c.drawImage(leaves.canvas, 0, 0, 256 * scale * k, 512 * scale * k);
      c.restore();
    };
    layer(0.5, 46, 150, 2.1, 1.1, 0.28, true);
    layer(0.74, -20, -16, 0, 0.75, 0.62, false);
    texture.needsUpdate = true;
  }
  update(0);
  return { texture, update };
}

/** Fine plaster grain, used as a bump map so raking light picks out the wall's surface. */
export function plasterTexture() {
  const texture = canvasTexture(256, 256, (c, w, h) => {
    const image = c.createImageData(w, h);
    let seed = 4021;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < w * h; i++) {
      const v = 118 + random() * 26 + (random() < 0.012 ? 50 : 0);
      image.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(image, 0, 0);
    // Soft trowel marks over the grain.
    c.globalAlpha = 0.08;
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i % 2 ? '#fff' : '#000';
      c.beginPath();
      c.ellipse(random() * w, random() * h, 20 + random() * 50, 8 + random() * 16, random() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }, false);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(26, 10);
  return texture;
}

/**
 * The darkening where a door meets the floor: dense right at the threshold, fading toward the
 * viewer and stretching right, away from the window. Drawn white; the material gives it its color.
 */
export function contactShadowTexture() {
  return canvasTexture(512, 136, (c, w, h) => {
    c.filter = 'blur(10px)';
    const band = c.createLinearGradient(0, 0, 0, h);
    band.addColorStop(0, 'rgba(255,255,255,.95)');
    band.addColorStop(0.18, 'rgba(255,255,255,.55)');
    band.addColorStop(0.7, 'rgba(255,255,255,.08)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = band;
    c.beginPath();
    c.moveTo(w * 0.13, 6);
    c.lineTo(w * 0.72, 6);
    c.lineTo(w * 0.97, h * 0.85);
    c.lineTo(w * 0.2, h * 0.85);
    c.closePath();
    c.fill();
    // A tight dark line right under the door itself.
    c.filter = 'blur(4px)';
    c.fillStyle = 'rgba(255,255,255,.9)';
    c.fillRect(w * 0.14, 4, w * 0.58, 12);
  });
}
