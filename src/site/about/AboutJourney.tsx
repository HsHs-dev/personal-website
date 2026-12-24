import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import '@fontsource-variable/caveat';
import '@fontsource/aref-ruqaa/arabic-400.css';
import '@fontsource/lilita-one/400.css';
import './about.css';
import about from '../../../content/about.md';
import type { About, Keepsake } from '../../content/aboutModel';
import { garden } from '../../content/house';
import { Markdown } from '../Markdown';
import { shapeBottom, shapeStrokes, shapeTop, trail } from './ink';
import type { P, Shape } from './ink';
import { pen, preloadPen } from '../sound';

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);

/** The outlines take turns, like the sketch they came from: a flag where it starts, an X where it goes on. */
const SHAPES: Shape[] = ['flag', 'dome', 'circle', 'triangle', 'square', 'diamond'];
const shaped = ({ stops }: About) => stops.map((stop, i) => ({ ...stop, shape: i === stops.length - 1 ? 'x' as const : i ? SHAPES[1 + (i - 1) % 5] : 'flag' as const }));
type Entry = ReturnType<typeof shaped>[number];
/** Highlighter colours from the About door's sunrise fanlight. */
const SUNRISE = ['#ffcf6e', '#ff9f7a', '#f6a6c1', '#a9c8ff', '#9fe0b4'];
const PHONE = 760;

type Frame = { w: number; h: number };
type Layout = {
  /** What was laid out: the next edition of the room may already be on its way. */
  entries: Entry[];
  w: number;
  h: number;
  points: P[];
  cards: { left: number; top: number }[];
  trails: string[];
  shapes: string[][];
  /** Where the map sits (its y) when each step comes to rest; step 0 is the title. */
  cameras: number[];
};

/** Card width follows the frame, so heights can be measured before anything is placed. */
function cardWidth(frame: Frame) {
  return frame.w < PHONE ? frame.w - 100 : Math.min(380, Math.min(frame.w - 120, 1060) * 0.36);
}

function plan(entries: Entry[], frame: Frame, titleBottom: number, heights: number[]): Layout {
  const phone = frame.w < PHONE;
  // The paper spans the screen; the walk keeps to a column in its middle.
  const column = phone ? frame.w : Math.min(frame.w - 120, 1060);
  const inset = phone ? 0 : (frame.w - column) / 2;
  const width = cardWidth(frame);
  // Desktop: the path winds down the middle of the page, each story on the outer side of its
  // checkpoint, so the ink never crosses the writing. Phone: the path wanders down the margin.
  const end = entries.length - 1;
  const across = (i: number) => {
    const side = i % 2 ? -1 : 1;
    if (phone) return i === 0 || i === end ? 44 : 42.5 + side * 3.5;
    return inset + (i === 0 ? 0.5 : 0.5 + side * (i === end ? 0.08 : 0.11)) * column;
  };
  const points: P[] = [];
  const cards: Layout['cards'] = [];
  let y = titleBottom + (phone ? 110 : 120);
  entries.forEach((_, i) => {
    const x = across(i);
    points.push({ x, y });
    const left = phone ? 84 : x < frame.w / 2 - 1 ? x - 78 - width : x + 78;
    const top = y - (phone ? 30 : 34);
    cards.push({ left, top });
    // Stories alternate sides, so the next one only has to clear the story two back on its side.
    const clear = phone ? top + heights[i] + 96 : i > 0 ? cards[i - 1].top + heights[i - 1] + 84 : 0;
    y = Math.max(y + (phone ? 150 : 210), clear, phone ? 0 : top + heights[i] * 0.55);
  });
  const last = cards.length - 1;
  const h = cards[last].top + heights[last] + frame.h * 0.55;
  const trails = points.slice(1).map((to, i) => {
    const from = points[i];
    return trail({ x: from.x, y: from.y + shapeBottom[entries[i].shape] + 5 }, { x: to.x, y: to.y + shapeTop[entries[i + 1].shape] - 6 }, i * 2.1 + 1);
  });
  const shapes = entries.map((entry, i) => shapeStrokes(entry.shape, points[i], i * 3.3));
  const clamp = gsap.utils.clamp(-(h - frame.h), 0);
  const cameras = [0, ...points.map((p, i) => {
    const top = Math.min(p.y + shapeTop[entries[i].shape] - 80, cards[i].top - 12);
    const bottom = Math.max(p.y + 40, cards[i].top + heights[i] + 12);
    // Centre the stop; if it is taller than the screen, show its top.
    return clamp(bottom - top > frame.h - 40 ? 24 - top : frame.h / 2 - (top + bottom) / 2 + 10);
  })];
  return { entries, w: frame.w, h, points, cards, trails, shapes, cameras };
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
  return <img className="journey-keepsake" src={keepsake.art} alt={keepsake.label} width="72" height="72" style={{ '--tilt': `${tilt}deg` } as CSSProperties} />;
}

/**
 * The About room: a page of a notebook with the path of a life drawn down it in blue ink.
 * One wheel flick, swipe or arrow key walks the pixel mascot on to the next checkpoint, and
 * its story is written in. With reduced motion it is simply the finished page, to read and scroll.
 *
 * `room` is another edition of it, and `walkTo` a step to go to: the back office tries out what it writes.
 */
export function AboutJourney({ room: edition = about, walkTo }: { room?: About; walkTo?: { step: number } }) {
  const entries = useMemo(() => shaped(edition), [edition]);
  const room = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [still, setStill] = useState(false);
  const [step, setStep] = useState(0);
  const current = useRef(0);
  const control = useRef<{ step(dir: 1 | -1): void; jump(i: number): void } | null>(null);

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
      setLayout(plan(entries, frame, title.current.offsetTop + title.current.offsetHeight, heights));
    };
    lay();
    document.fonts?.ready.then(lay);
    return () => {
      gone = true;
    };
  }, [frame, entries]);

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
      const stand = (i: number) => ({ x: layout.points[i].x, y: layout.points[i].y + shapeTop[entries[i].shape] + 2 });
      const last = entries.length - 1;
      // It grows up on the way.
      const scale = (i: number) => 0.62 + 0.45 * (i / last);

      gsap.set(head, { xPercent: -50, yPercent: -100, transformOrigin: '50% 100%' });
      if (still) {
        gsap.set(map.current, { y: 0 });
        gsap.set(head, { ...stand(last), scale: scale(last) });
        return;
      }

      gsap.set(map.current, { y: layout.cameras[0] });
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
      let rests: number[] = [];

      tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      // Where the pen touches the paper: the path, each checkpoint, the first year. Played as the walk
      // crosses them (forward), and the path is rubbed out again when it goes back.
      const marks: { t: number; kind: 'line' | 'stroke'; length: number }[] = [];
      tl.addLabel('s0');
      tl.to(q('.journey-hint'), { autoAlpha: 0, duration: 0.3 }, 0)
        .to(map.current, { y: layout.cameras[1], duration: 0.8, ease: 'power2.inOut' }, 0);
      reveal(tl, 0, 0.45);
      marks.push({ t: 0.45, kind: 'stroke', length: 0.38 });
      tl.addLabel('s1', '+=0.05');

      for (let i = 1; i <= last; i++) {
        const path = trails[i - 1] as unknown as SVGPathElement;
        const length = path.getTotalLength();
        const walk = gsap.utils.clamp(0.75, 1.25, length / 700);
        const from = stand(i - 1);
        const start = layout.points[i - 1];
        const off = { x: start.x, y: start.y + shapeBottom[entries[i - 1].shape] + 5 };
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
          .to(map.current, { y: layout.cameras[i + 1], duration: walk + 0.3, ease: 'power2.inOut' }, begin + 0.05)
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
      const go = (i: number, from?: number) => {
        i = gsap.utils.clamp(0, rests.length - 1, i);
        tween?.kill();
        tween = null;
        delete room.current?.dataset.moving;
        if (from !== undefined) tl.seek(from, false);
        const dir = Math.sign(rests[i] - tl.time());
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
    let touchY: number | null = null;
    let touchX = 0;
    const touchStart = (event: TouchEvent) => {
      touchY = event.touches.length > 1 || zoomed() || (event.target as Element).closest?.('.house-corner, .room-exit, .room-chain, .journey-tabs, dialog') ? null : event.touches[0].clientY;
      touchX = event.touches[0].clientX;
    };
    const touchMove = (event: TouchEvent) => {
      if (touchY !== null) event.preventDefault();
    };
    const touchEnd = (event: TouchEvent) => {
      if (touchY === null) return;
      const dy = touchY - event.changedTouches[0].clientY;
      const dx = touchX - event.changedTouches[0].clientX;
      touchY = null;
      const d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (Math.abs(d) > 40) control.current?.step(d > 0 ? 1 : -1);
    };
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
    addEventListener('keydown', key);
    return () => {
      removeEventListener('wheel', wheel);
      removeEventListener('touchstart', touchStart);
      removeEventListener('touchmove', touchMove);
      removeEventListener('touchend', touchEnd);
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
    <section ref={room} className="journey" data-ready={layout ? '' : undefined} data-still={still ? '' : undefined} aria-labelledby="journey-title">
      <div ref={viewport} className="journey-viewport">
        <div ref={map} className="journey-map" style={layout ? { width: layout.w, height: layout.h } : undefined}>
          <header ref={title} className="journey-title">
            <h1 id="journey-title" tabIndex={-1}>{edition.greeting}</h1>
            {edition.intro && <p>{edition.intro}</p>}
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
      <div className="journey-dark" aria-hidden="true" />
      <p className="journey-hint" aria-hidden="true">Scroll, swipe or press ↓ to walk</p>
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
