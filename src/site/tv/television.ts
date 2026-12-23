/**
 * The hall's television: what is on, and the small picture it paints. Whoever shows it (the 3D hall, or the
 * set on the floor of the phones' hall) asks for the next picture with `tick` and puts it behind the glass
 * (crt.ts). The channels themselves are fetched only once somebody looks.
 */
export const SIZE = 128;
export interface Channel {
  /** What is on, in a few words, for whoever cannot see it. It may change by itself (the time of day). */
  name: () => string;
  /** Quick enough that it needs every picture the screen can show, not half of them. */
  smooth?: boolean;
  /** Paints the picture `t` seconds after the set was turned on, `dt` after the last one. */
  draw: (c: CanvasRenderingContext2D, t: number, dt: number) => void;
}

const PICTURES = 1000 / 30, SNOW = 320;

function createTelevision() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const drop = document.createElement('canvas');
  drop.width = drop.height = 1;
  const one = drop.getContext('2d', { willReadFrequently: true })!;
  let book: 'below' | 'left' = 'below';
  const listeners = new Set<() => void>();
  let channels: Channel[] | null = null, asked = false, instead: Channel | null = null;
  const showing = () => instead ?? channels?.[on];
  let on = 0, tuned = -1, t = 0, last = 0, changed = -SNOW, still = false, name = 'warming up';
  const glow: [number, number, number] = [0, 0, 0];

  function paint(dt: number) {
    const channel = showing();
    if (!channel) return;
    t += dt;
    c.save();
    channel.draw(c, t, dt);
    c.restore();
    const now = channel.name();
    if (now !== name) { name = now; listeners.forEach((tell) => tell()); }
    // The light it throws on the wall: the colour of the whole picture, at much the same strength whatever is
    // on, and seconds behind it. It must never flash: a wall is a lot of light to blink at somebody.
    one.drawImage(canvas, 0, 0, 1, 1);
    const [r, g, b] = one.getImageData(0, 0, 1, 1).data;
    const most = Math.max(r, g, b, 1), level = 0.34 + 0.16 * (most / 255), soon = still ? 1 : 1 - Math.exp(-dt / 1.8);
    [r, g, b].forEach((v, i) => { glow[i] += ((0.35 + 0.65 * (v / most)) * level - glow[i]) * soon; });
  }
  const load = () => {
    if (asked) return;
    asked = true;
    import('./channels').then((module) => { channels = module.channels.map((make) => make(() => book)); changed = last; }, () => { asked = false; });
  };

  return {
    canvas, glow,
    /** Says where the guest book is from here: under the screen in the wall, left of the one on the floor. */
    beside(where: 'below' | 'left') { book = where; },
    get name() { return name; },
    get channel() { return on + 1; },
    /** How much snow is on the screen, 0 to 1: all of it while nothing is on yet. */
    snow: 1,
    /** Brings the next picture when it is time for one; whether there is one. `calm`: one picture, that holds still. */
    tick(now: number, calm: boolean, every = PICTURES) {
      load();
      if (now - last < (showing()?.smooth && every === PICTURES ? every / 2 : every) - 4) return false;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!showing()) { this.snow = calm ? 0 : 1; return !calm; }
      if (calm) {
        // One picture each time the channel changes, a few seconds into it; and another when an hour may have passed.
        const due = tuned !== on || !still || Math.floor(now / 60_000) !== Math.floor((now - dt * 1000) / 60_000);
        still = true; this.snow = 0;
        if (!due) return false;
        const first = tuned !== on;
        tuned = on;
        for (let i = first ? 120 : 1; i > 0; i--) paint(1 / 30);
        return true;
      }
      still = false; tuned = on;
      paint(dt);
      this.snow = Math.max(0, 1 - (now - changed) / SNOW) ** 0.6;
      return true;
    },
    /** Something more urgent is on, whatever the channel; null gives the channel back. */
    interrupt(channel: Channel | null) {
      if ((instead === null) !== (channel === null)) changed = last;
      instead = channel;
      tuned = -1;
    },
    next() {
      if (!channels || instead) return;
      on = (on + 1) % channels.length;
      changed = last;
      name = channels[on].name();
      listeners.forEach((tell) => tell());
    },
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
  };
}
export type Television = ReturnType<typeof createTelevision>;

let television: Television | null = null;
/** There is one set in the house, wherever it stands. */
export const theTelevision = () => (television ??= createTelevision());
