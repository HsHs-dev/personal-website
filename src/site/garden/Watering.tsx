import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CANS, WATER_WORDS } from '../../content/water';
import { preloadWatering, rainOff, rainOn, wateringSound } from '../sound';
import { Meter, type MeterHandle } from './Meter';
import { Painting } from './Painting';
import { rose, type Rose } from './rose';
import './watering.css';

const kept = 'hds-watered', calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const had = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(kept) ?? '{}') as Record<string, number>; } catch { return {}; } };
/** How long a can takes to pour out, how long it takes to be lifted first, and how long it waits for more before it is put down. All in seconds. */
const CAN = 0.62, LIFT = 0.22, WAIT = 0.6;

/** The server's answer: how many cans the note has had. Nothing, if it can't say (or in development, where there is none). */
async function ask(note: string, cans?: number) {
  try {
    const res = await fetch('/api/guestbook/water/' + note, cans ? { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cans }) } : undefined);
    const { count } = await res.json() as { count?: unknown };
    return res.ok && typeof count === 'number' ? count : null;
  } catch { return null; }
}

/**
 * What goes on at the can, apart from the drawing of it: one loop that lifts it, pours for as long as it is held (a can at
 * the least), and puts it down. The rain is heard from the first drop that lands to the last; the meter turns with the water.
 */
function pouring(tell: { grown: (cans: number) => void; lifted: (up: boolean) => void; refused: () => void; done: (cans: number) => void }, water: Rose, meter: () => MeterHandle | null) {
  let mine = 0, want = 0, flow = 0, held = false, up = false, since = 0, idle = 0, poured = 0, frame = 0, last = 0;
  let falls = false, count: number | null = null, shown = 0, ticked = 0;
  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (held && !want && flow === 0 && mine < CANS) want = 1;
    if (want && !up) { up = true; since = 0; tell.lifted(true); wateringSound('lift'); }
    if (up) since += dt;
    const flows = up && want > 0 && since > (calm() ? 0 : LIFT);
    if (flows) {
      idle = 0;
      flow += dt / CAN;
      if (flow >= 1) {
        flow = 0; want--; mine++; poured++;
        if (count !== null) count++;
        tell.grown(mine);
        if (falls) rainOn(mine / CANS);
      }
    } else if (up && !want) {
      idle += dt;
      if (idle > WAIT) {
        up = false; idle = 0;
        tell.lifted(false); tell.done(poured); poured = 0;
        window.setTimeout(() => wateringSound('down'), calm() ? 0 : 290);
      }
    }
    // The water, and what is heard of it.
    const lands = water.move(dt, flows, mine + flow);
    if (lands !== falls) {
      falls = lands;
      if (lands) rainOn(mine / CANS); else { rainOff(); window.setTimeout(() => wateringSound(Math.random() < 0.5 ? 'last1' : 'last2'), 130); }
    }
    // The meter: with the water, a little behind it; and quicker, if others have watered in the meantime.
    if (count !== null) {
      const real = count + flow, far = real - shown;
      shown = Math.abs(far) < 0.002 ? real : shown + far * Math.min(1, dt * 9);
      meter()?.show(shown);
      if (up && Math.floor(shown + 0.1) > ticked) wateringSound(ticked % 2 ? 'tick1' : 'tick2');
      ticked = Math.floor(shown + 0.1);
    }
    frame = up || want || held || lands || water.busy() || (count !== null && shown !== count + flow) ? requestAnimationFrame(step) : 0;
  };
  const go = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  return {
    /** Before anything: how many this visitor has poured already. */
    begin(cans: number) { mine = cans; water.move(0, false, mine); },
    /** What the server says. The meter never goes back. */
    counted(cans: number) { const first = count === null; count = Math.max(count ?? 0, cans); if (first) { shown = count; ticked = Math.floor(shown + 0.1); } go(); },
    press() { if (mine + want >= CANS) { tell.refused(); return; } held = true; if (want < 2) want++; go(); },
    once() { this.press(); held = false; },
    release() { held = false; },
    end() { cancelAnimationFrame(frame); frame = 0; if (falls) rainOff(); if (poured) tell.done(poured); poured = 0; },
  };
}

/**
 * The end of a note: a plant, a can to water it with, and a meter for all the water it has had, from everybody. A press is
 * one can, and holding it pours on; ten bring it into flower, and somebody comes to see it. (`live` is off at the desk: it
 * only plays there.)
 */
export function Watering({ note, words = WATER_WORDS, live = true }: { note: string; words?: { water: string; watered: string }; live?: boolean }) {
  const [mine, setMine] = useState(0), [count, setCount] = useState<number | null>(null), [near, setNear] = useState(false), [up, setUp] = useState(false), [came, setCame] = useState(false);
  const button = useRef<HTMLButtonElement>(null), canvas = useRef<HTMLCanvasElement>(null), plant = useRef<HTMLSpanElement>(null), can = useRef<HTMLSpanElement>(null), meter = useRef<MeterHandle>(null);
  const works = useRef<ReturnType<typeof pouring>>(null), finger = useRef(0);

  useEffect(() => {
    const it = works.current = pouring({
      lifted: setUp,
      refused: () => { if (!calm()) can.current!.animate([{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 380 }); },
      grown: (cans) => {
        setMine(cans); setCount((now) => (now === null ? now : now + 1));
        try { localStorage.setItem(kept, JSON.stringify({ ...had(), [note]: cans })); } catch { /* it is remembered while the page is open */ }
        if (!calm()) plant.current?.animate([{ transform: 'scale(1.05, .93)' }, { transform: 'scale(.98, 1.05)', offset: 0.45 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3, .7, .3, 1)' });
        if (cans === CANS) { setCame(true); window.setTimeout(() => wateringSound('wings'), 700); }
      },
      // (Others at the same address share ten cans with this visitor: then the server counts fewer, and the page says so next time.)
      done: (cans) => { if (live && cans) void ask(note, cans).then((now) => { if (now !== null) { it.counted(now); setCount((was) => Math.max(was ?? 0, now)); } }); },
    }, rose(canvas.current!), () => meter.current);
    // The pictures, the sounds and the count are asked for when the end of the note comes near.
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const before = Math.min(CANS, Math.max(0, Math.floor(Number(had()[note]) || 0)));
      it.begin(before); setMine(before); setNear(true); preloadWatering();
      if (live) void ask(note).then((now) => { if (now !== null) { it.counted(now); setCount((was) => Math.max(was ?? 0, now)); } });
    }, { rootMargin: '400px' });
    seen.observe(button.current!);
    const away = () => it.end();
    window.addEventListener('pagehide', away);
    return () => { seen.disconnect(); window.removeEventListener('pagehide', away); clearTimeout(finger.current); it.end(); };
  }, [live, note]);

  const full = mine >= CANS, stop = () => { clearTimeout(finger.current); finger.current = 0; works.current?.release(); };
  return (
    <div className="watering" data-pouring={up || undefined} data-full={full || undefined} data-near={near || undefined} data-counted={count !== null || undefined}>
      <button ref={button} type="button" aria-describedby="watering-says"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          stop();
          // With a finger, only once it is clear that it isn't scrolling.
          if (event.pointerType === 'mouse') works.current?.press(); else finger.current = window.setTimeout(() => { finger.current = 0; works.current?.press(); }, 130);
        }}
        onPointerUp={() => { const tapped = finger.current; stop(); if (tapped) works.current?.once(); }}
        onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => { if (event.detail === 0) works.current?.once(); /* a key, or a screen reader */ }}>
        <span className="watering-scene" aria-hidden="true">
          <span ref={plant} className="watering-plant" style={{ '--step': mine } as CSSProperties} />
          <span className="watering-wet" />
          <span ref={can} className="watering-can"><span /></span>
          <canvas ref={canvas} />
          {full && <span className={'watering-guest' + (came ? ' is-coming' : '')}><Painting of="butterfly" /></span>}
        </span>
        <span className="watering-words" dir="auto">{full ? words.watered : words.water}</span>
      </button>
      <Meter ref={meter} />
      <p id="watering-says" className="visually-hidden">{count !== null && `Watered ${count.toLocaleString('en')} ${count === 1 ? 'time' : 'times'}`}</p>
      <span className="visually-hidden" role="status">{full && came ? words.watered : ''}</span>
    </div>
  );
}
