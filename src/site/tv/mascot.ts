import bareUrl from './bare.webp';
import faceUrl from './face.webp';
import { write } from './letters';
import { clear } from './plate';
import { SIZE, type Channel } from './television';

/**
 * What I am (probably) doing right now, by the clock where I live: asleep, at work, at the gym, on a course,
 * reading in bed, or, in between, nothing at all. My head is the pixel portrait from the hall's sign, with
 * its eyes taken out so that these can move; everything else is drawn here.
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
/** A limb: skin with a dark edge, bent at its middle. */
const limb = (c: Draw, points: number[][], width: number, colour = SKIN) => { line(c, points, width + 2, EDGE); line(c, points, width, colour); };
const hand = (c: Draw, x: number, y: number, r: number) => { oval(c, x, y, r + 1, r + 1, EDGE); oval(c, x, y, r, r, SKIN); oval(c, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.3, '#ffcba3'); };
const wave = (t: number, every: number) => 0.5 - 0.5 * cos((t / every) * PI * 2);

type Eyes = 'open' | 'shut' | 'mad' | 'dull' | 'squeezed' | 'down';
interface Look { eyes: Eyes; x?: number; y?: number; bare?: boolean; mouth?: 'grin' | 'agape' | 'o' | 'effort' }

export function mascot(): Channel {
  const load = (url: string) => { const image = new Image(); image.src = url; return image; };
  const face = load(faceUrl), bare = load(bareUrl);

  /** The head with its middle at 0, 0, in its own dots: 67 wide, 81 tall. */
  function head(c: Draw, look: Look, t: number) {
    const image = look.bare ? bare : face;
    c.imageSmoothingEnabled = true;
    if (image.complete && image.naturalWidth) c.drawImage(image, -33.5, -40.5);
    const x = look.x ?? 0, y = look.y ?? 0;
    for (const side of [-1, 1]) {
      const ex = side < 0 ? -10 : 11, ey = 2.6;
      if (look.eyes === 'open') {
        box(c, ex - 5, ey - 2.2, 10, 5, '#fff6ea', 2); oval(c, ex + x * 2.4, ey + 0.2 + y * 1.2, 2.3, 2.4, LINE); oval(c, ex + x * 2.4 - 0.7, ey - 0.5, 0.7, 0.7, '#fff');
        line(c, [[ex - 6, ey - 2], [ex, ey - 3.4], [ex + 6, ey - 2]], 1.6, LINE);
        if (t % 4.1 < 0.12) box(c, ex - 6, ey - 3, 12, 6, '#e79a69');
      } else if (look.eyes === 'shut') {
        line(c, [[ex - 6, ey], [ex - 3, ey + 2.4], [ex + 3, ey + 2.4], [ex + 6, ey]], 1.8, LINE);
        line(c, [[ex + side * 6, ey], [ex + side * 7.6, ey + 1.6]], 1.2, LINE);
      } else if (look.eyes === 'mad') {
        // Eyes that have not been shut since Tuesday.
        const r = 7.4 + sin(t * 31 + side) * 0.5;
        oval(c, ex, ey, r + 1.2, r + 1.2, LINE); oval(c, ex, ey, r, r, '#fffaf2');
        for (let i = 0; i < 5; i++) { const a = i * 1.3 + side; line(c, [[ex + cos(a) * r * 0.95, ey + sin(a) * r * 0.95], [ex + cos(a + 0.25) * r * 0.6, ey + sin(a + 0.25) * r * 0.6]], 0.8, '#e2483d'); }
        oval(c, ex + x * 2 + sin(t * 43 + side * 2) * 1.1, ey + y * 2 + cos(t * 37 + side) * 1.1, 1.9, 1.9, LINE);
      } else if (look.eyes === 'dull') {
        box(c, ex - 5.5, ey - 3, 11, 6.5, '#fff6ea', 3); oval(c, ex + side * 2.2 + sin(t * 0.7 + side) * 0.6, ey + 0.8 + side * 0.7, 2, 2, LINE);
        box(c, ex - 6.5, ey - 4, 13, 3.8, '#dd9164', 1); line(c, [[ex - 6, ey - 0.4], [ex + 6, ey - 0.4]], 1.3, LINE);
      } else if (look.eyes === 'squeezed') line(c, [[ex + side * 5, ey - 3], [ex - side * 4, ey], [ex + side * 5, ey + 3]], 2, LINE);
      else {
        // Looking down at something, from side to side.
        box(c, ex - 5, ey - 0.5, 10, 4, '#fff6ea', 1.5); oval(c, ex + x * 3, ey + 2, 2, 1.8, LINE);
        box(c, ex - 6, ey - 3.6, 12, 4, '#e09768', 1); line(c, [[ex - 6, ey + 0.4], [ex + 6, ey + 0.4]], 1.6, LINE);
      }
    }
    if (look.mouth) {
      box(c, -8.6, 19.4, 18.4, 7.2, '#f2a06e', 2);
      if (look.mouth === 'grin') { box(c, -10, 17.6, 21, 9, LINE, 4); box(c, -8.6, 18.8, 18.2, 6.4, '#fffdf5', 2.5); for (let i = -2; i < 4; i++) box(c, i * 3.1 - 0.6, 18.8, 0.7, 6.4, '#8a7466'); box(c, -8.6, 21.7, 18.2, 0.7, '#8a7466'); }
      if (look.mouth === 'effort') { box(c, -7, 19, 15, 6.4, LINE, 3); box(c, -5.8, 20, 12.6, 4.4, '#fffdf5', 1.5); for (let i = -1; i < 3; i++) box(c, i * 3.1, 20, 0.7, 4.4, '#8a7466'); }
      if (look.mouth === 'agape') { oval(c, 0.5, 23, 6.6, 5.6, LINE); oval(c, 0.5, 25.4, 4.4, 2.6, '#d2574f'); }
      if (look.mouth === 'o') oval(c, 0.5, 22.4, 3, 3.2, LINE);
    }
  }
  /** Puts what is drawn next at a place, a size and a tilt. */
  const at = (c: Draw, x: number, y: number, size: number, turn: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); draw(); c.restore(); };

  // ---------- asleep ----------
  function nightcap(c: Draw, t: number) {
    const NAVY = '#1f3f86', WHITE = '#f4f3f7', sway = sin(t * 1.4) * 1.5;
    const striped = (shape: () => void, count: number, stripe: (i: number) => void) => { c.save(); shape(); c.lineWidth = 3; c.strokeStyle = LINE; c.stroke(); c.clip(); c.fillStyle = WHITE; c.fillRect(-90, -90, 180, 180); for (let i = 0; i < count; i++) stripe(i); c.restore(); };
    // The tail falls over his ear, getting narrower, with a pompom at its end.
    const spine = (f: number) => ({ x: 6 + 44 * sin(min(1, f * 1.25) * PI * 0.5) + sway * f * f, y: -45 + 60 * f * f - 5 * sin(f * PI) });
    const wide = (f: number) => 15 - 10.5 * f;
    const edge = (side: number) => Array.from({ length: 13 }, (_, i) => { const f = i / 12, p = spine(f), q = spine(f + 0.02), a = Math.atan2(q.y - p.y, q.x - p.x) + (side * PI) / 2; return [p.x + cos(a) * wide(f), p.y + sin(a) * wide(f)]; });
    striped(() => { c.beginPath(); [...edge(1), ...edge(-1).reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, 7, (i) => {
      const f = 0.12 + i / 7.4, p = spine(f), q = spine(f + 0.02), a = Math.atan2(q.y - p.y, q.x - p.x) + PI / 2;
      line(c, [[p.x + cos(a) * 20, p.y + sin(a) * 20], [p.x - cos(a) * 20, p.y - sin(a) * 20]], 5, NAVY);
    });
    striped(() => { c.beginPath(); c.moveTo(-35, -13); c.bezierCurveTo(-39, -44, -20, -58, 4, -57); c.bezierCurveTo(28, -56, 38, -38, 35, -13); c.quadraticCurveTo(0, -25, -35, -13); c.closePath(); }, 5, (i) => {
      c.strokeStyle = NAVY; c.lineWidth = 5.2; c.beginPath(); c.moveTo(-44, -13 - i * 10.5); c.quadraticCurveTo(0, -27 - i * 10.5, 44, -13 - i * 10.5); c.stroke();
    });
    const end = spine(1);
    line(c, [[end.x, end.y], [end.x + sway * 0.4, end.y + 7]], 1.6, WHITE);
    oval(c, end.x + sway * 0.5, end.y + 13, 8.4, 8.4, LINE); oval(c, end.x + sway * 0.5, end.y + 13, 7.2, 7.2, '#fbfbfe'); oval(c, end.x + sway * 0.5 - 2, end.y + 11, 2.6, 2.2, '#dcdfee');
    for (const i of [-2, 0, 2]) line(c, [[end.x + sway * 0.5 + i * 0.6, end.y + 20], [end.x + sway * 0.7 + i, end.y + 26]], 1, '#e9eaf4');
  }
  function sleeping(c: Draw, t: number) {
    clear(c, '#0b1233');
    // A window with the moon in it.
    box(c, 8, 8, 34, 34, '#3d2a22', 2); box(c, 11, 11, 28, 28, '#16265e');
    oval(c, 29, 22, 7, 7, '#fff3c4'); oval(c, 26, 20, 6, 6, '#16265e');
    for (const [x, y, k] of [[15, 16, 0], [18, 33, 2], [34, 34, 4], [22, 25, 5]]) { c.globalAlpha = 0.4 + 0.6 * wave(t + k, 2.6); c.fillStyle = '#fff'; c.fillRect(x, y, 1.6, 1.6); }
    c.globalAlpha = 1; box(c, 24, 11, 2, 28, '#3d2a22'); box(c, 11, 24, 28, 2, '#3d2a22');
    // The bed: headboard, pillow, and a blanket that breathes.
    const breath = wave(t, 4.2);
    box(c, 6, 60, 116, 60, '#4a2c1d', 8); box(c, 10, 64, 108, 50, '#6a4229', 6);
    box(c, 13, 62, 98, 40, EDGE, 16); box(c, 14, 63, 96, 38, '#e8ecfb', 15); box(c, 20, 66, 40, 8, '#fff', 4);
    at(c, 53, 67 - breath * 1.2, 0.84, -0.1, () => {
      head(c, { eyes: 'shut', bare: true, mouth: breath > 0.6 ? 'o' : undefined }, t);
      nightcap(c, t);
      // The bubble at his nose: out as he breathes out, and once in a while it pops.
      const turn = floor(t / 4.2) % 3, f = (t / 4.2) % 1, pops = turn === 2 && f > 0.56, r = pops ? 0 : 2 + 10.5 * wave(t, 4.2);
      if (r) {
        c.save(); c.translate(-4, 15); c.rotate(1.15);
        oval(c, 0, r, r + 1, r + 1.2, '#4a7fb8'); oval(c, 0, r, r, r + 0.2, '#a9dcff'); c.globalAlpha = 0.55; oval(c, 0, r + 1, r * 0.75, r * 0.75, '#d9f2ff'); c.globalAlpha = 1; oval(c, -r * 0.35, r * 0.55, r * 0.24, r * 0.3, '#fff');
        c.restore();
      } else if (f < 0.66) for (let i = 0; i < 7; i++) { const a = i * 0.9; line(c, [[-6 + cos(a) * 8, 24 + sin(a) * 8], [-6 + cos(a) * 12, 24 + sin(a) * 12]], 1.4, '#bfe6ff'); }
    });
    c.save(); c.beginPath(); c.moveTo(0, 128); c.lineTo(0, 109 - breath * 2); c.quadraticCurveTo(60, 99 - breath * 5, 128, 109 - breath * 2); c.lineTo(128, 128); c.closePath();
    c.lineWidth = 2.5; c.strokeStyle = EDGE; c.stroke(); c.fillStyle = '#b8443a'; c.fill(); c.clip();
    for (let i = 0; i < 9; i++) box(c, i * 16 - 2, 80, 5, 60, '#d9634f'); for (let i = 0; i < 3; i++) box(c, 0, 108 + i * 10 - breath * 4, 128, 2.5, '#8f2f2a');
    c.restore();
    // Zzz, larger as they drift off.
    c.fillStyle = '#dfeaff';
    for (let i = 0; i < 3; i++) { const f = (t / 4.8 + i / 3) % 1; c.globalAlpha = min(1, f * 6) * min(1, (1 - f) * 3); write(c, 'Z', 104 + f * 5 + sin(f * 9) * 3, 42 - f * 36, f < 0.3 ? 1 : f < 0.62 ? 2 : 3); }
    c.globalAlpha = 1;
  }

  // ---------- at work ----------
  const flying: { x: number; y: number; vx: number; vy: number; sign: string; life: number }[] = [];
  let hit = 0;
  function working(c: Draw, t: number, dt: number) {
    clear(c, '#10202a');
    // Code going past far too quickly.
    for (let i = 0; i < 13; i++) { const n = floor(t * 14) + i, long = 14 + ((n * 37) % 46); box(c, 6 + ((n * 13) % 3) * 6, i * 9 + 4 - (t * 14 % 1) * 9, long, 3, ['#1d4a4e', '#3a3560', '#1f4a34', '#54402a'][n % 4], 1); box(c, 84 + ((n * 7) % 3) * 5, i * 9 + 8 - (t * 14 % 1) * 9, 10 + ((n * 23) % 26), 3, ['#3a3560', '#1f4a34', '#1d4a4e'][n % 3], 1); }
    const round = t % 6.4, coffee = round > 4.1, gulp = coffee ? min(1, (round - 4.1) / 0.22) * min(1, (6.4 - round) / 0.22) : 0;
    const shake = sin(t * 47) * 0.9;
    box(c, 0, 96, 128, 32, '#6d4227'); box(c, 0, 96, 128, 2, '#9a6440');
    // The mugs so far, and today's.
    const mug = (x: number, y: number, turn = 0) => at(c, x, y, 1, turn, () => { oval(c, 7, 0, 4, 4, '#e8e2d4'); oval(c, 7, 0, 2, 2, '#6d4227'); box(c, -6, -7, 12, 14, EDGE, 2); box(c, -5, -6, 10, 12, '#f4efe2', 2); box(c, -5, -2, 10, 3, '#d8472f'); });
    const drunk = min(4, floor(t / 6.4) % 6);
    for (let i = 0; i < drunk; i++) mug(9 + (i % 2) * 13, 100 - floor(i / 2) * 13);
    at(c, 64 + shake, 47 + abs(sin(t * 23)) * 1.8 - gulp * 2, 0.92, sin(t * 19) * 0.025 - gulp * 0.16, () => {
      head(c, { eyes: 'mad', y: coffee ? -0.4 : 0.6, mouth: coffee ? 'o' : 'grin' }, t);
      for (let i = 0; i < 3; i++) { const f = (t * 1.4 + i / 3) % 1; c.globalAlpha = 1 - f; oval(c, 36 + i * 2 + f * 5, -26 + i * 8 + f * 12, 1.6, 2.6, '#8fd8ff', -0.4); } c.globalAlpha = 1;
    });
    // The laptop, opened flat, seen over its back.
    c.fillStyle = EDGE; c.beginPath(); c.moveTo(28, 92); c.lineTo(100, 92); c.lineTo(110, 113); c.lineTo(18, 113); c.fill();
    c.fillStyle = '#aab3bb'; c.beginPath(); c.moveTo(29, 93); c.lineTo(99, 93); c.lineTo(108, 112); c.lineTo(20, 112); c.fill();
    const beat = floor(t * 17);
    for (let row = 0; row < 4; row++) for (let k = 0; k < 11; k++) { const w = 5.5 + row * 0.45, x = 64 + (k - 5.5) * (w + 0.7), lit = !coffee || k > 5 ? (beat * 7 + row * 5) % 11 === k : false; box(c, x, 94.5 + row * 4, w, 3, lit ? '#7dffb0' : '#2a3138', 0.8); }
    box(c, 17, 113, 94, 13, EDGE, 3); box(c, 19, 114, 90, 11, '#8b959e', 2); write(((c.fillStyle = '#dff4ff'), c), 'H', 64, 116, 1, true);
    // Two fists, taking turns; one of them stops for coffee.
    const pound = (side: number) => { const f = abs(sin(t * 21 + (side > 0 ? 0 : PI / 2))), n = floor((t * 21) / PI + (side > 0 ? 0 : 0.5)); return { x: 64 + side * (12 + ((n * 29) % 18)), y: 98 - f * 17, down: f < 0.25 }; };
    for (const side of [-1, 1]) {
      const p = pound(side);
      if (side > 0 && coffee) { const x = 92 - gulp * 24, y = 98 - gulp * 34; at(c, x, y, 1.15, -gulp * (0.7 + 0.15 * sin(t * 30)), () => mug(0, 0)); hand(c, x + 7, y + 3, 5); continue; }
      hand(c, p.x, p.y, 5.6);
      if (p.down) { c.fillStyle = '#ffe27a'; for (const a of [-2.6, -1.9, -1.2, -0.5]) line(c, [[p.x + cos(a) * 8, p.y + sin(a) * 6], [p.x + cos(a) * 12, p.y + sin(a) * 10]], 1.2, '#ffe27a'); }
    }
    for (hit += dt * 9; hit >= 1; hit--) if (flying.length < 16) flying.push({ x: 40 + Math.random() * 48, y: 92, vx: (Math.random() - 0.5) * 80, vy: -70 - Math.random() * 50, sign: 'IF0!1/>?FOR'[floor(Math.random() * 11)], life: 1 });
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 130 * dt; f.life -= dt * 0.9; if (f.life <= 0) { flying.splice(i, 1); continue; } c.globalAlpha = min(1, f.life * 2); c.fillStyle = '#8dffbd'; write(c, f.sign, f.x, f.y, 1); }
    c.globalAlpha = 1;
  }

  // ---------- at the gym ----------
  const shoe = (c: Draw, x: number, y: number, way: number) => at(c, x, y, 1, 0, () => { c.scale(way, 1); box(c, -5, -5, 14, 8, EDGE, 3); box(c, -4, -4, 9, 5, '#f0f3f6', 2); box(c, 2, -2, 6, 3, '#e8453c', 1.5); box(c, -4, 1, 12, 1.6, '#fff', 0.8); });
  const plates = (c: Draw, x: number, y: number, way: number) => { box(c, x + way * 1 - 2.5, y - 15, 5, 30, EDGE, 2); box(c, x + way * 1 - 1.5, y - 14, 3, 28, '#d8372f', 1); box(c, x + way * 6 - 2.5, y - 11, 5, 22, EDGE, 2); box(c, x + way * 6 - 1.5, y - 10, 3, 20, '#2f6fd8', 1); };
  function gym(c: Draw, t: number) {
    clear(c, '#26323f');
    for (let i = 0; i < 6; i++) box(c, i * 24 - 4, 0, 1.5, 92, '#1d2731');
    box(c, 0, 14, 128, 3, '#f0c02e'); box(c, 0, 92, 128, 36, '#15191e'); box(c, 0, 92, 128, 2, '#3b4652');
    const EACH = 9, which = floor(t / EACH) % 3, now = t % EACH;
    const every = which === 1 ? 1.1 : 1.5, up = wave(now, every), rep = floor(now / every) + 1, hard = now > EACH * 0.55;
    const eyes: Eyes = hard && up < 0.75 ? 'squeezed' : 'open', mouth = hard ? 'effort' as const : up < 0.4 ? 'o' as const : undefined;
    if (which === 0) {
      // Squats: down, and up again with the bar across the back of the neck.
      const low = (1 - up) * 20, y = 56 + low, shake = hard ? sin(t * 50) * 0.7 : 0;
      for (const way of [-1, 1]) {
        limb(c, [[64 + way * 9, y + 18], [64 + way * (14 + low * 0.75), (y + 18 + 108) / 2 - low * 0.12], [64 + way * 15, 107]], 6);
        shoe(c, 64 + way * 15, 111, way);
      }
      line(c, [[6, y + 9], [122, y + 9]], 4.5, EDGE); line(c, [[6, y + 9], [122, y + 9]], 2.5, '#c8d0d8');
      plates(c, 16, y + 9, -1); plates(c, 112, y + 9, 1);
      at(c, 64 + shake, y - 2, 0.56, 0, () => head(c, { eyes, mouth, y: -0.5 }, t));
      hand(c, 37, y + 9, 4.6); hand(c, 91, y + 9, 4.6);
    } else if (which === 1) {
      // Curls, one arm after the other.
      const y = 54 + sin(now * 5.7) * 1;
      for (const way of [-1, 1]) { limb(c, [[64 + way * 8, y + 18], [64 + way * 12, 92], [64 + way * 13, 107]], 6); shoe(c, 64 + way * 13, 111, way); }
      const bell = (x: number, h: number, turn: number) => at(c, x, h, 1, turn, () => { line(c, [[-8, 0], [8, 0]], 3, '#c8d0d8'); for (const way of [-1, 1]) { box(c, way * 9 - 4, -8, 8, 16, EDGE, 2); box(c, way * 9 - 3, -7, 6, 14, '#5b6875', 1.5); } });
      for (const way of [-1, 1]) {
        const lift = way < 0 ? up : 1 - up, a = PI * 0.5 - lift * 2.3, ex = 64 + way * 28, ey = y + 20, hx = ex + way * cos(a) * 15 + way * 2, hy = ey + sin(a) * 15;
        limb(c, [[64 + way * 17, y + 10], [ex, ey], [hx, hy]], 5.4);
        bell(hx, hy, way * 0.15); hand(c, hx, hy, 4.4);
      }
      at(c, 64, y - 2, 0.58, sin(now * 5.7) * 0.05, () => head(c, { eyes, mouth, x: up * 2 - 1 }, t));
    } else {
      // Bench press: on his back, the bar straight up over him.
      box(c, 22, 90, 62, 7, EDGE, 3); box(c, 23, 91, 60, 5, '#c23a32', 2); for (const x of [30, 74]) line(c, [[x, 97], [x, 112]], 3, '#77838f');
      const bar = 60 - up * 24, shake = hard ? sin(t * 48) * 0.8 : 0;
      limb(c, [[67, 80], [88, 78], [92, 107]], 6.4); shoe(c, 93, 111, 1);
      limb(c, [[64, 84], [80, 84], [80, 107]], 6.4); shoe(c, 81, 111, 1);
      at(c, 45, 72, 0.56, -PI / 2, () => head(c, { eyes, mouth, x: 0.4, y: -0.8 }, t));
      limb(c, [[58, 76], [68 - up * 6, (76 + bar) / 2 + 3], [60, bar + 5]], 5.4);
      at(c, 60 + shake, bar, 1, 0, () => { oval(c, 0, 0, 17, 17, EDGE); oval(c, 0, 0, 15.6, 15.6, '#d8372f'); oval(c, 0, 0, 11, 11, '#b32a24'); oval(c, 0, 0, 5, 5, '#c8d0d8'); oval(c, 0, 0, 2, 2, EDGE); });
      hand(c, 60 + shake, bar + 5, 4.6);
    }
    for (let i = 0; i < 4 && hard; i++) { const f = (t * 1.3 + i / 4) % 1; c.globalAlpha = 1 - f; oval(c, 64 + (i - 1.5) * 26 * (0.6 + f * 0.6), 44 + f * 26 - (1 - f) * 8, 1.4, 2.2, '#8fd8ff'); }
    c.globalAlpha = 1; c.fillStyle = '#ffe27a'; write(c, 'REP ' + rep, 7, 120 - 2, 1);
  }

  // ---------- on a course ----------
  function course(c: Draw, t: number) {
    clear(c, '#1b2036');
    // The lesson: a ball thrown, its curve and its sum, over and over.
    box(c, 30, 6, 92, 62, EDGE, 4); box(c, 32, 8, 88, 58, '#f5f8ff', 2); box(c, 32, 8, 88, 11, '#2459d8', 2); c.fillStyle = '#fff'; write(c, 'COURSE', 36, 10, 1);
    box(c, 100, 11, 16, 5, '#7ea2f5', 1);
    const f = (t % 5) / 5, curve = (k: number) => [42 + k * 66, 56 - 100 * k * (1 - k) * 1.2];
    line(c, [[40, 24], [40, 57], [114, 57]], 1.2, '#41506e'); line(c, Array.from({ length: 16 }, (_, i) => curve((i / 15) * f)), 1.8, '#e8453c'); const [bx, by] = curve(f); oval(c, bx, by, 3, 3, '#e8453c');
    box(c, 36, 61.5, 80, 2, '#c9d3e6', 1); box(c, 36, 61.5, 80 * ((t % 40) / 40), 2, '#2459d8', 1);
    box(c, 72, 68, 8, 8, '#59627a'); box(c, 60, 75, 32, 3, '#59627a', 1);
    box(c, 0, 100, 128, 28, '#7a4d2e'); box(c, 0, 100, 128, 2, '#a5714a');
    const nod = abs(sin(t * 1.9)) * 2, idea = t % 10 > 7.6, writing = !idea;
    // The notebook, filling up.
    at(c, 86, 112, 1, -0.06, () => { box(c, -23, -9, 46, 20, EDGE, 2); box(c, -22, -8, 44, 18, '#fffdf2', 1); const wrote = (t % 10) / 7.6; for (let i = 0; i < 4; i++) { const long = max(0, min(1, wrote * 4 - i)) * (30 - (i % 2) * 7); if (long) line(c, [[-17, -4 + i * 4], [-17 + long, -4 + i * 4]], 1, '#3a56a8'); } });
    const row = min(3, floor(((t % 10) / 7.6) * 4)), along = (((t % 10) / 7.6) * 4) % 1, px = writing ? 70 + along * 28 : 104, py = writing ? 107 + row * 4 + sin(t * 40) * 0.9 : 96;
    at(c, 36, 72 + nod, 0.82, idea ? 0.05 : 0.09, () => {
      head(c, idea ? { eyes: 'open', x: 1, y: -1, mouth: 'agape' } : { eyes: 'open', x: 0.9, y: sin(t * 0.9) > 0.3 ? 1 : -0.6 }, t);
      line(c, Array.from({ length: 13 }, (_, i) => { const a = PI + (i / 12) * PI; return [cos(a) * 36, -4 + sin(a) * 42]; }), 4, '#20242e'); for (const way of [-1, 1]) { box(c, way * 35 - 5, -6, 10, 20, EDGE, 4); box(c, way * 35 - 3.5, -4.5, 7, 17, '#e8453c', 3); }
    });
    line(c, [[px, py], [px + 9, py - 12]], 3.4, EDGE); line(c, [[px + 1, py - 1], [px + 9, py - 12]], 2, '#f5c02e'); hand(c, px + 6, py - 4, 4.6);
    if (idea) { const y = 20 - min(1, (t % 10 - 7.6) * 4) * 4; for (let i = 0; i < 6; i++) { const a = -PI + (i / 5) * PI; line(c, [[17 + cos(a) * 10, y + sin(a) * 10], [17 + cos(a) * 14, y + sin(a) * 14]], 1.4, '#ffe27a'); } oval(c, 17, y, 7, 7, '#ffe27a'); oval(c, 15, y - 2, 2, 2, '#fffbe0'); box(c, 14, y + 6, 6, 5, '#9aa4b2', 1); }
  }

  // ---------- reading in bed ----------
  function reading(c: Draw, t: number) {
    clear(c, '#2a1a24');
    // The bedside lamp and its warm circle.
    const warm = c.createRadialGradient(108, 38, 4, 108, 38, 90); warm.addColorStop(0, 'rgba(255,190,96,.75)'); warm.addColorStop(1, 'rgba(255,160,70,0)'); c.fillStyle = warm; c.fillRect(0, 0, SIZE, SIZE);
    line(c, [[108, 44], [108, 70]], 3, '#8d6a35'); c.fillStyle = '#ffd98c'; c.beginPath(); c.moveTo(101, 24); c.lineTo(115, 24); c.lineTo(122, 44); c.lineTo(94, 44); c.fill(); box(c, 98, 69, 20, 3, '#8d6a35', 1); box(c, 92, 72, 40, 60, '#59341f', 2);
    box(c, 0, 40, 92, 70, '#59341f', 8); box(c, 4, 44, 84, 60, '#7a4a2c', 6); box(c, 5, 46, 82, 46, EDGE, 16); box(c, 6, 47, 80, 44, '#f3ead9', 15);
    const every = 4.4, f = (t % every) / every, turning = f > 0.82, k = turning ? (f - 0.82) / 0.18 : 0, lines = (f / 0.82) * 5;
    at(c, 46, 58 + sin(t * 1.3) * 0.8, 0.84, 0.02, () => head(c, { eyes: 'down', x: turning ? 1 : (lines % 1) * 2 - 1, mouth: floor(t / every) % 4 === 2 && f < 0.4 ? 'o' : undefined }, t));
    c.fillStyle = '#3f6f8f'; c.beginPath(); c.moveTo(0, 128); c.lineTo(0, 104); c.quadraticCurveTo(56, 92, 128, 106); c.lineTo(128, 128); c.fill(); for (let i = 0; i < 6; i++) box(c, i * 24 + 3, 112 + (i % 2) * 8, 7, 7, '#6fa3bf', 2);
    // The book, open towards him: its cover, the edges of its pages, and the leaf that goes over.
    const X = 46, Y = 104;
    for (const way of [-1, 1]) {
      c.fillStyle = EDGE; c.beginPath(); c.moveTo(X, Y + 13); c.lineTo(X + way * 34, Y + 7); c.lineTo(X + way * 35, Y - 19); c.lineTo(X, Y - 13); c.fill();
      c.fillStyle = '#9c3329'; c.beginPath(); c.moveTo(X, Y + 12); c.lineTo(X + way * 33, Y + 6); c.lineTo(X + way * 34, Y - 16); c.lineTo(X, Y - 10); c.fill();
      c.fillStyle = '#fff6df'; c.beginPath(); c.moveTo(X, Y - 11); c.quadraticCurveTo(X + way * 14, Y - 19, X + way * 33, Y - 17.5); c.lineTo(X + way * 33, Y - 15); c.lineTo(X, Y - 8); c.fill();
      line(c, [[X + way * 7, Y + 6], [X + way * 27, Y + 2.5]], 1.4, '#e7b04a'); line(c, [[X + way * 7, Y - 5], [X + way * 27, Y - 9]], 1.4, '#e7b04a');
    }
    if (turning) { const a = k * PI, tip = X + cos(a) * 32, high = Y - 14 - sin(a) * 24; c.fillStyle = EDGE; c.beginPath(); c.moveTo(X - 1, Y - 9); c.quadraticCurveTo(X + cos(a) * 12, high - 5, tip, high - 1); c.lineTo(tip, high + 9); c.quadraticCurveTo(X + cos(a) * 12, high + 8, X, Y - 6); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(X, Y - 9); c.quadraticCurveTo(X + cos(a) * 12, high - 4, tip, high); c.lineTo(tip, high + 8); c.quadraticCurveTo(X + cos(a) * 12, high + 7, X, Y - 7); c.fill(); }
    hand(c, X - 33, Y - 1, 5); hand(c, turning ? X + cos(k * PI) * 32 : X + 33, turning ? Y - 12 - sin(k * PI) * 20 : Y - 1, 5);
  }

  // ---------- nothing ----------
  function nothing(c: Draw, t: number) {
    clear(c, '#3a3a46');
    for (let i = 5; i > 0; i--) oval(c, 64, 50, i * 17 + sin(t * 0.8) * 3, i * 17 + sin(t * 0.8) * 3, i % 2 ? '#42424f' : '#3a3a46');
    at(c, 64 + sin(t * 0.6) * 3, 52, 0.98, sin(t * 0.6) * 0.09, () => {
      head(c, { eyes: 'dull', mouth: 'agape' }, t);
      // The drool gets longer, thinks about it, and goes.
      const f = (t % 5.5) / 5.5, long = f < 0.75 ? 4 + 24 * (f / 0.75) ** 1.6 : 4, drop = f < 0.75 ? 0 : (f - 0.75) / 0.25;
      line(c, [[5, 26], [5.4, 26 + long]], 3.4, '#6db7dd'); line(c, [[5, 26], [5.4, 26 + long]], 2, '#c9efff'); oval(c, 5.4, 27 + long, 2.8, 3.4, '#c9efff');
      if (drop) oval(c, 5.4, 54 + drop * drop * 40, 2.8, 4, '#c9efff');
    });
    // A fly, the most interesting thing in the room.
    const a = t * 1.7, x = 64 + cos(a) * 48 + sin(t * 9) * 3, y = 34 + sin(a * 1.6) * 22 + cos(t * 11) * 3;
    c.globalAlpha = 0.6; oval(c, x - 2, y - 2, 2.4, 1.3, '#dfe9f2', sin(t * 60)); oval(c, x + 2, y - 2, 2.4, 1.3, '#dfe9f2', -sin(t * 60)); c.globalAlpha = 1; oval(c, x, y, 1.8, 1.4, '#0c0c10');
    c.fillStyle = '#15151b'; c.fillRect(0, 105, 128, 23); c.fillStyle = '#fff3dc'; write(c, 'DOING NOTHING' + '.'.repeat(floor(t * 1.2) % 4), 23, 111, 1);
  }

  const scenes: Record<Doing, (c: Draw, t: number, dt: number) => void> = { sleeping, working, gym, course, reading, nothing };
  return { name: () => 'Hassan right now: ' + words[doing(new Date())], draw: (c, t, dt) => scenes[doing(new Date())](c, t, dt) };
}
