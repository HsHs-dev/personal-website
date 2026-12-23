import { plate, rgb } from './plate';
import type { Channel } from './television';

/**
 * The Mandelbrot set, for ever closer. A computer's numbers run out after some forty turns of a zoom, so
 * this one goes where that does not matter: a point where z → z² + c, after 30 steps, falls into a loop of
 * two. Around such a point the set looks the same again each time you come STRETCH times closer and turn by
 * TURN. So once it is deep enough, the view quietly steps back that much, and nobody can tell.
 */
const X = -0.7432918908524302, Y = 0.13124055230879758, LOOP = 2, STRETCH = 1.1532433281658299, TURN = 0.4726025155799104;
const WHOLE = 1.5, DEEP = 2e-5, STEPS = 16;

export function mandelbrot(): Channel {
  const N = 96, screen = plate(N), ln = Math.log(STRETCH);
  let scale = WHOLE, angle = 0, before = -9;
  // Night blue, through sky and cream, to amber and back.
  const stops = [[4, 7, 38], [22, 74, 160], [120, 200, 236], [255, 244, 214], [255, 176, 40], [150, 48, 16]];
  const colours = Array.from({ length: 512 }, (_, i) => {
    const at = (i / 512) * stops.length, a = stops[Math.floor(at)], b = stops[(Math.floor(at) + 1) % stops.length], f = at % 1, s = f * f * (3 - 2 * f);
    return a.map((v, k) => v + (b[k] - v) * s);
  });
  return {
    name: () => 'the Mandelbrot set, zooming in without end',
    draw(c, t, dt) {
      // The whole of it first, each time this comes on.
      if (t - before > 0.5) { scale = WHOLE; angle = 0; }
      before = t;
      scale *= Math.exp(-dt * 0.55);
      if (scale < DEEP) { scale *= STRETCH ** STEPS; angle += TURN * STEPS; }
      // How many loops deeper than the whole picture: each takes every dot LOOP steps longer.
      const depth = -Math.log(scale) / ln, most = 70 + Math.max(0, depth) * LOOP + 60, cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N * 2 - 1, v = 1 - (j + 0.5) / N * 2, cx = X + u * cos - v * sin, cy = Y + u * sin + v * cos;
        let x = 0, y = 0, dx = 0, dy = 0, n = 0, x2 = 0, y2 = 0;
        for (; n < most && x2 + y2 < 400; n++) {
          const nx = 2 * (x * dx - y * dy) + 1; dy = 2 * (x * dy + y * dx); dx = nx;
          y = 2 * x * y + cy; x = x2 - y2 + cx; x2 = x * x; y2 = y * y;
        }
        if (n >= most) { screen.data[j * N + i] = rgb(2, 2, 8); continue; }
        const r = Math.sqrt(x2 + y2), smooth = n + 1 - Math.log2(Math.log(r));
        // How far the dot is from the set, in dots: the thin threads glow instead of flickering.
        const near = Math.min(1, (r * Math.log(r) / Math.hypot(dx, dy)) / scale * N * 0.5);
        const colour = colours[Math.floor((((smooth - Math.max(0, depth) * LOOP) * 0.021 + 0.62) % 1 + 1) % 1 * 512)], light = 0.25 + 0.75 * Math.sqrt(near);
        screen.data[j * N + i] = rgb(colour[0] * light, colour[1] * light, colour[2] * light);
      }
      screen.lay(c);
    },
  };
}
