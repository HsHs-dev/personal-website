import { SIZE, type Channel } from './television';
import { width, write } from './letters';

const clear = (c: CanvasRenderingContext2D, colour = '#000') => { c.fillStyle = colour; c.fillRect(0, 0, SIZE, SIZE); };
/** A picture set dot by dot, `side` dots a side, laid over the whole screen. */
function plate(side: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const own = canvas.getContext('2d', { willReadFrequently: true })!, image = own.createImageData(side, side), data = new Uint32Array(image.data.buffer);
  data.fill(0xff000000);
  return { data, lay(c: CanvasRenderingContext2D) { own.putImageData(image, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(canvas, 0, 0, SIZE, SIZE); } };
}
const rgb = (r: number, g: number, b: number) => 0xff000000 | (b << 16) | (g << 8) | r;

/**
 * Conway's Game of Life, with Bill Gosper's glider gun of 1970: the first pattern found that never stops
 * growing. Every 30 generations it fires another glider; here an "eater" in the corner swallows them.
 */
function life(): Channel {
  const N = 48, V = 42; // (some of the board lies past the edge of the screen)
  const gun = ['........................O', '......................O.O', '............OO......OO............OO', '...........O...O....OO............OO', 'OO........O.....O...OO', 'OO........O...O.OO....O.O', '..........O.....O.......O', '...........O...O', '............OO'];
  const eater = ['...O', '.OOO', 'O...', 'OO..'];
  let cells = new Uint8Array(N * N), next = new Uint8Array(N * N);
  const age = new Uint8Array(N * N), at = (x: number, y: number) => y * N + x;
  const put = (rows: string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((dot, i) => { if (dot === 'O') cells[at(x + i, y + j)] = 1; }));
  put(gun, 3, 5); put(eater, 38, 33);
  const screen = plate(V * 3);
  let due = 0;
  const step = () => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let around = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && x + i < N && y + j >= 0 && y + j < N) around += cells[at(x + i, y + j)];
      const k = at(x, y), lives = around === 3 || (around === 2 && cells[k]);
      next[k] = lives ? 1 : 0;
      age[k] = lives ? 255 : age[k] * 0.72; // (what has just died still glows a little)
    }
    [cells, next] = [next, cells];
  };
  return {
    name: () => 'Conway’s Game of Life, a glider gun firing',
    draw(c, _, dt) {
      for (due += dt * 15; due >= 1; due--) step();
      for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) {
        const k = at(x, y), a = age[k] / 255, dot = cells[k] ? rgb(150, 255, 170) : rgb(8 + 20 * a, 20 + 120 * a, 14 + 60 * a), gap = cells[k] ? rgb(40, 130, 70) : dot;
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) screen.data[(y * 3 + j) * V * 3 + x * 3 + i] = i === 2 || j === 2 ? gap : dot;
      }
      screen.lay(c);
    },
  };
}

/** My initials, wandering from edge to edge. Now and then they land exactly in a corner. */
function bouncing(): Channel {
  const colours = ['#ff5d5d', '#ffb13d', '#ffe95c', '#6df07a', '#58d6ff', '#8f8bff', '#ff78d2'];
  const w = 50, h = 26;
  let x = 12, y = 30, vx = 1, vy = 1, colour = 3, party = 0;
  return {
    name: () => 'a logo bouncing from edge to edge',
    draw(c, t, dt) {
      const go = 34 * dt;
      x += vx * go; y += vy * go * 0.94;
      const side = x <= 0 || x >= SIZE - w, end = y <= 0 || y >= SIZE - h;
      if (side) { vx = x <= 0 ? 1 : -1; x = x <= 0 ? 0 : SIZE - w; }
      if (end) { vy = y <= 0 ? 1 : -1; y = y <= 0 ? 0 : SIZE - h; }
      if (side || end) colour = (colour + 1) % colours.length;
      // A corner, or as good as one: what everybody was waiting for.
      if ((side && (y < 3 || y > SIZE - h - 3)) || (end && (x < 3 || x > SIZE - w - 3))) { party = 2.4; x = x < SIZE / 2 ? 0 : SIZE - w; y = y < SIZE / 2 ? 0 : SIZE - h; }
      party = Math.max(0, party - dt);
      clear(c);
      if (party) {
        for (let i = 0; i < 40; i++) { c.fillStyle = colours[i % 7]; c.fillRect((i * 37 + Math.sin(t * 3 + i) * 5 + SIZE) % SIZE, (i * 53 + (2.4 - party) * 60) % SIZE, 2, 3); }
        c.fillStyle = '#fff'; write(c, 'CORNER!', 64, 60, 2, true);
      }
      const at = { x: Math.round(x), y: Math.round(y) };
      c.fillStyle = colours[colour];
      c.beginPath(); c.roundRect(at.x, at.y, w, h, 7); c.fill();
      c.fillStyle = '#000'; write(c, 'HDS', at.x + w / 2 + 1, at.y + 3, 2, true);
      c.fillRect(at.x + 7, at.y + 20, w - 14, 2);
    },
  };
}

/** Where to look: at the guest book, under the screen in the wall, or left of the one on the floor. */
function sign(book: () => 'below' | 'left'): Channel {
  return {
    name: () => 'a red arrow pointing at the guest book: have you signed it?!',
    draw(c, t) {
      clear(c, '#0a0306');
      const loud = t % 0.9 < 0.62;
      c.fillStyle = loud ? '#ffe9dc' : '#ff4b3e';
      write(c, 'HAVE YOU', 64, 8, 2, true);
      write(c, 'SIGNED THE', 64, 25, 2, true);
      c.fillStyle = loud ? '#ffd94a' : '#ffe9dc';
      write(c, 'GUESTBOOK', 64, 42, 2, true);
      const left = book() === 'left';
      if (left) write(c, '?!', 103, 100, 2); else { write(c, '?', 14, 66, 3); write(c, '!', 100, 66, 3); }
      const y = 62 + Math.round(Math.abs(Math.sin(t * 4.2)) * 9);
      // (The same arrow lies on its side to point left.)
      if (left) { c.translate(58, 91); c.rotate(Math.PI / 2); c.scale(0.78, 0.78); c.translate(-64, -92); }
      const arrow = (grow: number, colour: string) => {
        c.fillStyle = colour;
        c.beginPath();
        c.moveTo(52 - grow, y - grow); c.lineTo(76 + grow, y - grow); c.lineTo(76 + grow, y + 24 - grow); c.lineTo(98 + grow * 2, y + 24 - grow); c.lineTo(64, y + 54 + grow * 1.5); c.lineTo(30 - grow * 2, y + 24 - grow); c.lineTo(52 - grow, y + 24 - grow); c.fill();
      };
      arrow(2, '#5c0a0a'); arrow(0, '#ff2a22');
      c.fillStyle = '#ff8d78'; c.fillRect(56, y + 3, 3, 21);
    },
  };
}

/** One triangle turning, filled in dot by dot, as in my pytri: three weights say whether a dot is inside, and its colour. */
function triangle(): Channel {
  const N = 96, screen = plate(N);
  const corners = [0, 1, 2].map((i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; return [Math.cos(a), Math.sin(a) + 0.12] as const; });
  return {
    name: () => 'a red, green and blue triangle, turning',
    draw(c, t) {
      screen.data.fill(rgb(6, 6, 10));
      const turn = t * 1.5, roll = t * 0.35;
      const p = corners.map(([x, y]) => {
        const a = x * Math.cos(roll) - y * Math.sin(roll), b = x * Math.sin(roll) + y * Math.cos(roll);
        const near = 3 / (3 + a * Math.sin(turn));
        return { x: N / 2 + a * Math.cos(turn) * near * 40, y: N / 2 + b * near * 40, near };
      });
      const area = (p[1].y - p[2].y) * (p[0].x - p[2].x) + (p[2].x - p[1].x) * (p[0].y - p[2].y);
      if (Math.abs(area) > 1) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = ((p[1].y - p[2].y) * (x - p[2].x) + (p[2].x - p[1].x) * (y - p[2].y)) / area;
        const v = ((p[2].y - p[0].y) * (x - p[2].x) + (p[0].x - p[2].x) * (y - p[2].y)) / area, w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        // (Farther corners count for less, or the colours would swim as it turns.)
        const a = u * p[0].near, b = v * p[1].near, d = w * p[2].near, k = 255 / (a + b + d);
        screen.data[y * N + x] = rgb(a * k, b * k, d * k);
      }
      screen.lay(c);
    },
  };
}

/** The fire of an old first-person shooter's title screen: every dot is the one below it, blown aside, and a little colder. */
function fire(): Channel {
  const N = 80, heat = new Uint8Array(N * N), screen = plate(N), HOT = 36;
  heat.fill(HOT, N * (N - 1));
  const colours = Array.from({ length: HOT + 1 }, (_, i) => {
    const f = i / HOT, up = (a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
    return rgb(8 + 247 * up(0, 0.5) ** 0.8, 6 + 240 * up(0.18, 0.95) ** 1.35, 6 + 240 * up(0.72, 1) ** 1.6);
  });
  let due = 90; // (it has been burning for a while)
  return {
    name: () => 'a fire that never goes out',
    draw(c, _, dt) {
      for (due += dt * 32; due >= 1; due--) for (let y = 1; y < N; y++) for (let x = 0; x < N; x++) {
        const from = y * N + x, luck = Math.floor(Math.random() * 4), to = from - N + 1 - luck;
        if (to >= 0) heat[to] = Math.max(0, heat[from] - (Math.random() < 0.54 ? 1 : 0));
      }
      for (let i = 0; i < heat.length; i++) screen.data[i] = colours[heat[i]];
      screen.lay(c);
    },
  };
}

/** The channel's number, up in the corner for a moment, as it was on the sets with a remote. */
type Make = (book: () => 'below' | 'left') => Channel;
const numbered = (make: Make, number: number) => (book: () => 'below' | 'left'): Channel => {
  const channel = make(book);
  let last = -9, since = 0;
  return {
    name: channel.name,
    draw(c, t, dt) {
      if (t - last > dt + 0.2) since = t;
      last = t;
      c.save(); channel.draw(c, t, dt); c.restore();
      if (t - since > 1.8) return;
      const words = 'CH' + number, x = SIZE - width(words) - 6;
      c.fillStyle = '#04140a'; c.fillRect(x - 2, 4, width(words) + 4, 11);
      c.fillStyle = '#7dffa0'; write(c, words, x, 6);
    },
  };
};
const all: Make[] = [sign, life, bouncing, triangle, fire];
export const channels = all.map((make, i) => (make === sign ? make : numbered(make, i + 1)));
