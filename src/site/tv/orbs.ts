import { clear } from './plate';
import type { Channel } from './television';

/** How many places back each light's tail reaches, and how far apart they are, in seconds. */
const TAIL = 9, APART = 0.035;

/** Blue lights going round each other in the dark: a ring that leans every way in turn, on which they bunch up and spread out. */
export function orbs(): Channel {
  const { sin, cos, PI } = Math, MANY = 8, S = 48;
  const lamp = document.createElement('canvas');
  lamp.width = lamp.height = S;
  const g = lamp.getContext('2d')!, light = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [at, colour] of [[0, 'rgba(240,250,255,1)'], [0.09, 'rgba(170,220,255,0.95)'], [0.2, 'rgba(50,140,255,0.62)'], [0.45, 'rgba(12,70,230,0.22)'], [1, 'rgba(0,30,160,0)']] as const) light.addColorStop(at, colour);
  g.fillStyle = light; g.fillRect(0, 0, S, S);
  /** Where light `i` is at a moment. It depends on nothing else, so a tail is only the same question a little earlier. */
  function place(i: number, t: number) {
    const spread = 0.62 + 0.38 * sin(t * 0.37), own = (i / MANY) * PI * 2 * spread + 0.35 * sin(t * 0.8 + i * 1.7) * (1 - spread);
    const a = t * 1.5 + own, wide = 37 + 6 * sin(t * 0.53), lift = 9 * sin(a * 2 + t * 0.3) * sin(t * 0.21);
    let x = cos(a) * wide, y = lift, z = sin(a) * wide;
    const lean = t * 0.31, turn = 0.5 + 0.85 * sin(t * 0.23);
    [y, z] = [y * cos(turn) - z * sin(turn), y * sin(turn) + z * cos(turn)];
    [x, y] = [x * cos(lean) - y * sin(lean), x * sin(lean) + y * cos(lean)];
    const near = 130 / (130 - z);
    return { x: 64 + x * near, y: 64 + y * near, near };
  }
  return {
    name: () => 'blue orbs, dancing round each other in the dark',
    draw(c, t) {
      clear(c, '#01020a');
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < MANY; i++) for (let k = TAIL; k >= 0; k--) {
        const { x, y, near } = place(i, t - k * APART), left = 1 - k / (TAIL + 1), big = 34 * near * (k ? 0.28 + 0.4 * left : 1);
        c.globalAlpha = k ? 0.3 * left * left : 1;
        c.drawImage(lamp, x - big / 2, y - big / 2, big, big);
      }
      c.globalAlpha = 1;
    },
  };
}
