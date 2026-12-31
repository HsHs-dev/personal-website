/**
 * What comes out of the rose of a watering can: drops with a speed of their own that fall as things fall, and splash on
 * the earth or on a leaf. Measured in the scene's own pixels (watering.css), y going down.
 */
const GRAVITY = 1500, PER_SECOND = 95;
/** Where the rose is when the can is up; the pot's earth; and the plant above it. */
const FROM = { x: 150, y: 62, tall: 22 }, EARTH = { x: 196, y: 243, wide: 38, deep: 5 };

type Drop = { x: number; y: number; vx: number; vy: number; ends: number; small: boolean };
export type Rose = ReturnType<typeof rose>;

export function rose(canvas: HTMLCanvasElement) {
  const wide = 380, tall = 340, room = 40;
  let drops: Drop[] = [], owed = 0, landing = false, pen: CanvasRenderingContext2D | null = null, clean = true;
  const paper = () => {
    if (pen) return pen;
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = wide * sharp; canvas.height = tall * sharp;
    pen = canvas.getContext('2d')!;
    pen.setTransform(sharp, 0, 0, sharp, room * sharp, 0);
    return pen;
  };
  /** Where a drop that falls at x ends: on the earth, or now and then on a leaf, if the plant has any there by now. */
  const end = (x: number, grown: number) => {
    const earth = EARTH.y + (Math.random() - 0.5) * 2 * EARTH.deep, high = 8 + grown * 13;
    const reach = Math.min(36, 8 + grown * 5);
    return grown > 1 && Math.abs(x - EARTH.x) < reach && Math.random() < 0.25 + grown * 0.06 ? earth - high * (0.25 + 0.75 * Math.random() * (1 - Math.abs(x - EARTH.x) / reach * 0.6)) : earth;
  };
  return {
    busy: () => drops.length > 0,
    /** Time goes on by `dt`; water `flows` or not; the plant has had `grown` cans. Says whether any of it is landing still. */
    move(dt: number, flows: boolean, grown: number) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { drops = []; return flows; }
      for (owed += flows ? dt * PER_SECOND : 0; owed >= 1; owed--) {
        // Aimed at the pot: how long the fall takes says how fast it must leave.
        const y = FROM.y + (Math.random() - 0.5) * FROM.tall, up = -20 - Math.random() * 60, to = EARTH.x + (Math.random() + Math.random() - 1) * EARTH.wide;
        const falls = (-up + Math.sqrt(up * up + 2 * GRAVITY * (EARTH.y - y))) / GRAVITY, x = FROM.x + Math.random() * 3;
        drops.push({ x, y, vx: (to - x) / falls, vy: up, ends: end(to, grown), small: false });
      }
      let first = false;
      const splashes: Drop[] = [];
      drops = drops.filter((drop) => {
        drop.vy += GRAVITY * dt; drop.x += drop.vx * dt; drop.y += drop.vy * dt;
        if (drop.y < drop.ends || drop.vy < 0) return true;
        if (!drop.small) {
          first = true;
          for (let i = Math.random() < 0.55 ? 2 : 1; i--;) splashes.push({ x: drop.x, y: drop.ends - 1, vx: (Math.random() - 0.5) * 120, vy: -45 - Math.random() * 85, ends: drop.ends + 3, small: true });
        }
        return false;
      });
      drops.push(...splashes);
      if (!drops.length && clean) return false;
      const ink = paper(), night = document.documentElement.dataset.theme === 'dark';
      ink.clearRect(-room, 0, wide, tall);
      ink.lineCap = 'round';
      for (const thick of [true, false]) {
        // Twice over: a dark line, and the water inside it, as everything here is drawn.
        ink.strokeStyle = thick ? (night ? '#a9d3e6' : '#35606f') : (night ? '#5b9cc0' : '#8fc1d4');
        for (const { x, y, vx, vy, small } of drops) {
          const long = small ? 0.006 : 0.016;
          ink.lineWidth = (small ? 1.1 : 2.1) + (thick ? 1.3 : 0);
          ink.beginPath(); ink.moveTo(x, y); ink.lineTo(x - vx * long, y - vy * long); ink.stroke();
        }
      }
      clean = !drops.length;
      if (first) landing = true;
      if (!drops.some(({ small }) => !small)) landing = false;
      return landing;
    },
  };
}
