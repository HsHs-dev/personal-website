import type { Outline, Shape } from '../../content/aboutModel';

/** Pen strokes for the About path: smooth curves with a slight tremble, the way a hand draws them. */
export type P = { x: number; y: number };

const round = (n: number) => Math.round(n * 10) / 10;
export const toPath = (points: P[]) => 'M' + points.map((p) => `${round(p.x)} ${round(p.y)}`).join('L');

/** A gentle, repeatable tremble (no randomness, so a re-layout draws the same line). */
function tremble(t: number, seed: number) {
  return Math.sin(t * 1.9 + seed) * 0.6 + Math.sin(t * 5.3 + seed * 2.3) * 0.4;
}

/** Offsets a dense polyline along its normals; the ends stay exactly where they were put. */
function shaky(points: P[], amplitude: number, seed: number): P[] {
  let along = 0;
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    if (i > 0) along += Math.hypot(p.x - a.x, p.y - a.y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.hypot(dx, dy) || 1;
    const taper = Math.sin((Math.PI * i) / (points.length - 1 || 1));
    const offset = amplitude * taper * tremble(along / 28, seed);
    return { x: p.x - (dy / n) * offset, y: p.y + (dx / n) * offset };
  });
}

/** How a path gets where it is going: in one swing, in waves, or once round itself; how large, and to which side. */
export type Way = { kind: 'swing' | 'wave' | 'loop'; size: number };

/**
 * The path between two checkpoints. Beside a story that is in its way it first goes down until it is clear of it
 * (`drop`), leaning away from it by `lean`; then it swings across, and comes down onto the next checkpoint.
 */
export function trail(from: P, to: P, seed: number, drop = from.y, lean = 0, way: Way = { kind: 'swing', size: 0 }): P[] {
  const points: P[] = [];
  const fall = drop - from.y;
  for (let i = 0, n = Math.round(fall / 8); i < n; i++) points.push({ x: from.x + lean * Math.sin((Math.PI * i) / n) ** 2, y: from.y + (fall * i) / n });
  const start = { x: from.x, y: drop };
  const dy = to.y - start.y;
  const c1 = { x: start.x, y: start.y + dy * 0.55 };
  const c2 = { x: to.x, y: to.y - dy * 0.55 };
  const at = (t: number): P => {
    const u = 1 - t;
    return { x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x, y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y };
  };
  const long = Math.hypot(to.x - start.x, dy), steps = Math.max(24, Math.round(long / (way.kind === 'loop' ? 2 : 5))), r = Math.abs(way.size), turn = Math.sign(way.size);
  // The loop takes up so much of the way that the pen goes on while it goes round, as a hand does it.
  const part = way.kind === 'loop' ? Math.min(0.5, (1.7 * r) / long) : 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = at(t), a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01));
    const n = Math.hypot(b.x - a.x, b.y - a.y) || 1, dir = { x: (b.x - a.x) / n, y: (b.y - a.y) / n };
    let along = 0, aside = 0;
    if (way.kind === 'wave') aside = way.size * Math.sin(t * Math.PI) ** 2 * Math.sin(t * Math.PI * 2 * Math.max(2, Math.round(long / 260)));
    if (part && Math.abs(t - 0.5) < part / 2) { const round = ((t - 0.5) / part + 0.5) * Math.PI * 2; along = Math.sin(round) * r; aside = (1 - Math.cos(round)) * r * turn; }
    points.push({ x: p.x + dir.x * along - dir.y * aside, y: p.y + dir.y * along + dir.x * aside });
  }
  return shaky(points, 1.7, seed);
}

const line = (a: P, b: P, steps = 10): P[] =>
  Array.from({ length: steps + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }));
const polyline = (corners: P[]) => corners.slice(1).flatMap((p, i) => line(corners[i], p).slice(i ? 1 : 0));
/** An arc of an ellipse, in degrees (0 = right, 90 = down). */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 28): P[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
  });

/** Where the walker stands on each shape, and where the path leaves it, relative to its centre. */
const shapeTop: Record<Shape, number> = { flag: -17, dome: -13, circle: -21, triangle: -25, square: -15, diamond: -25, star: -29, heart: -21, house: -30, cloud: -21, x: -24 };
const shapeBottom: Record<Shape, number> = { flag: 15, dome: 15, circle: 17, triangle: 15, square: 17, diamond: 21, star: 12, heart: 22, house: 17, cloud: 15, x: 22 };

/** Where a drawing crosses its own middle, highest or lowest; its edge, where it has nothing in the middle. */
function edge(strokes: [number, number][][], most: typeof Math.max) {
  const across = strokes.flatMap((points) => points.slice(1).flatMap(([x2, y2], i) => { const [x1, y1] = points[i]; return x1 * x2 > 0 ? [] : x1 === x2 ? [y1, y2] : [y1 + ((y2 - y1) * -x1) / (x2 - x1)]; }));
  return most(...(across.length ? across : strokes.flat().map(([, y]) => y)));
}
export const topOf = (shape: Outline) => (typeof shape === 'string' ? shapeTop[shape] : edge(shape, Math.min));
export const bottomOf = (shape: Outline) => (typeof shape === 'string' ? shapeBottom[shape] : edge(shape, Math.max) + 1);

/** Each checkpoint outline as separate pen strokes, so they can be drawn one after another. */
export function shapeStrokes(shape: Outline, c: P, seed: number): string[] {
  const at = (points: P[]) => points.map((p) => ({ x: c.x + p.x, y: c.y + p.y }));
  // (A hand drew it: it trembles enough.)
  if (typeof shape !== 'string') return shape.map((points) => toPath(at(points.map(([x, y]) => ({ x, y })))));
  const strokes: P[][] = {
    flag: [
      arc(0, 14, 24, 31, 180, 360),
      line({ x: -31, y: 14 }, { x: 30, y: 14 }),
      line({ x: 21, y: 6 }, { x: 21, y: -50 }),
      polyline([{ x: 21, y: -50 }, { x: 42, y: -44 }, { x: 21, y: -37 }]),
    ],
    dome: [arc(0, 14, 27, 27, 180, 360), line({ x: -33, y: 14 }, { x: 33, y: 14 })],
    circle: [arc(0, -2, 23, 19, 200, 590, 44)],
    triangle: [polyline([{ x: -25, y: 14 }, { x: 0, y: -25 }, { x: 25, y: 14 }]), line({ x: -32, y: 14 }, { x: 31, y: 14 })],
    square: [polyline([{ x: -31, y: -15 }, { x: 30, y: -14 }, { x: 31, y: 16 }, { x: -30, y: 17 }, { x: -31, y: -15 }])],
    diamond: [polyline([{ x: 0, y: -25 }, { x: 27, y: -2 }, { x: 0, y: 21 }, { x: -27, y: -2 }, { x: 1, y: -24 }])],
    star: [polyline(Array.from({ length: 11 }, (_, i) => { const a = (i * 36 - 90) * (Math.PI / 180), r = i % 2 ? 12 : 28; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; }))],
    heart: [Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return { x: 26 * Math.sin(a) ** 3, y: 1.62 * -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 4 }; })],
    house: [polyline([{ x: -22, y: -6 }, { x: -22, y: 17 }, { x: 22, y: 17 }, { x: 22, y: -6 }]), polyline([{ x: -31, y: -3 }, { x: 0, y: -30 }, { x: 31, y: -3 }]), polyline([{ x: -6, y: 17 }, { x: -6, y: 3 }, { x: 6, y: 3 }, { x: 6, y: 17 }])],
    cloud: [[...arc(-21, 4, 10, 10, 90, 255, 12), ...arc(-7, -7, 14, 14, 195, 325, 16), ...arc(14, -2, 12, 12, 245, 370, 14), ...arc(23, 7, 8, 7, 290, 450, 10), ...line({ x: 23, y: 14 }, { x: -21, y: 14 })]],
    x: [line({ x: -22, y: -22 }, { x: 22, y: 22 }), line({ x: 22, y: -22 }, { x: -22, y: 22 })],
  }[shape];
  return strokes.map((points, i) => toPath(shaky(at(points), 0.9, seed + i * 1.7)));
}
