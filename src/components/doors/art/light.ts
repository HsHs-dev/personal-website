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

export function windowGoboTexture() {
  return canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.filter = 'blur(5px)';
    // A warm centre, a little cooler at the edges, like real light through old glass.
    const glow = c.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, w * 0.42);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(1, '#d9d0c4');
    c.fillStyle = glow;
    for (const [a, b, d, e] of WINDOW_PANES) c.fillRect(a * w, b * h, (d - a) * w, (e - b) * h);
  });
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
