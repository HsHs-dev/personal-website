import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import '../../fonts/caveat.css';
import '../../fonts/aref-ruqaa-400.css';
import '../../fonts/lilita-one-400.css';
import './about.css';
import about from '../../../content/about.md';
import type { About, Keepsake, Stop } from '../../content/aboutModel';
import { garden } from '../../content/house';
import { Markdown } from '../Markdown';
import { bottomOf, shapeStrokes, topOf, toPath, trail } from './ink';
import type { P, Way } from './ink';
import { pen, preloadPen } from '../sound';

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);

type Entry = Stop;
/** Highlighter colours from the About door's sunrise fanlight. */
const SUNRISE = ['#ffcf6e', '#ff9f7a', '#f6a6c1', '#a9c8ff', '#9fe0b4'];
const PHONE = 760;

/** A hand that moves faster than this when it lets go (px/ms), and soon after it took hold, walks on instead. */
const FLICK = 0.45;

type Frame = { w: number; h: number };
type Layout = {
  frame: Frame;
  /** What was laid out: the next edition of the room may already be on its way. */
  entries: Entry[];
  w: number;
  h: number;
  points: P[];
  cards: { left: number; top: number }[];
  trails: string[];
  shapes: string[][];
  /** Where the sheet lies when each step comes to rest; step 0 is the title. */
  cameras: P[];
};

/** Card width follows the frame, so heights can be measured before anything is placed. */
function cardWidth(frame: Frame) {
  return frame.w < PHONE ? frame.w - 100 : Math.min(380, Math.min(frame.w - 120, 1060) * 0.36);
}

/** Where the walk goes next across the sheet, from its left (0) to its right (1): far, near, back over the middle. */
const WANDER = [0.5, 0.92, 0.34, 0.04, 0.66, 1, 0.42, 0.14, 0.8, 0.26];

/**
 * The sheet: larger than the screen, the path wandering over it from side to side, each story beside its
 * checkpoint and clear of the ink. `calm` is the page for reduced motion, which is scrolled and not walked: no
 * wider than the screen, the path straight down the middle of it (on a phone, down the margin).
 */
function plan(entries: Entry[], frame: Frame, titleBottom: number, heights: number[], calm: boolean): Layout {
  const phone = frame.w < PHONE, end = entries.length - 1;
  const width = cardWidth(frame), beside = phone ? 46 : 78, above = phone ? 30 : 34;
  const w = calm ? frame.w : phone ? Math.round(frame.w * 2.1) : Math.max(2200, frame.w + 760);
  const column = phone ? frame.w : Math.min(frame.w - 120, 1060), span = phone ? w - 88 : Math.min(1560, w - 640);
  const across = (i: number) => {
    if (calm && phone) return i === 0 || i === end ? 44 : 42.5 + (i % 2 ? -3.5 : 3.5);
    if (calm) return frame.w / 2 + (i === 0 ? 0 : (i % 2 ? -1 : 1) * (i === end ? 0.08 : 0.11)) * column;
    return i === 0 ? (phone ? 44 : frame.w / 2) : w / 2 + (WANDER[i % WANDER.length] - 0.5) * span;
  };
  const points: P[] = [], cards: Layout['cards'] = [], lines: P[][] = [];
  const boxes = () => cards.map(({ left, top }, k) => ({ left: left - 14, top: top - 14, right: left + width + 14, bottom: top + heights[k] + 14 }));
  entries.forEach((entry, i) => {
    const x = across(i), next = i < end ? across(i + 1) : x;
    // The story stands on the side the path does not leave by, where there is room for it.
    const rightFits = x + beside + width + (phone ? 8 : 100) <= w, leftFits = x - beside - width >= (phone ? 80 : 72);
    const right = calm ? phone || x >= frame.w / 2 - 1 : rightFits && (!leftFits || next < x);
    const place = (y: number) => ({ left: right ? x + beside : x - beside - width, top: y - above });
    if (!i) { const y = titleBottom + (phone ? 110 : 120); points.push({ x, y }); cards.push(place(y)); return; }
    const from = { x: points[i - 1].x, y: points[i - 1].y + bottomOf(entries[i - 1].shape) + 5 }, last = cards[i - 1];
    // Beside a story it would otherwise cross, the path first drops straight down.
    const over = !calm && (last.left > from.x) === (x > from.x) && Math.abs(x - from.x) > beside, drop = over ? last.top + heights[i - 1] + 18 : from.y;
    const far = Math.abs(x - from.x), side = x > from.x ? -1 : 1;
    // Now a swing, now waves, now once round itself: never the same twice in a row.
    const way: Way = calm || far < (phone ? 200 : 380) ? { kind: 'swing', size: 0 } : i % 3 === 2 ? { kind: 'loop', size: (phone ? 27 : 50) * side } : i % 3 === 0 ? { kind: 'wave', size: phone ? 13 : 24 } : { kind: 'swing', size: 0 };
    const lean = over ? (last.left > from.x ? -1 : 1) * (phone ? 14 : 30) : 0;
    const others = boxes();
    // As near as it can be with neither ink nor writing over other writing.
    let y = calm ? Math.max(from.y + (phone ? 130 : 190), phone ? last.top + heights[i - 1] + 96 + above : i > 1 ? cards[i - 2].top + heights[i - 2] + 84 : 0) : Math.max(drop + (phone ? 130 : 170), from.y + (phone ? 150 : 210) + far * 0.12);
    for (let tries = 0; ; tries++, y += 24) {
      const line = trail(from, { x, y: y + topOf(entry.shape) - 6 }, (i - 1) * 2.1 + 1, drop, lean, way), card = place(y);
      const clear = calm || tries > 120 || (others.every((box) => card.left > box.right || card.left + width < box.left || card.top - 24 > box.bottom || card.top + heights[i] < box.top)
        && others.every((box) => line.every((p) => p.x < box.left || p.x > box.right || p.y < box.top || p.y > box.bottom))
        && line.every((p) => p.x < card.left - 8 || p.x > card.left + width + 8 || p.y < card.top - 8)
        && others.every((box) => x + 44 < box.left || x - 44 > box.right || y - 60 > box.bottom || y + 30 < box.top));
      if (!clear) continue;
      points.push({ x, y }); cards.push(card); lines.push(line);
      return;
    }
  });
  const h = Math.max(...cards.map(({ top }, i) => top + heights[i])) + frame.h * (calm ? 0.55 : 0.4);
  const shapes = entries.map((entry, i) => shapeStrokes(entry.shape, points[i], i * 3.3));
  const clampX = gsap.utils.clamp(-(w - frame.w), 0), clampY = gsap.utils.clamp(-(h - frame.h), 0);
  const cameras = [{ x: 0, y: 0 }, ...points.map((p, i) => {
    const top = Math.min(p.y + topOf(entries[i].shape) - 80, cards[i].top - 12);
    const bottom = Math.max(p.y + 40, cards[i].top + heights[i] + 12);
    const left = Math.min(p.x - 40, cards[i].left), right = Math.max(p.x + 40, cards[i].left + width);
    // Centre the stop; if it is taller than the screen, show its top.
    return { x: clampX((frame.w - left - right) / 2), y: clampY(bottom - top > frame.h - 40 ? 24 - top : frame.h / 2 - (top + bottom) / 2 + 10) };
  })];
  return { entries, frame, w, h, points, cards, trails: lines.map(toPath), shapes, cameras };
}

function KeepsakeArt({ keepsake, index }: { keepsake: Keepsake; index: number }) {
  const tilt = [-8, 6, -4, 9, -6][index % 5];
  if ('note' in keepsake)
    return (
      <span className="journey-keepsake journey-note" role="img" aria-label={keepsake.label} style={{ '--tilt': `${tilt}deg` } as CSSProperties}>
        <span>{keepsake.note}</span>
        {keepsake.crossed && <svg viewBox="0 0 100 30" aria-hidden="true"><path d="M4 18 C 26 10, 52 22, 96 12" /></svg>}
      </span>
    );
  return <img className="journey-keepsake" src={keepsake.art} alt={keepsake.label} draggable={false} width="72" height="72" style={{ '--tilt': `${tilt}deg` } as CSSProperties} />;
}

/**
 * The About room: a page of a notebook with the path of a life drawn down it in blue ink.
 * One wheel flick, swipe or arrow key walks the pixel mascot on to the next checkpoint, and
 * its story is written in. With reduced motion it is simply the finished page, to read and scroll.
 *
 * `room` is another edition of it, and `walkTo` a step to go to: the back office tries out what it writes.
 */
export function AboutJourney({ room: edition = about, walkTo }: { room?: About; walkTo?: { step: number } }) {
  const entries = edition.stops;
  const room = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [still, setStill] = useState(false);
  const [step, setStep] = useState(0);
  const current = useRef(0);
  const [roaming, setRoaming] = useState(false);
  const control = useRef<{
    step(dir: 1 | -1): void; jump(i: number): void;
    /** The sheet taken in hand, moved with it, and let go with the speed it had (px/ms). */
    hold(): void; pull(dx: number, dy: number, at: P): void; release(vx: number, vy: number): void;
    /** Where the hand is while one looks around: by night the light is in it. */
    light(at: P): void;
    /** A tap on the sheet: the checkpoint there, or the one whose story will stand there, is walked to. */
    tap(at: P): void;
    /** Back to where the walk is. */
    home(): void;
  } | null>(null);

  useLayoutEffect(() => {
    const el = viewport.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const measure = () => setFrame((old) => (old && old.w === el.clientWidth && old.h === el.clientHeight ? old : { w: el.clientWidth, h: el.clientHeight }));
    const prefer = () => setStill(motion.matches);
    prefer();
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    motion.addEventListener('change', prefer);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', prefer);
    };
  }, []);

  // Once the cards have their width, measure them and lay out the page. Fonts change the
  // heights, so lay out again when they arrive.
  useLayoutEffect(() => {
    if (!frame) return;
    let gone = false;
    const lay = () => {
      if (gone || !map.current || !title.current) return;
      const heights = [...map.current.querySelectorAll<HTMLElement>('.journey-stop')].map((card) => card.offsetHeight);
      setLayout(plan(entries, frame, title.current.offsetTop + title.current.offsetHeight, heights, still));
    };
    lay();
    document.fonts?.ready.then(lay);
    return () => {
      gone = true;
    };
  }, [frame, entries, still]);

  // The walk itself: one paused timeline, a label at every rest.
  useLayoutEffect(() => {
    if (!layout || !room.current) return;
    const { entries } = layout;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(room);
      const cards = q('.journey-stop');
      const trails = q('.journey-trail');
      const shapeOf = (i: number) => q(`.journey-shape[data-index="${i}"] path`);
      const keepsakesOf = (i: number) => cards[i].querySelectorAll('.journey-keepsake');
      const head = walker.current!;
      const stand = (i: number) => ({ x: layout.points[i].x, y: layout.points[i].y + topOf(entries[i].shape) + 2 });
      const last = entries.length - 1;
      // It grows up on the way.
      const scale = (i: number) => 0.62 + 0.45 * (i / last);

      gsap.set(head, { xPercent: -50, yPercent: -100, transformOrigin: '50% 100%' });
      if (still) {
        gsap.set(map.current, { x: 0, y: 0 });
        gsap.set(head, { ...stand(last), scale: scale(last) });
        return;
      }

      gsap.set(map.current, layout.cameras[0]);
      gsap.set([...trails.filter((t) => !t.classList.contains('journey-trail--ahead')), ...q('.journey-trail-mask')], { drawSVG: '0%' });
      for (let i = 1; i <= last; i++) gsap.set(shapeOf(i), { drawSVG: '0%' });
      gsap.set(cards, { autoAlpha: 0 });
      gsap.set(q('.journey-keepsake'), { scale: 0, rotation: (i) => (i % 2 ? 24 : -24) });
      gsap.set(q('.journey-year-ink'), { clipPath: 'inset(0 100% 0 0)' });
      gsap.set(q('.journey-swash'), { scaleX: 0 });
      gsap.set(q('.journey-story'), { autoAlpha: 0, y: 12 });
      gsap.set(head, { ...stand(0), scale: scale(0) });

      const reveal = (tl: gsap.core.Timeline, i: number, at: gsap.Position) => {
        const card = cards[i];
        tl.set(card, { autoAlpha: 1 }, at)
          .to(card.querySelector('.journey-year-ink'), { clipPath: 'inset(0 0% 0 0)', duration: 0.38, ease: 'power1.inOut' }, '<')
          .to(card.querySelector('.journey-swash'), { scaleX: 1, duration: 0.35, ease: 'power2.out' }, '<0.2')
          .to(card.querySelector('.journey-story'), { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, '<0.05')
          .to(keepsakesOf(i), { scale: 1, rotation: 0, duration: 0.38, ease: 'back.out(2.2)', stagger: 0.06 }, '<0.05');
      };

      // At night the page is dark but for the lantern the mascot carries: its light takes in the
      // mascot and the story being written, and follows them down the page.
      const lantern = () => {
        const box = room.current?.getBoundingClientRect();
        if (!box || !tl) return;
        // Looking around, the light is in the hand that moves the sheet.
        if (hand) { room.current!.style.setProperty('--lx', `${hand.x - box.left}px`); room.current!.style.setProperty('--ly', `${hand.y - box.top}px`); return; }
        // Where the light rests at step k: the mascot, and the story written at that step.
        const restAt = (k: number) => (k > 0 ? cards[Math.min(k, cards.length) - 1].getBoundingClientRect() : head.getBoundingClientRect());
        // Between two rests it slides from one story to the next with the walk, never jumping.
        const time = tl.time();
        let k = 0;
        while (k < rests.length - 1 && rests[k + 1] <= time) k++;
        const span = k < rests.length - 1 ? rests[k + 1] - rests[k] : 1;
        const f = k < rests.length - 1 ? gsap.parseEase('power1.inOut')(Math.min(1, Math.max(0, (time - rests[k]) / span))) : 0;
        const a = restAt(k), b = k < rests.length - 1 ? restAt(k + 1) : a;
        const mix = (p: number, q: number) => p + (q - p) * f;
        const story = { left: mix(a.left, b.left), right: mix(a.right, b.right), top: mix(a.top, b.top), bottom: mix(a.bottom, b.bottom) };
        const me = head.getBoundingClientRect();
        const left = Math.min(me.left, story.left), right = Math.max(me.right, story.right);
        const top = Math.min(me.top, story.top), bottom = Math.max(me.bottom, story.bottom);
        const style = room.current!.style;
        style.setProperty('--lx', `${(left + right) / 2 - box.left}px`);
        style.setProperty('--ly', `${(top + bottom) / 2 - box.top}px`);
        style.setProperty('--lrx', `${Math.max(260, (right - left) / 2 + 170)}px`);
        style.setProperty('--lry', `${Math.max(220, (bottom - top) / 2 + 150)}px`);
      };
      let tl: gsap.core.Timeline | null = null;
      let hand: P | null = null;
      let rests: number[] = [];

      tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      // Where the pen touches the paper: the path, each checkpoint, the first year. Played as the walk
      // crosses them (forward), and the path is rubbed out again when it goes back.
      const marks: { t: number; kind: 'line' | 'stroke'; length: number }[] = [];
      tl.addLabel('s0');
      tl.to(q('.journey-hint'), { autoAlpha: 0, duration: 0.3 }, 0)
        .to(map.current, { ...layout.cameras[1], duration: 0.8, ease: 'power2.inOut' }, 0);
      reveal(tl, 0, 0.45);
      marks.push({ t: 0.45, kind: 'stroke', length: 0.38 });
      tl.addLabel('s1', '+=0.05');

      for (let i = 1; i <= last; i++) {
        const path = trails[i - 1] as unknown as SVGPathElement;
        const length = path.getTotalLength();
        const walk = gsap.utils.clamp(0.75, 1.9, length / 640);
        const from = stand(i - 1);
        const start = layout.points[i - 1];
        const off = { x: start.x, y: start.y + bottomOf(entries[i - 1].shape) + 5 };
        // From the rest before it, not from where its last movement ended (a moment earlier): or every story
        // would rest a little faded, already on its way to the next.
        const begin = tl.labels['s' + i];
        tl.to(cards[i - 1], { opacity: 0.5, duration: 0.4 }, begin)
          // A little hop off the checkpoint onto the path…
          .to(head, { motionPath: { path: [from, { x: from.x + (start.x < layout.w / 2 ? 30 : -30), y: from.y - 18 }, off], curviness: 1.4 }, duration: 0.26, ease: 'power1.inOut' }, begin)
          // …then along it, the line drawing itself just ahead, the page scrolling to follow.
          .to(head, { motionPath: { path: path.getAttribute('d')! }, duration: walk, ease: 'power1.inOut' })
          .to(head, { scale: scale(i), duration: walk, ease: 'power1.inOut' }, '<')
          .to(head.firstElementChild, { y: -7, duration: walk / Math.max(2, Math.round(walk * 6)), ease: 'sine.inOut', yoyo: true, repeat: Math.max(2, Math.round(walk * 6)) * 2 - 1 }, '<')
          .to(path.classList.contains('journey-trail--ahead') ? q(`.journey-trail-mask[data-index="${i - 1}"]`) : path, { drawSVG: '100%', duration: walk * 0.92, ease: 'power1.inOut' }, '<')
          .to(map.current, { ...layout.cameras[i + 1], duration: walk + 0.3, ease: 'power2.inOut' }, begin + 0.05)
          .to(shapeOf(i), { drawSVG: '100%', duration: 0.22, stagger: 0.1, ease: 'power1.inOut' }, '>-0.3');
        marks.push({ t: begin + 0.26, kind: 'line', length: walk }, { t: (tl.recent() as gsap.core.Tween).startTime(), kind: 'stroke', length: 0.4 });
        tl
          .to(head, { ...stand(i), duration: 0.18, ease: 'power2.out' }, '<');
        reveal(tl, i, '<0.05');
        tl.addLabel('s' + (i + 1), '+=0.05');
      }

      // Stepping, as on momen.codes: each input plays one step at its own speed. Going back plays
      // it in reverse, faster; asking again in the same direction mid-step hurries it along.
      rests = Array.from({ length: entries.length + 1 }, (_, i) => tl!.labels['s' + i]);
      let tween: gsap.core.Tween | null = null;
      let tweenDir = 0;
      // Moving the sheet by hand is on top of the walk's own camera, so the walk never has to know of it.
      const off = { x: 0, y: 0 }, least = { x: layout.frame.w - layout.w, y: layout.frame.h - layout.h };
      const camera = (axis: 'x' | 'y') => Number(gsap.getProperty(map.current, axis));
      const inside = (axis: 'x' | 'y', value: number) => gsap.utils.clamp(least[axis] - camera(axis), -camera(axis), value);
      // Past the edge of the paper it follows less and less.
      const stretch = (axis: 'x' | 'y') => { const edge = inside(axis, off[axis]), past = off[axis] - edge; return edge + Math.sign(past) * (1 - 1 / (Math.abs(past) / 260 + 1)) * 120; };
      const lay = () => { gsap.set(sheet.current, { x: stretch('x'), y: stretch('y') }); lantern(); };
      const back = (gently: boolean) => {
        gsap.killTweensOf(off);
        hand = null;
        setRoaming(false);
        if (gently && (off.x || off.y)) gsap.to(off, { x: 0, y: 0, duration: 0.7, ease: 'power2.inOut', onUpdate: lay }); else { off.x = off.y = 0; lay(); }
      };
      const go = (i: number, from?: number) => {
        i = gsap.utils.clamp(0, rests.length - 1, i);
        tween?.kill();
        tween = null;
        delete room.current?.dataset.moving;
        if (from !== undefined) tl.seek(from, false);
        const dir = Math.sign(rests[i] - tl.time());
        back(from === undefined);
        current.current = i;
        setStep(i);
        if (!dir) return;
        tweenDir = dir;
        const section = room.current!;
        section.dataset.moving = '';
        preloadPen();
        let before = tl.time();
        tween = tl.tweenTo(rests[i], {
          duration: Math.abs(rests[i] - tl.time()) / (dir > 0 ? 1 : 2.2),
          ease: 'none',
          // The pen follows the playhead: hurried steps draw faster, and going back rubs the line out.
          onUpdate: () => {
            lantern();
            const now = tl.time();
            const speed = (dir > 0 ? 1 : 2.2) * (tween?.timeScale() ?? 1);
            for (const mark of marks) {
              if (dir > 0 && before < mark.t && now >= mark.t) pen(mark.kind, mark.length / speed);
              const end = mark.t + mark.length;
              if (dir < 0 && mark.kind === 'line' && before > end && now <= end) pen('erase', mark.length / speed);
            }
            before = now;
          },
          onComplete: () => {
            tween = null;
            delete section.dataset.moving;
          },
        });
      };
      control.current = {
        step(dir) {
          if (tween && dir === tweenDir) return void tween.timeScale(2.5);
          const now = tl.time();
          const next = dir > 0 ? rests.findIndex((r) => r > now + 0.001) : rests.findLastIndex((r) => r < now - 0.001);
          if (next !== -1) go(next);
        },
        // Far jumps cut to the step before and play only the last one.
        jump(i) {
          go(i, Math.abs(i - current.current) > 1 ? rests[Math.max(0, i - 1)] : undefined);
        },
        hold() {
          gsap.killTweensOf(off);
          off.x = stretch('x'); off.y = stretch('y');
        },
        pull(dx, dy, at) {
          off.x += dx; off.y += dy; hand = at;
          setRoaming(true);
          lay();
        },
        release(vx, vy) {
          // It glides on from the speed of the hand, and comes back if it was pulled past the edge.
          gsap.to(off, { x: inside('x', off.x + vx * 260), y: inside('y', off.y + vy * 260), duration: 1.04, ease: 'power3.out', onUpdate: lay });
        },
        light(at) { if (hand) { hand = at; lantern(); } },
        tap(at) {
          const box = map.current!.getBoundingClientRect(), x = at.x - box.left, y = at.y - box.top;
          const near = layout.points.findIndex((p, i) => Math.hypot(p.x - x, p.y - y) < 48 || (i >= current.current && x > layout.cards[i].left && x < layout.cards[i].left + 150 && Math.abs(y - layout.cards[i].top - 24) < 34));
          if (near >= 0) control.current!.jump(near + 1);
        },
        home() { back(true); },
      };
      // A new layout (a resize, another edition) picks up where the walk was.
      current.current = Math.min(current.current, entries.length);
      tl.seek(rests[current.current], false);
      lantern();
    }, room);
    return () => {
      control.current = null;
      ctx.revert();
    };
  }, [layout, still]);

  // Input: a wheel flick, a swipe or an arrow key is one step.
  useEffect(() => {
    if (still) return;
    let lastWheel = 0;
    let lastAbs = 0;
    let lastFire = 0;
    // Zooming is the browser's, and so is moving around a page that is zoomed in.
    const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || zoomed()) return;
      if ((event.target as Element).closest?.('.house-corner, .room-exit, .room-chain, dialog')) return;
      event.preventDefault();
      const d = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      const abs = Math.abs(d);
      const now = performance.now();
      // A trackpad flick fires a long tail of events: a new step needs a pause, or a clear new push.
      const fresh = now - lastWheel > 180 || (now - lastFire > 700 && abs > lastAbs * 1.6 && abs > 24);
      lastWheel = now;
      lastAbs = abs;
      if (!fresh || abs < 3) return;
      lastFire = now;
      control.current?.step(d > 0 ? 1 : -1);
    };
    // The sheet in the hand: a finger, or a mouse that holds it. It follows from the first moment, and what was
    // meant is decided when it is let go: a flick of a finger walks on, anything slower has moved the sheet.
    let held: { at: P; from: P; since: number; moved: boolean; trace: { x: number; y: number; t: number }[] } | null = null;
    const not = (target: EventTarget | null) => !!(target as Element | null)?.closest?.('a, button, .house-corner, .room-exit, .room-chain, .journey-tabs, dialog');
    const take = (at: P) => { held = { at, from: at, since: performance.now(), moved: false, trace: [{ ...at, t: performance.now() }] }; };
    const drag = (at: P) => {
      if (!held) return;
      if (!held.moved) {
        if (Math.hypot(at.x - held.from.x, at.y - held.from.y) < 5) return;
        held.moved = true;
        control.current?.hold();
      }
      control.current?.pull(at.x - held.at.x, at.y - held.at.y, at);
      held.at = at;
      held.trace = [...held.trace.filter(({ t }) => performance.now() - t < 100), { ...at, t: performance.now() }];
    };
    const letGo = (finger: boolean) => {
      const was = held;
      held = null;
      if (!was) return;
      if (!was.moved) { control.current?.tap(was.at); return; }
      const first = was.trace[0], now = performance.now(), time = Math.max(16, now - first.t);
      const vx = (was.at.x - first.x) / time, vy = (was.at.y - first.y) / time, dx = was.from.x - was.at.x, dy = was.from.y - was.at.y;
      const d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (finger && now - was.since < 350 && Math.abs(d) > 40 && Math.hypot(vx, vy) > FLICK) control.current?.step(d > 0 ? 1 : -1);
      else control.current?.release(vx, vy);
    };
    const touchStart = (event: TouchEvent) => {
      held = null;
      if (event.touches.length === 1 && !zoomed() && !not(event.target)) take({ x: event.touches[0].clientX, y: event.touches[0].clientY });
    };
    const touchMove = (event: TouchEvent) => {
      if (!held || event.touches.length > 1) return;
      event.preventDefault();
      drag({ x: event.touches[0].clientX, y: event.touches[0].clientY });
    };
    const touchEnd = (event: TouchEvent) => {
      if (held && event.changedTouches[0]) drag({ x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY });
      letGo(true);
    };
    const touchCancel = () => { if (held?.moved) control.current?.release(0, 0); held = null; };
    const el = viewport.current!;
    const down = (event: PointerEvent) => {
      // The stories can still be selected and copied: there the mouse is a text cursor.
      if (event.pointerType === 'touch' || event.button || zoomed() || not(event.target) || (event.target as Element).closest('.journey-story .md')) return;
      event.preventDefault();
      getSelection()?.removeAllRanges();
      el.setPointerCapture(event.pointerId);
      el.dataset.held = '';
      take({ x: event.clientX, y: event.clientY });
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const at = { x: event.clientX, y: event.clientY };
      if (held) drag(at); else control.current?.light(at);
    };
    const up = (event: PointerEvent) => { if (event.pointerType !== 'touch') { delete el.dataset.held; letGo(false); } };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.altKey || event.ctrlKey || event.metaKey || target.closest('input, textarea, select, [contenteditable], dialog')) return;
      const onControl = !!target.closest('a, button');
      if (['ArrowDown', 'PageDown'].includes(event.key) || (event.key === ' ' && !event.shiftKey && !onControl)) {
        event.preventDefault();
        control.current?.step(1);
      } else if (['ArrowUp', 'PageUp'].includes(event.key) || (event.key === ' ' && event.shiftKey && !onControl)) {
        event.preventDefault();
        control.current?.step(-1);
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        control.current?.jump(event.key === 'Home' ? 0 : Infinity);
      }
    };
    addEventListener('wheel', wheel, { passive: false });
    addEventListener('touchstart', touchStart, { passive: true });
    addEventListener('touchmove', touchMove, { passive: false });
    addEventListener('touchend', touchEnd);
    addEventListener('touchcancel', touchCancel);
    addEventListener('keydown', key);
    return () => {
      removeEventListener('wheel', wheel);
      removeEventListener('touchstart', touchStart);
      removeEventListener('touchmove', touchMove);
      removeEventListener('touchend', touchEnd);
      removeEventListener('touchcancel', touchCancel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      removeEventListener('keydown', key);
    };
  }, [still]);

  // The tabs scroll when there are more years than room for them (a long life on a phone).
  useEffect(() => {
    const row = tabs.current, tab = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
  }, [step, still]);

  const jumpTo = (i: number) => {
    if (still) {
      room.current?.querySelectorAll('.journey-stop')[i - 1]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (control.current) control.current.jump(i); else current.current = i;
  };
  const jump = useRef(jumpTo);
  useEffect(() => { jump.current = jumpTo; });
  useEffect(() => { if (walkTo) jump.current(walkTo.step); }, [walkTo]);

  const width = frame ? cardWidth(frame) : undefined;
  return (
    <section ref={room} className="journey" data-ready={layout ? '' : undefined} data-still={still ? '' : undefined} data-roaming={roaming || undefined} aria-labelledby="journey-title">
      <div ref={viewport} className="journey-viewport">
        <div ref={sheet} className="journey-sheet">
        <div ref={map} className="journey-map" style={layout ? { width: layout.w, height: layout.h } : undefined}>
          <header ref={title} className="journey-title" style={frame ? { width: frame.w, '--frame': `${frame.w}px` } as CSSProperties : undefined}>
            <h1 id="journey-title" tabIndex={-1}>{edition.greeting}</h1>
            {edition.intro && <p>{edition.intro}</p>}
            <p className="journey-desk"><a href="/uses">See my desk</a></p>
          </header>
          {layout && (
            <svg className="journey-ink" width={layout.w} height={layout.h} viewBox={`0 0 ${layout.w} ${layout.h}`} aria-hidden="true">
              <defs>
                {layout.trails.map((d, i) => i === layout.trails.length - 1 && (
                  <mask key={i} id="journey-ahead" maskUnits="userSpaceOnUse" x="0" y="0" width={layout.w} height={layout.h}>
                    <path className="journey-trail-mask" data-index={i} d={d} />
                  </mask>
                ))}
              </defs>
              {/* Sketched in pencil first; the walk goes over it in ink. */}
              {!still && <path className="journey-pencil" d={[...layout.trails, ...layout.shapes.flat()].join('')} />}
              {!still && entries.map((entry, i) => i >= step && layout.cards[i] && <text key={i} className="journey-pencil-year" x={layout.cards[i].left + 8} y={layout.cards[i].top + 38}>{entry.year ?? '?'}</text>)}
              {layout.trails.map((d, i) =>
                i === layout.trails.length - 1 ? (
                  <g key={i} mask="url(#journey-ahead)">
                    {/* The way ahead is dashed; a solid twin, drawn on as a mask, reveals the dashes. */}
                    <path className="journey-trail journey-trail--ahead" data-index={i} d={d} />
                  </g>
                ) : (
                  <path key={i} className="journey-trail" data-index={i} d={d} />
                ),
              )}
              {layout.shapes.map((strokes, i) => (
                <g key={i} className="journey-shape" data-index={i}>
                  {strokes.map((d, j) => <path key={j} d={d} />)}
                </g>
              ))}
            </svg>
          )}
          <ol className="journey-stops">
            {entries.map((entry, i) => {
              // (A stop that was just added has no place yet: it is measured first.)
              const card = layout?.cards[i], place = card && { ...card, x: layout.points[i].x };
              return (
              <li
                key={i}
                className="journey-stop"
                data-side={place && place.x > place.left ? 'left' : 'right'}
                style={{ width, ...(place && { left: place.left, top: place.top }) }}
              >
                <h2 className="journey-year">
                  <span className="journey-year-ink">
                    <span className="journey-swash" style={{ background: SUNRISE[i % SUNRISE.length] }} aria-hidden="true" />
                    {entry.year && <span className="journey-year-number">{entry.year}</span>}
                    <span className="journey-place" dir="auto">{entry.place}</span>
                  </span>
                </h2>
                <div className="journey-story">
                  {entry.keepsakes.length > 0 && (
                    <div className="journey-keepsakes">
                      {entry.keepsakes.map((keepsake, k) => <KeepsakeArt key={k} keepsake={keepsake} index={k + i} />)}
                    </div>
                  )}
                  <Markdown blocks={entry.story} links={{ resolve: garden.resolve }} />
                </div>
              </li>
              );
            })}
          </ol>
          <div ref={walker} className="journey-walker" aria-hidden="true" hidden={!layout}>
            <img src="/brand/mark-120.webp" alt="" width="60" height="60" />
          </div>
        </div>
        </div>
      </div>
      <div className="journey-dark" aria-hidden="true" />
      <p className="journey-hint" aria-hidden="true">Scroll or swipe to walk, drag to look around</p>
      {roaming && <button type="button" className="journey-hint journey-home" data-press="hi75-soft" onClick={() => control.current?.home()}>Back to the walk</button>}
      <nav ref={tabs} className="journey-tabs" style={{ '--stops': entries.length } as CSSProperties} aria-label="Years on the path">
        {entries.map((entry, i) => (
          <button key={i} type="button" data-press="hi75-soft" aria-current={step === i + 1 ? 'step' : undefined} aria-label={entry.year ? `${entry.year}, ${entry.place}` : entry.place} onClick={() => jumpTo(i + 1)}>
            {entry.year ?? '?'}
          </button>
        ))}
      </nav>
    </section>
  );
}
