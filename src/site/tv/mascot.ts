import headUrl from './head.webp';
import { write } from './letters';
import { clear } from './plate';
import { SIZE, type Channel } from './television';

/**
 * What I am (probably) doing right now, by the clock where I live: asleep, at work, at the gym, on a course,
 * reading in bed, or, in between, nothing at all. My head is the pixel portrait from the hall's sign, turned
 * to look past you, its eyes and glasses taken off so that these can be drawn and move. There is no body:
 * hands and shoes keep up by themselves. Every scene is seen by the same eye, from in front of me, to the left
 * and a little above, which is what `view` works out.
 */
type Draw = CanvasRenderingContext2D;
const SKIN = '#f3a472', EDGE = '#1a0e0a', LINE = '#0c0605';
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', hourCycle: 'h23' });
type Doing = 'sleeping' | 'working' | 'gym' | 'course' | 'reading' | 'nothing';
export function doing(at: Date): Doing {
  const h = Number(hour.format(at));
  if (h >= 22 || h < 5) return 'sleeping';
  if (h >= 6 && h < 14) return 'working';
  if (h >= 15 && h < 18) return 'gym';
  if (h >= 18 && h < 20) return 'course';
  if (h >= 20 && h < 22) return 'reading';
  return 'nothing';
}
const words: Record<Doing, string> = {
  sleeping: 'asleep, in a striped nightcap', working: 'working like a maniac, coffee in hand', gym: 'at the gym',
  course: 'taking a course', reading: 'reading in bed', nothing: 'doing nothing',
};

const { sin, cos, abs, floor, max, min, PI } = Math;
const oval = (c: Draw, x: number, y: number, rx: number, ry: number, fill: string, turn = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, PI * 2); c.fill(); };
const box = (c: Draw, x: number, y: number, w: number, h: number, fill: string, r = 0) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c: Draw, points: number[][], width: number, colour: string) => { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const hand = (c: Draw, x: number, y: number, r: number) => { oval(c, x, y, r + 1, r + 1, EDGE); oval(c, x, y, r, r, SKIN); oval(c, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.3, '#ffcba3'); };

type Spot = [x: number, y: number];
type View = (x: number, y: number, z: number) => Spot;
const YAW = 0.576, RISE = 0.47, ACROSS = cos(YAW), OUT = sin(YAW), TALL = Math.sqrt(1 - RISE * RISE);
/** From the room (x across me, y up, z the way I look) to the screen, with the room's middle at ox, oy. */
const view = (ox: number, oy: number): View => (x, y, z) => [ox + x * ACROSS + z * OUT, oy - y * TALL + (z * ACROSS - x * OUT) * RISE];
const shape = (c: Draw, spots: Spot[], fill: string, edge = 1.4) => { c.beginPath(); spots.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (edge) { c.lineJoin = 'round'; c.lineWidth = edge * 2; c.strokeStyle = EDGE; c.stroke(); } c.fillStyle = fill; c.fill(); };
/** A box in the room, from its near-left-bottom corner; its top, front and left side are what can be seen. */
function block(c: Draw, v: View, [x, y, z]: number[], [w, h, d]: number[], top: string, front: string, side: string) {
  const X = x + w, Y = y + h, Z = z + d;
  shape(c, [v(x, y, z), v(x, Y, z), v(X, Y, z), v(X, Y, Z), v(X, y, Z), v(x, y, Z)], front);
  shape(c, [v(x, Y, z), v(X, Y, z), v(X, Y, Z), v(x, Y, Z)], top, 0); shape(c, [v(x, y, Z), v(X, y, Z), v(X, Y, Z), v(x, Y, Z)], front, 0); shape(c, [v(x, y, z), v(x, y, Z), v(x, Y, Z), v(x, Y, z)], side, 0);
}
/** Draws flat things on a surface in the room: one step right there goes along `right`, one step down along `down`. */
function on(c: Draw, v: View, from: number[], right: number[], down: number[], draw: () => void) {
  const at = (add: number[]) => v(from[0] + add[0], from[1] + add[1], from[2] + add[2]), o = at([0, 0, 0]), r = at(right), d = at(down);
  c.save(); c.transform(r[0] - o[0], r[1] - o[1], d[0] - o[0], d[1] - o[1], o[0], o[1]); draw(); c.restore();
}
const wave = (t: number, every: number) => 0.5 - 0.5 * cos((t / every) * PI * 2);

type Eyes = 'open' | 'shut' | 'mad' | 'dull' | 'squeezed' | 'down';
interface Look { eyes: Eyes; x?: number; y?: number; bare?: boolean; mouth?: 'grin' | 'agape' | 'o' | 'effort' }

export function mascot(): Channel {
  const portrait = new Image(); portrait.src = headUrl;

  /** The head with its middle at 0, 0, in its own dots: 64 wide, 80 tall, looking to the right. */
  function head(c: Draw, look: Look, t: number) {
    c.imageSmoothingEnabled = true;
    if (portrait.complete && portrait.naturalWidth) c.drawImage(portrait, -40, -40.5);
    const x = look.x ?? 0, y = look.y ?? 0;
    const glasses = () => {
      // The glasses: one lens nearer than the other, and the arm that goes back to the ear.
      line(c, [[-6, -1], [-17, 3]], 2.2, LINE);
      for (const [l, r] of [[-6.4, 14], [17.6, 30.4]]) { c.strokeStyle = LINE; c.lineWidth = 1.9; c.beginPath(); c.moveTo(l, -2.4); c.lineTo(r, -2.4); c.lineTo(r - 0.4, 7); c.quadraticCurveTo(r - 1, 10, r - 3.6, 10); c.lineTo(l + 4, 10); c.quadraticCurveTo(l + 1, 10, l + 0.6, 7); c.closePath(); c.stroke(); line(c, [[l, -2.4], [r, -2.4]], 2.4, LINE); }
      line(c, [[14, -0.6], [17.6, -0.8]], 2.2, LINE);
    };
    // Eyes that have not been shut since Tuesday come right out through them.
    if (look.eyes === 'mad') glasses();
    for (const side of [-1, 1]) {
      // The far eye is narrower, being round the corner.
      c.save(); c.translate(side < 0 ? 5 : 23.6, 3.6); c.scale(side < 0 ? 1 : 0.74, 1);
      if (look.eyes === 'open') {
        box(c, -5, -2.2, 10, 5, '#fff6ea', 2); oval(c, 0.9 + x * 2, 0.2 + y * 1.2, 2.3, 2.4, LINE); oval(c, 0.3 + x * 2, -0.5, 0.7, 0.7, '#fff');
        line(c, [[-6, -2], [0, -3.4], [6, -2]], 1.6, LINE);
        if (t % 4.1 < 0.12) box(c, -6, -3, 12, 6, '#e79a69');
      } else if (look.eyes === 'shut') {
        line(c, [[-6, 0], [-3, 2.4], [3, 2.4], [6, 0]], 1.8, LINE); line(c, [[side * 6, 0], [side * 7.6, 1.6]], 1.2, LINE);
      } else if (look.eyes === 'mad') {
        const r = 8.8 + sin(t * 31 + side) * 0.6;
        oval(c, 0, 0, r + 1.2, r + 1.2, LINE); oval(c, 0, 0, r, r, '#fffaf2');
        for (let i = 0; i < 5; i++) { const a = i * 1.3 + side; line(c, [[cos(a) * r * 0.95, sin(a) * r * 0.95], [cos(a + 0.25) * r * 0.6, sin(a + 0.25) * r * 0.6]], 0.8, '#e2483d'); }
        oval(c, 1.4 + x * 2 + sin(t * 43 + side * 2) * 1.1, y * 2 + cos(t * 37 + side) * 1.1, 1.9, 1.9, LINE);
      } else if (look.eyes === 'dull') {
        box(c, -5.5, -3, 11, 6.5, '#fff6ea', 3); oval(c, side * 2.2 + sin(t * 0.7 + side) * 0.6, 0.8 + side * 0.7, 2, 2, LINE);
        box(c, -6.5, -4, 13, 3.8, '#dd9164', 1); line(c, [[-6, -0.4], [6, -0.4]], 1.3, LINE);
      } else if (look.eyes === 'squeezed') line(c, [[side * 5, -3], [-side * 4, 0], [side * 5, 3]], 2, LINE);
      else {
        // Looking down at something, from side to side.
        box(c, -5, -0.5, 10, 4, '#fff6ea', 1.5); oval(c, 0.6 + x * 3, 2, 2, 1.8, LINE);
        box(c, -6, -3.6, 12, 4, '#e09768', 1); line(c, [[-6, 0.4], [6, 0.4]], 1.6, LINE);
      }
      c.restore();
    }
    if (!look.bare && look.eyes !== 'mad') glasses();
    if (look.mouth) {
      c.save(); c.translate(15.3, 0.6); c.scale(0.8, 1);
      box(c, -8.6, 19.4, 18.4, 7.2, '#f2a06e', 2);
      if (look.mouth === 'grin') { box(c, -10, 17.6, 21, 9, LINE, 4); box(c, -8.6, 18.8, 18.2, 6.4, '#fffdf5', 2.5); for (let i = -2; i < 4; i++) box(c, i * 3.1 - 0.6, 18.8, 0.7, 6.4, '#8a7466'); box(c, -8.6, 21.7, 18.2, 0.7, '#8a7466'); }
      if (look.mouth === 'effort') { box(c, -7, 19, 15, 6.4, LINE, 3); box(c, -5.8, 20, 12.6, 4.4, '#fffdf5', 1.5); for (let i = -1; i < 3; i++) box(c, i * 3.1, 20, 0.7, 4.4, '#8a7466'); }
      if (look.mouth === 'agape') { oval(c, 0.5, 23, 6.6, 5.6, LINE); oval(c, 0.5, 25.4, 4.4, 2.6, '#d2574f'); }
      if (look.mouth === 'o') oval(c, 0.5, 22.4, 3, 3.2, LINE);
      c.restore();
    }
  }
  /** Puts what is drawn next at a place, a size and a tilt. */
  const at = (c: Draw, x: number, y: number, size: number, turn: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); draw(); c.restore(); };
  /** The room behind: a wall straight across me, and the floor, or whatever is below it. */
  const wall = (c: Draw, v: View, colour: string, foot: string) => { clear(c, colour); shape(c, [v(-200, 0, 0), v(200, 0, 0), v(200, -200, 200), v(-200, -200, 200)], foot, 0); };

  // ---------- asleep ----------
  function nightcap(c: Draw, t: number) {
    const NAVY = '#1f3f86', WHITE = '#f4f3f7', sway = sin(t * 1.4) * 1.5;
    const striped = (outline: () => void, count: number, stripe: (i: number) => void) => { c.save(); outline(); c.lineWidth = 3; c.strokeStyle = LINE; c.stroke(); c.clip(); c.fillStyle = WHITE; c.fillRect(-90, -90, 180, 180); for (let i = 0; i < count; i++) stripe(i); c.restore(); };
    // The tail comes over and hangs in front, getting narrower, with a pompom at its end.
    const spine = (f: number) => ({ x: 4 + 44 * sin(min(1, f * 1.25) * PI * 0.5) + sway * f * f, y: -46 + 56 * f * f - 7 * sin(f * PI) });
    const wide = (f: number) => 15 - 10.5 * f;
    const edge = (side: number) => Array.from({ length: 13 }, (_, i) => { const f = i / 12, p = spine(f), q = spine(f + 0.02), a = Math.atan2(q.y - p.y, q.x - p.x) + (side * PI) / 2; return [p.x + cos(a) * wide(f), p.y + sin(a) * wide(f)]; });
    striped(() => { c.beginPath(); [...edge(1), ...edge(-1).reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, 7, (i) => {
      const f = 0.12 + i / 7.4, p = spine(f), q = spine(f + 0.02), a = Math.atan2(q.y - p.y, q.x - p.x) + PI / 2;
      line(c, [[p.x + cos(a) * 20, p.y + sin(a) * 20], [p.x - cos(a) * 20, p.y - sin(a) * 20]], 5, NAVY);
    });
    // Its rim goes round the head: low at the ear, up over the far brow.
    striped(() => { c.beginPath(); c.moveTo(-34, -1); c.bezierCurveTo(-42, -34, -26, -58, 0, -58); c.bezierCurveTo(24, -58, 35, -42, 33, -17); c.bezierCurveTo(16, -13, -12, -9, -34, -1); c.closePath(); }, 6, (i) => {
      c.strokeStyle = NAVY; c.lineWidth = 5.2; c.beginPath(); c.moveTo(-46, 2 - i * 10.5); c.bezierCurveTo(-14, -9 - i * 10.5, 16, -14 - i * 10.5, 44, -20 - i * 10.5); c.stroke();
    });
    const end = spine(1);
    line(c, [[end.x, end.y], [end.x + sway * 0.4, end.y + 7]], 1.6, WHITE);
    oval(c, end.x + sway * 0.5, end.y + 13, 8.4, 8.4, LINE); oval(c, end.x + sway * 0.5, end.y + 13, 7.2, 7.2, '#fbfbfe'); oval(c, end.x + sway * 0.5 - 2, end.y + 11, 2.6, 2.2, '#dcdfee');
    for (const i of [-2, 0, 2]) line(c, [[end.x + sway * 0.5 + i * 0.6, end.y + 20], [end.x + sway * 0.7 + i, end.y + 26]], 1, '#e9eaf4');
  }
  /** My bed, its foot towards you: the board and the pillow first, then, after the head, the blanket. */
  const board = (c: Draw, v: View, cloth: string) => {
    block(c, v, [-40, 0, -6], [80, 46, 5], '#8a5a3a', '#6a4229', '#4a2c1d'); block(c, v, [-38, 0, 0], [76, 14, 120], '#dfe4f3', '#c5cbe0', '#a9b1cb');
    const [x, y] = v(0, 27, 6); at(c, x, y, 1, -0.24, () => { box(c, -35, -18, 70, 40, EDGE, 15); box(c, -33.6, -16.6, 67.2, 37.2, cloth, 14); box(c, -27, -13, 34, 6, '#ffffffaa', 3); });
  };
  function blanket(c: Draw, v: View, from: number, high: number, top: string, check: string, side: string) {
    block(c, v, [-42, 2, from], [84, high, 130 - from], top, side, side);
    on(c, v, [-42, high + 2, from], [1, 0, 0], [0, 0, 1], () => { c.beginPath(); c.rect(0, 0, 84, 130); c.clip(); for (let i = 0; i < 6; i++) box(c, 4 + i * 15, 0, 5, 130, check); for (let i = 0; i < 9; i++) box(c, 0, 8 + i * 14, 84, 2.6, side); });
    on(c, v, [-42, high + 2, from], [0, 0, 1], [0, -1, 0], () => { for (let i = 0; i < 9; i++) box(c, 8 + i * 14, 0, 2.6, high, top); });
  }
  function sleeping(c: Draw, t: number) {
    const v = view(42, 76), breath = wave(t, 4.2);
    wall(c, view(42, 92), '#0b1233', '#1a1430');
    // The moon, through a window in the wall behind.
    on(c, v, [52, 62, -6], [1, 0, 0], [0, -1, 0], () => {
      box(c, -2, -8, 40, 38, '#3d2a22', 2); box(c, 1, -5, 34, 32, '#16265e'); oval(c, 24, 6, 7, 7, '#fff3c4'); oval(c, 20.6, 4, 6, 6, '#16265e');
      for (const [x, y, k] of [[6, 1, 0], [10, 20, 2], [30, 20, 4], [13, 9, 5]]) { c.globalAlpha = 0.4 + 0.6 * wave(t + k, 2.6); c.fillStyle = '#fff'; c.fillRect(x, y, 1.8, 1.8); }
      c.globalAlpha = 1; box(c, 17, -5, 2, 32, '#3d2a22'); box(c, 1, 10, 34, 2, '#3d2a22');
    });
    board(c, v, '#e8ecfb');
    at(c, 41, 53 - breath * 1.2, 0.8, -0.06, () => { head(c, { eyes: 'shut', bare: true, mouth: breath > 0.6 ? 'o' : undefined }, t); nightcap(c, t); });
    blanket(c, v, 50, 14 + breath * 4, '#c44b3f', '#e0705a', '#8f2f2a');
    at(c, 41, 53 - breath * 1.2, 0.8, -0.06, () => {
      // The bubble at his nose: out as he breathes out, and once in a while it pops.
      const turn = floor(t / 4.2) % 3, f = (t / 4.2) % 1, pops = turn === 2 && f > 0.56, r = pops ? 0 : 2 + 11 * wave(t, 4.2);
      if (r) {
        c.save(); c.translate(19, 15); c.rotate(-1.05);
        oval(c, 0, r, r + 1, r + 1.2, '#4a7fb8'); oval(c, 0, r, r, r + 0.2, '#a9dcff'); c.globalAlpha = 0.55; oval(c, 0, r + 1, r * 0.75, r * 0.75, '#d9f2ff'); c.globalAlpha = 1; oval(c, r * 0.3, r * 0.62, r * 0.24, r * 0.3, '#fff');
        c.restore();
      } else if (f < 0.66) for (let i = 0; i < 7; i++) { const a = i * 0.9; line(c, [[29 + cos(a) * 8, 21 + sin(a) * 8], [29 + cos(a) * 13, 21 + sin(a) * 13]], 1.4, '#bfe6ff'); }
    });
    // Zzz, larger as they drift off.
    c.fillStyle = '#dfeaff';
    for (let i = 0; i < 3; i++) { const f = (t / 4.8 + i / 3) % 1; c.globalAlpha = min(1, f * 6) * min(1, (1 - f) * 3); write(c, 'Z', 92 + f * 16 + sin(f * 9) * 4, 58 - f * 52, f < 0.3 ? 1 : f < 0.62 ? 2 : 3); }
    c.globalAlpha = 1;
  }

  // ---------- at work ----------
  const flying: { x: number; y: number; vx: number; vy: number; sign: string; life: number }[] = [];
  let hit = 0;
  function working(c: Draw, t: number, dt: number) {
    const v = view(48, 78);
    clear(c, '#10202a');
    // Code going past far too quickly, on the wall behind.
    on(c, v, [-70, 100, -30], [1, 0, 0], [0, -1, 0], () => { for (let i = 0; i < 18; i++) { const n = floor(t * 14) + i, long = 20 + ((n * 37) % 56), y = i * 9 - ((t * 14) % 1) * 9; box(c, 6 + ((n * 13) % 3) * 8, y, long, 3, ['#1d4a4e', '#3a3560', '#1f4a34', '#54402a'][n % 4], 1); box(c, 96 + ((n * 7) % 3) * 7, y + 4, 14 + ((n * 23) % 40), 3, ['#3a3560', '#1f4a34', '#1d4a4e'][n % 3], 1); } });
    const round = t % 6.4, coffee = round > 4.1, gulp = coffee ? min(1, (round - 4.1) / 0.22) * min(1, (6.4 - round) / 0.22) : 0;
    const mug = (x: number, y: number, turn = 0) => at(c, x, y, 1, turn, () => { oval(c, 7, 0, 4, 4, EDGE); oval(c, 7, 0, 3, 3, '#e8e2d4'); oval(c, 7, 0, 1.6, 1.6, '#6d4227'); box(c, -6, -7, 12, 15, EDGE, 3); box(c, -5, -5, 10, 12, '#f4efe2', 2.5); box(c, -5, -1, 10, 3, '#d8472f'); oval(c, 0, -5.4, 5.4, 2.4, EDGE); oval(c, 0, -5.4, 4.2, 1.5, '#5a3018'); });
    at(c, 47 + sin(t * 47) * 0.9, 42 + abs(sin(t * 23)) * 1.8 - gulp * 2, 0.86, sin(t * 19) * 0.025 - gulp * 0.16, () => {
      head(c, { eyes: 'mad', y: coffee ? -0.4 : 0.6, mouth: coffee ? 'o' : 'grin' }, t);
      for (let i = 0; i < 3; i++) { const f = (t * 1.4 + i / 3) % 1; c.globalAlpha = 1 - f; oval(c, -34 - i * 2 - f * 5, -26 + i * 8 + f * 12, 1.6, 2.6, '#8fd8ff', 0.4); } c.globalAlpha = 1;
    });
    block(c, v, [-70, -40, 14], [150, 40, 72], '#7a4b2d', '#4d2d1b', '#5d3822');
    // The mugs so far, and today's.
    const drunk = min(4, floor(t / 6.4) % 6);
    for (let i = 0; i < drunk; i++) { const [x, y] = v(-56 + (i % 2) * 5, 0, 34 + (i % 2) * 22); mug(x, y - 5 - floor(i / 2) * 13); }
    // The laptop: its keys towards me, the back of its lid towards you.
    block(c, v, [-30, 0, 20], [60, 3, 38], '#aab3bb', '#7c868f', '#8b959e');
    const beat = floor(t * 17);
    on(c, v, [-30, 3, 20], [1, 0, 0], [0, 0, 1], () => { box(c, 20, 1.5, 20, 9, '#939da6', 1.5); for (let row = 0; row < 4; row++) for (let k = 0; k < 11; k++) { const lit = (!coffee || k < 5) && (beat * 7 + row * 5) % 11 === k; box(c, 2.6 + k * 5, 13 + row * 5.4, 4.2, 4.4, lit ? '#7dffb0' : '#2a3138', 0.8); } });
    const lid = [[-30, 3, 57], [30, 3, 57], [30, 23, 70], [-30, 23, 70]].map(([x, y, z]) => v(x, y, z));
    // Two fists, taking turns; one of them stops for coffee.
    const pound = (side: number) => { const f = abs(sin(t * 21 + (side > 0 ? 0 : PI / 2))), n = floor((t * 21) / PI + (side > 0 ? 0 : 0.5)), [x, y] = v(side * (8 + ((n * 29) % 15)), 6 + f * 20, 38); return { x, y, down: f < 0.25 }; };
    for (const side of [1, -1]) {
      const p = pound(side);
      if (side > 0 && coffee) { const x = 96 - gulp * 27, y = 80 - gulp * 18; at(c, x, y, 1.2, -gulp * (0.8 + 0.15 * sin(t * 30)), () => mug(0, 0)); hand(c, x + 7, y + 3, 5.4); continue; }
      hand(c, p.x, p.y, 5.8);
      if (p.down) for (const a of [-2.6, -1.9, -1.2, -0.5]) line(c, [[p.x + cos(a) * 8, p.y + sin(a) * 6], [p.x + cos(a) * 12, p.y + sin(a) * 10]], 1.2, '#ffe27a');
    }
    shape(c, lid, '#8b959e'); on(c, v, [-30, 23, 70], [1, 0, 0], [0, -20 / 24, -13 / 24], () => { box(c, 1.5, 1.5, 57, 1.2, '#c3cbd2'); oval(c, 30, 12, 6, 6, '#dff4ff'); for (const x of [26.6, 31.4]) box(c, x, 8.4, 2, 7.4, '#5a656f'); box(c, 27, 11.2, 6, 1.8, '#5a656f'); });
    for (hit += dt * 9; hit >= 1; hit--) if (flying.length < 16) flying.push({ x: 50 + Math.random() * 44, y: 84, vx: (Math.random() - 0.3) * 90, vy: -70 - Math.random() * 50, sign: 'IF0!1/>?FOR'[floor(Math.random() * 11)], life: 1 });
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 130 * dt; f.life -= dt * 0.9; if (f.life <= 0) { flying.splice(i, 1); continue; } c.globalAlpha = min(1, f.life * 2); c.fillStyle = '#8dffbd'; write(c, f.sign, f.x, f.y, 1); }
    c.globalAlpha = 1;
  }

  // ---------- at the gym ----------
  /** A trainer, its toe pointing where I look. */
  const shoe = (c: Draw, [x, y]: Spot, lift = 0) => { oval(c, x + 2, y + 1, 9, 3, '#0007'); at(c, x, y - lift, 1, 0.3, () => { c.beginPath(); c.moveTo(-6, -8); c.lineTo(1, -8); c.quadraticCurveTo(3, -4.5, 8, -3.6); c.quadraticCurveTo(12, -2.6, 11.4, 1.6); c.lineTo(-7, 1.6); c.closePath(); c.lineWidth = 2.4; c.lineJoin = 'round'; c.strokeStyle = EDGE; c.stroke(); c.fillStyle = '#f0f3f6'; c.fill(); box(c, -7, -0.4, 18.2, 2.4, '#e8453c', 1); oval(c, -2.4, -7.6, 3.2, 1.3, '#59303a'); line(c, [[-2, -3.4], [2, -1.6]], 1.4, '#e8453c'); line(c, [[2.4, -5.4], [4.6, -3.4]], 0.9, '#8b95a0'); }); };
  /** A disc on a bar that runs across me, `size` high. */
  const disc = (c: Draw, v: View, x: number, y: number, z: number, size: number, thick: number, colour: string, dark: string) => {
    for (const [k, fill, grow] of [[thick, EDGE, 1.4], [0, EDGE, 1.4], [thick, dark, 0], [thick / 2, dark, 0], [0, colour, 0]] as const) on(c, v, [x + k, y, z], [0, 0, 1], [0, -1, 0], () => oval(c, 0, 0, size + grow * 1.6, size + grow, fill));
    on(c, v, [x, y, z], [0, 0, 1], [0, -1, 0], () => { oval(c, 0, 0, size * 0.62, size * 0.62, dark); oval(c, 0, 0, size * 0.24, size * 0.24, '#d5dce3'); });
  };
  const rod = (c: Draw, v: View, from: number, to: number, y: number, z: number, width: number) => { const a = v(from, y, z), b = v(to, y, z); line(c, [a, b], width + 2, EDGE); line(c, [a, b], width, '#c8d0d8'); };
  function gym(c: Draw, t: number) {
    const v = view(60, 96);
    wall(c, view(60, 70), '#2b3947', '#171c22');
    on(c, view(60, 70), [-120, 0, 0], [1, 0, 0], [0, -1, 0], () => { box(c, 0, -52, 260, 3, '#f0c02e'); for (let i = 0; i < 11; i++) box(c, i * 24, -120, 1.5, 119, '#222e3a'); });
    on(c, view(60, 70), [-120, 0, 0], [1, 0, 0], [0, 0, 1], () => { for (let i = 0; i < 9; i++) { box(c, 0, i * 26, 260, 1.4, '#222a33'); box(c, i * 30, 0, 1.4, 220, '#222a33'); } });
    const EACH = 9, which = floor(t / EACH) % 3, now = t % EACH;
    const every = which === 1 ? 1.1 : 1.5, up = wave(now, every), rep = floor(now / every) + 1, hard = now > EACH * 0.55;
    const eyes: Eyes = hard && up < 0.75 ? 'squeezed' : 'open', mouth = hard ? 'effort' as const : up < 0.4 ? 'o' as const : undefined, strain = hard ? sin(t * 50) * 0.7 : 0;
    if (which === 0) {
      // Squats: down, and up again with the bar across the back of the neck.
      const y = 60 - (1 - up) * 27, bar = y - 19, [hx, hy] = v(0, y, 0);
      shoe(c, v(17, 0, 4)); shoe(c, v(-17, 0, 4));
      disc(c, v, 50, bar, -5, 15, 4, '#d8372f', '#a3261f'); disc(c, v, 45, bar, -5, 11, 4, '#2f6fd8', '#1f4d9c');
      rod(c, v, -56, 50, bar, -5, 2.6); hand(c, ...v(30, bar, -3), 4.6);
      at(c, hx + strain, hy, 0.6, 0, () => head(c, { eyes, mouth, y: -0.5 }, t));
      hand(c, ...v(-31, bar, -3), 5.2);
      disc(c, v, -45, bar, -5, 12, 4, '#2f6fd8', '#1f4d9c'); disc(c, v, -51, bar, -5, 17, 4, '#d8372f', '#a3261f');
    } else if (which === 1) {
      // Curls, one hand after the other.
      const [hx, hy] = v(0, 58 + sin(now * 5.7), 0);
      shoe(c, v(13, 0, 2)); shoe(c, v(-13, 0, 2));
      const curl = (side: number) => {
        const lift = side < 0 ? up : 1 - up, a = -1.35 + lift * 2.3, x = side * 33, y = 38 + sin(a) * 17, z = 4 + cos(a) * 17, near = side < 0 ? 1.1 : 0.95;
        disc(c, v, x + 7, y, z, 7 * near, 4, '#7b8996', '#4a5662'); rod(c, v, x - 7, x + 7, y, z, 2.4); hand(c, ...v(x, y, z), 4.7 * near); disc(c, v, x - 11, y, z, 7 * near, 4, '#7b8996', '#4a5662');
      };
      curl(1); at(c, hx + strain, hy, 0.62, sin(now * 5.7) * 0.05, () => head(c, { eyes, mouth, x: up * 1.6 - 1 }, t)); curl(-1);
    } else {
      // Bench press: on my back, feet towards you, the bar going straight up over me.
      const b = view(38, 80), bar = 44 + up * 24;
      for (const [x, z] of [[8, 6], [8, 64], [-10, 6], [-10, 64]]) block(c, b, [x, 0, z], [3, 15, 3], '#77838f', '#5d6873', '#4c5660');
      block(c, b, [-12, 15, -4], [24, 5, 80], '#d8473d', '#a32f28', '#8c2721');
      const [hx, hy] = b(0, 33, 10);
      disc(c, b, 50, bar, 44, 14, 4, '#d8372f', '#a3261f'); disc(c, b, 45, bar, 44, 10, 4, '#2f6fd8', '#1f4d9c');
      at(c, hx + 2, hy, 0.56, -0.95, () => head(c, { eyes, mouth, x: 0.4, y: -0.8 }, t));
      shoe(c, b(22, 0, 66)); shoe(c, b(-22, 0, 66));
      at(c, strain, 0, 1, 0, () => { rod(c, b, -56, 50, bar, 44, 2.6); hand(c, ...b(23, bar, 46), 4.6); hand(c, ...b(-23, bar, 46), 5.2); disc(c, b, -45, bar, 44, 11, 4, '#2f6fd8', '#1f4d9c'); disc(c, b, -51, bar, 44, 16, 4, '#d8372f', '#a3261f'); });
    }
    for (let i = 0; i < 4 && hard; i++) { const f = (t * 1.3 + i / 4) % 1; c.globalAlpha = 1 - f; oval(c, 58 + (i - 1.5) * 26 * (0.6 + f * 0.6), 40 + f * 26 - (1 - f) * 8, 1.4, 2.2, '#8fd8ff'); }
    c.globalAlpha = 1; c.fillStyle = '#ffe27a'; write(c, 'REP ' + rep, 7, 9, 1);
  }

  // ---------- on a course ----------
  function course(c: Draw, t: number) {
    const v = view(40, 84);
    wall(c, view(40, 80), '#1b2036', '#141828');
    block(c, v, [-90, -40, 10], [190, 40, 80], '#7a4d2e', '#4d2f1b', '#5f3b23');
    // The lesson, on a screen turned towards me: a ball thrown, its curve and its sum, over and over.
    shape(c, [[86, 74], [97, 77], [97, 66], [86, 63]], '#59627a'); shape(c, [[78, 78], [96, 72], [108, 78], [90, 85]], '#6a748d');
    c.save(); c.transform(0.88, 0.2, 0, 1, 64, 6);
    box(c, -3, -3, 71, 57, EDGE, 4); box(c, 0, 0, 65, 51, '#f5f8ff', 2); box(c, 0, 0, 65, 11, '#2459d8', 2); c.fillStyle = '#fff'; write(c, 'COURSE', 4, 2, 1);
    const f = (t % 5) / 5, curve = (k: number) => [9 + k * 48, 41 - 100 * k * (1 - k)];
    line(c, [[7, 15], [7, 42], [60, 42]], 1.2, '#41506e'); line(c, Array.from({ length: 16 }, (_, i) => curve((i / 15) * f)), 1.8, '#e8453c'); const [bx, by] = curve(f); oval(c, bx, by, 3, 3, '#e8453c');
    box(c, 4, 46, 57, 2, '#c9d3e6', 1); box(c, 4, 46, 57 * ((t % 40) / 40), 2, '#2459d8', 1);
    c.restore();
    const nod = abs(sin(t * 1.9)) * 2, lesson = t % 10, idea = lesson > 7.6, wrote = lesson / 7.6;
    at(c, 36, 55 + nod, 0.8, idea ? -0.05 : 0.05, () => {
      head(c, idea ? { eyes: 'open', x: 0.6, y: -1, mouth: 'agape' } : { eyes: 'open', x: 0.9, y: sin(t * 0.9) > 0.3 ? 1 : -0.6 }, t);
      c.strokeStyle = EDGE; c.lineWidth = 6; const band = () => { c.beginPath(); c.moveTo(-20, 0); c.bezierCurveTo(-27, -48, 16, -62, 29, -20); c.stroke(); }; band(); c.strokeStyle = '#3a4152'; c.lineWidth = 3.4; band();
      oval(c, -17, 9, 9.4, 12.4, EDGE); oval(c, -17, 9, 8, 11, '#e8453c'); oval(c, -18.4, 9, 5, 7.6, '#b52f28'); oval(c, -19.6, 6.4, 1.8, 2.8, '#ff8d80');
    });
    // The notebook, filling up.
    on(c, v, [-24, 0.6, 34], [1, 0, 0], [0, 0, 1], () => { box(c, -1.4, -1.4, 56.8, 36.8, EDGE, 2); box(c, 0, 0, 54, 34, '#fffdf2', 1); box(c, 26.6, 0, 1, 34, '#d9d2bb'); for (let i = 0; i < 4; i++) { const long = max(0, min(1, wrote * 4 - i)) * (20 - (i % 2) * 5); if (long) line(c, [[31, 6 + i * 7], [31 + long, 6 + i * 7]], 1.8, '#3a56a8'); line(c, [[4, 6 + i * 7], [22 - (i % 3) * 4, 6 + i * 7]], 1.8, '#8c9cc9'); } });
    const row = min(3, floor(wrote * 4)), along = (wrote * 4) % 1, [px, py] = idea ? [104, 88] : v(7 + along * 19, 1, 40 + row * 7 + sin(t * 40) * 1.2);
    line(c, [[px, py], [px + 8, py - 13]], 3.6, EDGE); line(c, [[px + 1, py - 1], [px + 8, py - 13]], 2, '#f5c02e'); hand(c, px + 6, py - 4, 5); if (!idea) hand(c, ...v(-20, 4, 56), 5.2);
    if (idea) { const y = 17 - min(1, (lesson - 7.6) * 4) * 4; for (let i = 0; i < 6; i++) { const a = -PI + (i / 5) * PI; line(c, [[13 + cos(a) * 10, y + sin(a) * 10], [13 + cos(a) * 14, y + sin(a) * 14]], 1.4, '#ffe27a'); } oval(c, 13, y, 7, 7, '#ffe27a'); oval(c, 11, y - 2, 2, 2, '#fffbe0'); box(c, 10, y + 6, 6, 5, '#9aa4b2', 1); }
  }

  // ---------- reading in bed ----------
  function reading(c: Draw, t: number) {
    const v = view(42, 76);
    wall(c, view(42, 92), '#35202b', '#24151c');
    board(c, v, '#f3ead9');
    // The bedside table, its lamp, and the warmth of it.
    block(c, v, [52, 0, 2], [30, 26, 26], '#7a4a2c', '#59341f', '#46281a');
    const [lx, ly] = v(67, 26, 14); line(c, [[lx, ly], [lx, ly - 22]], 4, EDGE); line(c, [[lx, ly], [lx, ly - 22]], 2.2, '#b98b45'); oval(c, lx, ly, 7, 3, '#8d6a35');
    shape(c, [[lx - 7, ly - 41], [lx + 7, ly - 41], [lx + 14, ly - 20], [lx - 14, ly - 20]], '#ffd98c'); oval(c, lx, ly - 20, 13, 2.6, '#fff1c4');
    const warm = c.createRadialGradient(lx, ly - 26, 4, lx, ly - 26, 86); warm.addColorStop(0, 'rgba(255,190,96,.55)'); warm.addColorStop(1, 'rgba(255,160,70,0)'); c.fillStyle = warm; c.fillRect(0, 0, SIZE, SIZE);
    const every = 4.4, f = (t % every) / every, turning = f > 0.8, k = turning ? (f - 0.8) / 0.2 : 0, lines = (f / 0.8) * 5;
    at(c, 41, 46 + sin(t * 1.3) * 0.8, 0.8, 0.06, () => head(c, { eyes: 'down', x: turning ? 1 : (lines % 1) * 2 - 1, mouth: floor(t / every) % 4 === 2 && f < 0.4 ? 'o' : undefined }, t));
    blanket(c, v, 34, 12, '#4d83a6', '#7fb2cf', '#30566f');
    // The book, open towards me: you see its covers, the tops of its pages, and the leaf that goes over.
    const Z = 62, LOW = 15, HIGH = 46, leaf = (x: number, z: number, low: number, high: number): Spot[] => [v(0, low, Z), v(x, low, Z - z), v(x, high, Z - z), v(0, high, Z)];
    const pages = (x: number) => shape(c, [v(0, HIGH - 1, Z), v(x, HIGH - 1, Z - 12), v(x * 0.96, HIGH - 1, Z - 19), v(0, HIGH - 1, Z - 6)], '#fff6df');
    pages(29); pages(-29);
    const a = k * PI, tip = cos(a) * 28, back = 13 + sin(a) * 20;
    if (turning) { shape(c, leaf(tip, back, LOW + 4, HIGH + sin(a) * 7), '#fffaf0'); for (let i = 0; i < 3; i++) line(c, [v(tip * 0.2, HIGH - 6 - i * 5, Z - back * 0.2), v(tip * 0.85, HIGH - 5 - i * 5, Z - back * 0.85)], 0.8, '#c9bfa6'); hand(c, ...v(tip, HIGH - 2 + sin(a) * 5, Z - back), 5); }
    shape(c, leaf(30, 12, LOW, HIGH), '#8c2c23'); shape(c, leaf(-30, 12, LOW, HIGH), '#b03b30');
    on(c, v, [-30, HIGH, Z - 12], [1, 0, 0.4], [0, -1, 0], () => { box(c, 4, 4, 20, 1.6, '#e7b04a'); box(c, 4, 25, 20, 1.6, '#e7b04a'); oval(c, 14, 15, 5, 5, '#e7b04a'); oval(c, 14, 15, 3.2, 3.2, '#b03b30'); });
    line(c, [v(0, LOW, Z), v(0, HIGH, Z)], 1.6, '#6f2019');
    hand(c, ...v(-31, 28, Z - 11), 5.4); if (!turning) hand(c, ...v(31, 28, Z - 11), 5);
  }

  // ---------- nothing ----------
  function nothing(c: Draw, t: number) {
    clear(c, '#3a3a46');
    for (let i = 5; i > 0; i--) oval(c, 60 + i * 2, 50, i * 17 + sin(t * 0.8) * 3, i * 16 + sin(t * 0.8) * 3, i % 2 ? '#42424f' : '#3a3a46');
    at(c, 60 + sin(t * 0.6) * 3, 52, 0.98, sin(t * 0.6) * 0.09, () => {
      head(c, { eyes: 'dull', mouth: 'agape' }, t);
      // The drool gets longer, thinks about it, and goes.
      const f = (t % 5.5) / 5.5, long = f < 0.75 ? 4 + 24 * (f / 0.75) ** 1.6 : 4, drop = f < 0.75 ? 0 : (f - 0.75) / 0.25;
      line(c, [[19, 26], [19.4, 26 + long]], 3.4, '#6db7dd'); line(c, [[19, 26], [19.4, 26 + long]], 2, '#c9efff'); oval(c, 19.4, 27 + long, 2.8, 3.4, '#c9efff');
      if (drop) oval(c, 19.4, 54 + drop * drop * 40, 2.8, 4, '#c9efff');
    });
    // A fly, the most interesting thing in the room.
    const a = t * 1.7, x = 64 + cos(a) * 48 + sin(t * 9) * 3, y = 34 + sin(a * 1.6) * 22 + cos(t * 11) * 3;
    c.globalAlpha = 0.6; oval(c, x - 2, y - 2, 2.4, 1.3, '#dfe9f2', sin(t * 60)); oval(c, x + 2, y - 2, 2.4, 1.3, '#dfe9f2', -sin(t * 60)); c.globalAlpha = 1; oval(c, x, y, 1.8, 1.4, '#0c0c10');
    c.fillStyle = '#15151b'; c.fillRect(0, 105, 128, 23); c.fillStyle = '#fff3dc'; write(c, 'DOING NOTHING' + '.'.repeat(floor(t * 1.2) % 4), 23, 111, 1);
  }

  const scenes: Record<Doing, (c: Draw, t: number, dt: number) => void> = { sleeping, working, gym, course, reading, nothing };
  return { name: () => 'Hassan right now: ' + words[doing(new Date())], draw: (c, t, dt) => scenes[doing(new Date())](c, t, dt) };
}
