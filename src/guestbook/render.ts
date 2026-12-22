import { getStroke } from 'perfect-freehand';
import rough from 'roughjs';
import type { Doc, Font, Item, Paper, Pen, Point, Stroke } from './doc';
import { stickerImage, STICKER_SIZE } from './stickers';

/**
 * Drawing a guest book page onto a 2D canvas: the paper, then every item in the order it was made.
 * The same code draws the editor, the book's pages, the share pictures and the replay (which passes
 * a time, and gets everything made up to then, strokes drawn as far as the pen had gone).
 */

/** How each pen leaves its mark (perfect-freehand's settings, and the ink's look). */
export const penStyle: Record<Pen, { thinning: number; smoothing: number; streamline: number; alpha: number; taper: boolean; blend?: GlobalCompositeOperation }> = {
  pencil: { thinning: 0.35, smoothing: 0.5, streamline: 0.4, alpha: 0.86, taper: false },
  pen: { thinning: 0.55, smoothing: 0.6, streamline: 0.5, alpha: 1, taper: false },
  brush: { thinning: 0.82, smoothing: 0.7, streamline: 0.55, alpha: 0.96, taper: true },
  marker: { thinning: 0, smoothing: 0.6, streamline: 0.6, alpha: 0.42, taper: false, blend: 'multiply' },
  eraser: { thinning: 0, smoothing: 0.5, streamline: 0.4, alpha: 1, taper: false, blend: 'destination-out' },
};

export const fontFamily: Record<Font, string> = {
  caveat: '"Caveat Variable", "Caveat", cursive',
  sriracha: '"Sriracha", cursive',
  aref: '"Aref Ruqaa", serif',
  lilita: '"Lilita One", sans-serif',
  fraunces: '"Fraunces Variable", Georgia, serif',
};

export const paperLook: Record<Paper, { background: string; line: string; ink: string }> = {
  blank: { background: '#fbf6ea', line: 'transparent', ink: '#2c3440' },
  lined: { background: '#fbf6ea', line: 'rgba(120, 150, 185, 0.42)', ink: '#2c3440' },
  grid: { background: '#f8f5ee', line: 'rgba(110, 150, 170, 0.32)', ink: '#2c3440' },
  dotted: { background: '#fbf6ea', line: 'rgba(90, 80, 60, 0.38)', ink: '#2c3440' },
  kraft: { background: '#c9a77c', line: 'transparent', ink: '#2b1a14' },
  black: { background: '#1d1b1f', line: 'transparent', ink: '#f4efe4' },
};

/** The SVG path of a freehand stroke's outline. */
function outline(stroke: Stroke, upTo = Infinity) {
  const style = penStyle[stroke.pen];
  const points = upTo === Infinity ? stroke.points : stroke.points.filter((p) => p[3] <= upTo);
  if (!points.length) return null;
  const shape = getStroke(points.map((p) => [p[0], p[1], p[2]]), {
    size: stroke.size,
    thinning: style.thinning,
    smoothing: style.smoothing,
    streamline: style.streamline,
    simulatePressure: points.every((p) => p[2] === 0.5),
    start: { taper: style.taper ? stroke.size * 2 : 0, cap: true },
    end: { taper: style.taper ? stroke.size * 2.5 : 0, cap: true },
    last: upTo === Infinity,
  });
  return shape.length ? shape : null;
}

/** Outline points as a smooth Path2D (quadratic curves through the midpoints). */
function toPath(points: number[][]) {
  const path = new Path2D();
  if (points.length < 2) return path;
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  path.closePath();
  return path;
}

// Strokes are drawn often (the editor redraws on every pointer move): keep each finished outline.
const paths = new WeakMap<Stroke, Path2D>();
function strokePath(stroke: Stroke, upTo = Infinity) {
  if (upTo === Infinity) {
    const known = paths.get(stroke);
    if (known) return known;
  }
  const shape = outline(stroke, upTo);
  if (!shape) return null;
  const path = toPath(shape);
  if (upTo === Infinity) paths.set(stroke, path);
  return path;
}

/** Forget a stroke's cached outline (while it is still being drawn, it changes). */
export const forgetStroke = (stroke: Stroke) => paths.delete(stroke);

/** The paper, in page coordinates, over the given rectangle. */
export function drawPaper(ctx: CanvasRenderingContext2D, paper: Paper, x: number, y: number, w: number, h: number, scale = 1) {
  const look = paperLook[paper];
  ctx.fillStyle = look.background;
  ctx.fillRect(x, y, w, h);
  if (paper === 'kraft') {
    // Fibres.
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = '#5b3c1c';
    ctx.lineWidth = 1 / scale;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const fx = x + rnd() * w, fy = y + rnd() * h;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + (rnd() - 0.5) * 30, fy + (rnd() - 0.5) * 6); ctx.stroke();
    }
    ctx.restore();
  }
  if (look.line === 'transparent') return;
  ctx.save();
  ctx.strokeStyle = look.line;
  ctx.fillStyle = look.line;
  ctx.lineWidth = 1.2 / Math.max(scale, 0.3);
  const step = paper === 'lined' ? 36 : 28;
  const x0 = Math.floor(x / step) * step, y0 = Math.floor(y / step) * step;
  if (paper === 'dotted') {
    const r = 1.6 / Math.max(scale, 0.5);
    for (let gx = x0; gx < x + w; gx += step) for (let gy = y0; gy < y + h; gy += step) { ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.beginPath();
    for (let gy = y0; gy < y + h; gy += step) { ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); }
    if (paper === 'grid') for (let gx = x0; gx < x + w; gx += step) { ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); }
    ctx.stroke();
  }
  ctx.restore();
}

/** The "draw yourself" frame: a gilt picture frame with a small plaque, at a fixed place on the page. */
export const PORTRAIT = { x: -260, y: -320, w: 520, h: 640 };
function drawPortraitFrame(ctx: CanvasRenderingContext2D) {
  const { x, y, w, h } = PORTRAIT;
  ctx.save();
  const gold = ctx.createLinearGradient(x, y, x + w, y + h);
  gold.addColorStop(0, '#f3d98a'); gold.addColorStop(0.35, '#b8892e'); gold.addColorStop(0.6, '#f0cf73'); gold.addColorStop(1, '#8c6420');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 34;
  ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.6)';
  ctx.strokeRect(x - 17, y - 17, w + 34, h + 34);
  ctx.strokeRect(x + 17, y + 17, w - 34, h - 34);
  // Corner ornaments.
  ctx.fillStyle = gold;
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill(); }
  // The plaque.
  ctx.fillStyle = gold;
  ctx.fillRect(x + w / 2 - 90, y + h + 34, 180, 40);
  ctx.fillStyle = '#4a3410';
  ctx.font = 'italic 600 24px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Self-portrait', x + w / 2, y + h + 55);
  ctx.restore();
}

/** Images on the page, by id: ready to draw (the editor's own uploads, or the server's). */
export type Pictures = Map<string, CanvasImageSource & { width: number; height: number }>;

function drawImageItem(ctx: CanvasRenderingContext2D, it: Extract<Item, { type: 'image' }>, pictures: Pictures) {
  const picture = pictures.get(it.image);
  ctx.save();
  ctx.translate(it.x + it.w / 2, it.y + it.h / 2);
  ctx.rotate((it.rotate * Math.PI) / 180);
  const left = -it.w / 2, top = -it.h / 2;
  if (it.frame === 'polaroid') {
    const pad = Math.max(10, it.w * 0.06), foot = Math.max(36, it.h * 0.2);
    ctx.shadowColor = 'rgba(40, 25, 10, 0.3)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#fdfcf8';
    ctx.fillRect(left - pad, top - pad, it.w + pad * 2, it.h + pad + foot);
    ctx.shadowColor = 'transparent';
    if (it.caption) {
      ctx.fillStyle = '#2c3440';
      ctx.font = `${Math.max(16, foot * 0.5)}px ${fontFamily.caveat}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.caption, 0, it.h / 2 + foot / 2, it.w);
    }
  } else if (it.frame === 'plain') {
    ctx.shadowColor = 'rgba(40, 25, 10, 0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  }
  if (picture) ctx.drawImage(picture, left, top, it.w, it.h);
  else { ctx.fillStyle = 'rgba(120, 100, 70, 0.2)'; ctx.fillRect(left, top, it.w, it.h); }
  ctx.shadowColor = 'transparent';
  if (it.frame === 'tape') {
    // Two strips of washi tape across opposite corners.
    for (const [tx, ty, a] of [[left + 8, top + 4, -0.6], [left + it.w - 8, top + it.h - 4, -0.6]] as const) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(a);
      ctx.fillStyle = 'rgba(232, 196, 120, 0.72)';
      const tw = Math.max(60, it.w * 0.3);
      ctx.fillRect(-tw / 2, -12, tw, 24);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 1.5;
      ctx.strokeRect(-tw / 2 + 3, -9, tw - 6, 18);
      ctx.restore();
    }
  }
  if (it.caption && it.frame !== 'polaroid') {
    ctx.fillStyle = '#2c3440';
    ctx.font = `28px ${fontFamily.caveat}`;
    ctx.textAlign = 'center';
    ctx.fillText(it.caption, 0, it.h / 2 + 34, it.w);
  }
  ctx.restore();
}

export type Selection = { index: number } | null;

/**
 * Draws items onto ctx (already transformed to page coordinates). With `time`, only what had been
 * made by then (strokes partly). Erasers only erase ink on this canvas, so the paper goes underneath.
 */
export function drawItems(ctx: CanvasRenderingContext2D, items: Item[], pictures: Pictures, time = Infinity) {
  const rc = rough.canvas(ctx.canvas);
  for (const it of items) {
    if (it.t > time) break;
    ctx.save();
    switch (it.type) {
      case 'stroke': {
        const local = time === Infinity ? Infinity : time - it.t;
        const path = strokePath(it, local);
        if (!path) break;
        const style = penStyle[it.pen];
        ctx.globalAlpha = style.alpha;
        if (style.blend) ctx.globalCompositeOperation = style.blend;
        ctx.fillStyle = it.pen === 'eraser' ? '#000' : it.color;
        ctx.fill(path);
        if (it.pen === 'pencil') {
          // Graphite grain: the same shape, speckled lighter.
          ctx.globalAlpha = 0.18;
          ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = grain(ctx);
          ctx.fill(path);
        }
        break;
      }
      case 'shape': {
        const options = { stroke: it.color, strokeWidth: it.size, roughness: 1.1, bowing: 1.2, seed: Math.floor(it.t) % 2147483647 || 1, fill: it.fill ? it.color : undefined, fillStyle: 'hachure', hachureGap: Math.max(6, it.size * 2.5), fillWeight: Math.max(1, it.size * 0.6) };
        const { x1, y1, x2, y2 } = it;
        if (it.shape === 'rect') rc.rectangle(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1), options);
        else if (it.shape === 'ellipse') rc.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1), Math.abs(y2 - y1), options);
        else {
          rc.line(x1, y1, x2, y2, options);
          if (it.shape === 'arrow') {
            const angle = Math.atan2(y2 - y1, x2 - x1), head = Math.max(16, it.size * 5);
            rc.line(x2, y2, x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45), options);
            rc.line(x2, y2, x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45), options);
          }
        }
        break;
      }
      case 'text': {
        ctx.translate(it.x, it.y);
        ctx.rotate((it.rotate * Math.PI) / 180);
        ctx.fillStyle = it.color;
        ctx.font = `${it.size}px ${fontFamily[it.font]}`;
        ctx.textBaseline = 'top';
        // Arabic and Hebrew run right to left; the canvas follows the text's own direction.
        ctx.direction = /[\u0590-\u08ff]/.test(it.text) ? 'rtl' : 'ltr';
        ctx.textAlign = ctx.direction === 'rtl' ? 'right' : 'left';
        const lines = it.text.split('\n');
        lines.forEach((line, i) => ctx.fillText(line, 0, i * it.size * 1.15));
        break;
      }
      case 'sticker': {
        const image = stickerImage(it.sticker);
        ctx.translate(it.x, it.y);
        ctx.rotate((it.rotate * Math.PI) / 180);
        ctx.scale(it.scale, it.scale);
        if (image.complete && image.naturalWidth) ctx.drawImage(image, -STICKER_SIZE / 2, -STICKER_SIZE / 2, STICKER_SIZE, STICKER_SIZE);
        break;
      }
      case 'image':
        drawImageItem(ctx, it, pictures);
        break;
    }
    ctx.restore();
  }
}

let grainPattern: CanvasPattern | null = null;
function grain(ctx: CanvasRenderingContext2D) {
  if (grainPattern) return grainPattern;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const t = tile.getContext('2d')!;
  for (let i = 0; i < 900; i++) { t.fillStyle = `rgba(0,0,0,${Math.random()})`; t.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
  grainPattern = ctx.createPattern(tile, 'repeat')!;
  return grainPattern;
}

/** The rectangle everything on the page covers, in page coordinates. */
export function bounds(doc: Doc) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x: number, y: number, pad = 0) => { x0 = Math.min(x0, x - pad); y0 = Math.min(y0, y - pad); x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad); };
  if (doc.frame) { grow(PORTRAIT.x - 40, PORTRAIT.y - 40); grow(PORTRAIT.x + PORTRAIT.w + 40, PORTRAIT.y + PORTRAIT.h + 90); }
  for (const it of doc.items) {
    if (it.type === 'stroke') { if (it.pen !== 'eraser') for (const p of it.points) grow(p[0], p[1], it.size); }
    else if (it.type === 'shape') { grow(it.x1, it.y1, it.size * 2); grow(it.x2, it.y2, it.size * 2); }
    else if (it.type === 'text') { const w = Math.max(...it.text.split('\n').map((l) => l.length)) * it.size * 0.55; const h = it.text.split('\n').length * it.size * 1.15; grow(it.x, it.y); grow(it.x + (/[\u0590-\u08ff]/.test(it.text) ? -w : w), it.y + h); }
    else if (it.type === 'sticker') grow(it.x, it.y, (STICKER_SIZE / 2) * it.scale * 1.42);
    else if (it.type === 'image') { const r = Math.hypot(it.w, it.h) / 2 + 60; grow(it.x + it.w / 2, it.y + it.h / 2, r); }
  }
  if (x0 === Infinity) return { x: -300, y: -200, w: 600, h: 400 };
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/**
 * Draws a whole page into a canvas of the given size, fitted with a margin: what the book shows,
 * and the picture kept with each page. Paper and ink on separate layers, so erasers keep the paper.
 */
export function drawFitted(target: HTMLCanvasElement, doc: Doc, pictures: Pictures, time = Infinity, margin = 0.08) {
  const ctx = target.getContext('2d')!;
  const { width, height } = target;
  const box = bounds(doc);
  const scale = Math.min((width * (1 - margin * 2)) / box.w, (height * (1 - margin * 2)) / box.h, 4);
  const ox = width / 2 - (box.x + box.w / 2) * scale, oy = height / 2 - (box.y + box.h / 2) * scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  drawPaper(ctx, doc.paper, -ox / scale, -oy / scale, width / scale, height / scale, scale);
  const ink = document.createElement('canvas');
  ink.width = width; ink.height = height;
  const ic = ink.getContext('2d')!;
  ic.setTransform(scale, 0, 0, scale, ox, oy);
  if (doc.frame) drawPortraitFrame(ic);
  drawItems(ic, doc.items, pictures, time);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(ink, 0, 0);
  return { scale, ox, oy };
}

export { drawPortraitFrame };

/** When the page was finished: the last moment anything was made (for the replay's length). */
export function duration(doc: Doc) {
  let end = 0;
  for (const it of doc.items) end = Math.max(end, it.t + (it.type === 'stroke' ? (it.points.at(-1) as Point)[3] : 0));
  return end;
}
