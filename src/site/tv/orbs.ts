import { clear } from './plate';
import type { Channel } from './television';

/** How many places back each light's tail reaches, and how far apart they are, in seconds. */
const TAIL = 8, APART = 0.018;

/**
 * Blue lights going round each other in the dark. Each keeps its own steady pace, a little quicker than the
 * one behind, and nothing else steers them: so they spread into a ring, fall into groups, meet, and part again.
 */
export function orbs(): Channel {
  const { sin, cos } = Math, MANY = 8, S = 48;
  const lamp = document.createElement('canvas');
  lamp.width = lamp.height = S;
  const g = lamp.getContext('2d')!, light = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [at, colour] of [[0, 'rgba(240,250,255,1)'], [0.09, 'rgba(170,220,255,0.95)'], [0.2, 'rgba(50,140,255,0.62)'], [0.45, 'rgba(12,70,230,0.22)'], [1, 'rgba(0,30,160,0)']] as const) light.addColorStop(at, colour);
  g.fillStyle = light; g.fillRect(0, 0, S, S);
  /** Where light `i` is at a moment. It depends on nothing else, so a tail is only the same question a little earlier. */
  function place(i: number, t: number) {
    const a = t * (3.1 + i * 0.13) + i * 0.62, wide = 44;
    let x = cos(a) * wide, y = 0, z = sin(a) * wide;
    // The ring they share tumbles as they go, over two axes that never fall into step.
    const over = t * 1.13 + 0.7, round = t * 0.61;
    [y, z] = [y * cos(over) - z * sin(over), y * sin(over) + z * cos(over)];
    [x, y] = [x * cos(round) - y * sin(round), x * sin(round) + y * cos(round)];
    const near = 130 / (130 - z);
    return { x: 64 + x * near, y: 64 + y * near, near };
  }
  return {
    name: () => 'blue orbs, dancing round each other in the dark',
    smooth: true,
    draw(c, t) {
      clear(c, '#01020a');
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < MANY; i++) for (let k = TAIL; k >= 0; k--) {
        const { x, y, near } = place(i, t - k * APART), left = 1 - k / (TAIL + 1), big = 34 * near * (k ? 0.3 + 0.45 * left : 1);
        c.globalAlpha = k ? 0.3 * left * left : 1;
        c.drawImage(lamp, x - big / 2, y - big / 2, big, big);
      }
      c.globalAlpha = 1;
    },
  };
}
