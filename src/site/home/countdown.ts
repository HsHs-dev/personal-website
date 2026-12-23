import { width, write } from '../tv/letters';
import { clear } from '../tv/plate';
import { SIZE, type Channel } from '../tv/television';

/** What is on the hall's screen once the red button has been pressed. */
export function countdown(left: number): Channel {
  let since = 0;
  return {
    name: () => `a countdown, at ${left}`,
    draw(c, _, dt) {
      since = Math.min(1, since + dt);
      clear(c, '#120304');
      c.fillStyle = '#ff5a48'; write(c, 'NUKING IN', 64, 12, 1, true);
      // The second runs out round the figure.
      c.lineWidth = 5; c.strokeStyle = '#4a0f0c'; c.beginPath(); c.arc(64, 63, 34, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#ff3b2a'; c.beginPath(); c.arc(64, 63, 34, -Math.PI / 2, -Math.PI / 2 + (1 - since) * Math.PI * 2); c.stroke();
      c.fillStyle = '#fff0e4'; write(c, String(left), 64 - width('0', 5) / 2, 46, 5);
      c.fillStyle = '#ffd94a'; write(c, 'PRESS AGAIN', 64, 104, 1, true); write(c, 'TO STOP', SIZE / 2, 114, 1, true);
    },
  };
}
