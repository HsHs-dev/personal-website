import { dotsOf } from './letters';
import { clear } from './plate';
import { SIZE, type Channel } from './television';

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit' });

/**
 * The time where I live, told by fireflies from behind the Garden door. They settle where the figures are;
 * when a minute passes the ones that are needed elsewhere fly over, and now and then all of them go for a dance.
 */
export function fireflies(): Channel {
  const DANCE = 14, LONG = 4.6;
  const flies = Array.from({ length: 118 }, (_, i) => ({ x: Math.random() * SIZE, y: Math.random() * SIZE, vx: 0, vy: 0, seat: -1, beat: i * 2.4, pace: 0.8 + Math.random() * 0.5 }));
  let begun = 0, before = -9, said = '', seats: { x: number; y: number }[] = [];
  const glow = document.createElement('canvas');
  glow.width = glow.height = 16;
  const g = glow.getContext('2d')!, light = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  light.addColorStop(0, 'rgba(250,255,190,1)'); light.addColorStop(0.18, 'rgba(214,255,110,0.95)'); light.addColorStop(0.45, 'rgba(110,220,90,0.28)'); light.addColorStop(1, 'rgba(40,160,90,0)');
  g.fillStyle = light; g.fillRect(0, 0, 16, 16);
  /** Everyone who can stay stays; the rest take the nearest place that is free. */
  function settle(now: string) {
    said = now;
    const next = [...now].flatMap((figure, i) => dotsOf(figure).map(({ x, y }) => ({ x: 8 + (i * 6 - (i > 2 ? 2 : i === 2 ? 1 : 0)) * 4.1 + x * 4.1, y: 50 + y * 4.1 })));
    const free = new Set(next.keys());
    for (const fly of flies) {
      const kept = fly.seat >= 0 ? next.findIndex((seat, i) => free.has(i) && Math.hypot(seat.x - seats[fly.seat].x, seat.y - seats[fly.seat].y) < 0.5) : -1;
      fly.seat = kept;
      if (kept >= 0) free.delete(kept);
    }
    seats = next;
    for (const i of free) {
      let best = null, least = Infinity;
      for (const fly of flies) { const far = (fly.x - next[i].x) ** 2 + (fly.y - next[i].y) ** 2; if (fly.seat < 0 && far < least) { best = fly; least = far; } }
      if (best) best.seat = i;
    }
  }
  return {
    name: () => `fireflies telling the time in Riyadh: ${clock.format(new Date())}`,
    draw(c, t, dt) {
      const now = clock.format(new Date());
      if (now !== said) settle(now);
      // The time first, whenever this comes on; the dance is for whoever stays.
      if (t - before > 0.5) begun = t;
      before = t;
      const phase = (t - begun) % DANCE, dancing = phase > DANCE - LONG;
      clear(c, '#03100f');
      c.globalCompositeOperation = 'lighter';
      flies.forEach((fly, i) => {
        let tx, ty, pull = 26;
        if (dancing || fly.seat < 0) {
          // Two rings leaning across each other; whoever has no place in the figures circles them, well clear.
          const a = t * (dancing ? 2.1 : 0.5) * fly.pace + fly.beat, ring = i % 2 ? 1 : -1, lean = dancing ? 0.5 * ring : 0;
          const u = Math.cos(a) * (dancing ? 44 : 57), v = Math.sin(a) * (dancing ? 17 : 38 + 8 * Math.sin(fly.beat));
          tx = 64 + u * Math.cos(lean) - v * Math.sin(lean); ty = 64 + u * Math.sin(lean) + v * Math.cos(lean);
          pull = 20;
        } else { tx = seats[fly.seat].x + Math.sin(t * 2.2 + fly.beat) * 0.5; ty = seats[fly.seat].y + Math.cos(t * 1.9 + fly.beat * 1.3) * 0.5; }
        const step = Math.min(dt, 0.04);
        fly.vx += ((tx - fly.x) * pull - fly.vx * 7) * step; fly.vy += ((ty - fly.y) * pull - fly.vy * 7) * step;
        fly.x += fly.vx * step; fly.y += fly.vy * step;
        const seated = fly.seat >= 0, big = seated ? 9.5 : 6;
        c.globalAlpha = seated ? 0.86 + 0.14 * Math.sin(t * 3 + fly.beat) : 0.35 + 0.35 * Math.sin(t * 2 + fly.beat);
        c.drawImage(glow, fly.x - big / 2, fly.y - big / 2, big, big);
      });
      c.globalAlpha = 1;
    },
  };
}
