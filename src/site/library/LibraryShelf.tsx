import { langOf } from '../../content/me';
import { clickSound } from '../sound';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { books as standing, libraryRoom, type Book } from '../../content/house';
import type { Shelf } from '../../content/libraryModel';
import { parseMarkdown } from '../../content/markdown';
import { Markdown } from '../Markdown';
import { Book3D } from './Book3D';
import { LibrarySearch } from './LibrarySearch';
import { inkOn, isRtl, mac, spineOf, thickness, titleParts } from './books';
import './shelf.css';

const two = (n: number) => String(n).padStart(2, '0');
const noChange = () => () => {};
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A puff of dust off the shelf where a book stood: a dozen or so warm specks kicked out from its foot to
 * either side, each sent at an angle and a distance (turned into x and y), rising a little and fading
 * in under a second, lit like the room. (Its slot itself is hidden behind the book as it comes out.)
 */
function puff(layer: HTMLDivElement | null, slot: HTMLElement | null) {
  if (!layer || !slot || reduced()) return;
  const from = layer.getBoundingClientRect(), gap = slot.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const speck = document.createElement('span');
    const size = 2.5 + Math.random() * 3;
    const side = i % 2 ? 1 : -1;
    const x = gap.left - from.left + gap.width / 2 + side * gap.width * (0.35 + Math.random() * 0.4);
    const y = gap.bottom - from.top - 2 - Math.random() * 10;
    // Out to its side and up: 10 to 60 degrees above the shelf.
    const angle = (side > 0 ? -(10 + Math.random() * 50) : -(180 - 10 - Math.random() * 50)) * (Math.PI / 180);
    const distance = 30 + Math.random() * 54;
    const drift = (Math.random() - 0.5) * 14;
    speck.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
    layer.append(speck);
    const time = 700 + Math.random() * 450;
    speck.animate([
      { transform: 'translate(0, 0) scale(0.6)', opacity: 0 },
      { opacity: 0.9, offset: 0.18 },
      { transform: `translate(${Math.cos(angle) * distance + drift}px, ${Math.sin(angle) * distance}px) scale(1)`, opacity: 0 },
    ], { duration: time, delay: Math.random() * 120, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'backwards' }).finished.then(() => speck.remove(), () => speck.remove());
  }
}

/** A critically damped spring: eases in and settles without overshoot, and can be retargeted mid-way
 *  without a jolt (it keeps its speed). */
type Spring = { x: number; v: number; to: number };
/** A book on its way out or back, and how it is turned in the hand (degrees; `goal`: it is turning there by itself). */
type Taken = Spring & { spin: number; speed: number; tip: number; goal: number | null; held: boolean };
const facing = (spin: number) => ((spin % 360) + 540) % 360 - 180;
const SPRING_BOOK = 9, SPRING_PAN = 6.5;
function stepSpring(s: Spring, k: number, dt: number) {
  // A few small steps keep the integration steady on a slow frame.
  for (let n = 0, h = dt / 4; n < 4; n++) {
    const a = -k * k * (s.x - s.to) - 2 * k * s.v;
    s.v += a * h;
    s.x += s.v * h;
  }
  if (Math.abs(s.x - s.to) < 0.0005 && Math.abs(s.v) < 0.002) { s.x = s.to; s.v = 0; return false; }
  return true;
}

/**
 * The Library: one long shelf with every book standing on it, spine out, in a room that stays still.
 * One book at a time is drawn out: it comes towards you, turns to show its cover and floats in front of
 * the shelf with its details beside it. Choosing another (click its spine, the wheel, a swipe, the arrow
 * keys or the index) puts the one that is out straight back and draws the new one straight out: the
 * books between stay where they are, and the shelf glides along to it. The shelves
 * and the categories pick which books stand on it (the others are put away).
 */
export function LibraryShelf({ books: shelved = standing, shelves = libraryRoom.shelves, show }: { books?: Book[]; shelves?: Shelf[]; /** The book to draw out (the back office, showing the one in its form). */ show?: string }) {
  const shelfLabel = (book: Book) => shelves.find(({ id }) => id === book.status)!.label;
  const stage = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const details = useRef<HTMLElement>(null);
  const slots = useRef<(HTMLLIElement | null)[]>([]);
  const [filter, setFilter] = useState<string | null>(null);
  const [current, setCurrent] = useState(() => Math.max(0, shelved.findIndex(({ slug }) => slug === show)));
  /** A category of books, on whichever shelf is chosen. */
  const [group, setGroup] = useState<string | null>(null);
  /** Another choice was made since the room was entered (it opens with its books in place). */
  const [arranged, setArranged] = useState(false);
  /** What is open over the bar: the index, or the categories. */
  const [panel, setPanel] = useState<'index' | 'categories' | null>(null);
  // The shelf whose card was put away; it is back when the shelf is chosen again.
  const [away, setAway] = useState<string | null>(null), [began, setBegan] = useState(0);
  const [searching, setSearching] = useState(false);
  // "⌘K" on a Mac, "Ctrl K" elsewhere (the page is first drawn without knowing which: Ctrl K).
  const shortcut = useSyncExternalStore(noChange, () => (mac() ? '⌘K' : 'Ctrl K'), () => 'Ctrl K');
  // The books on the shelf now, in order.
  const order = shelved.filter((book) => (!filter || book.status === filter) && (!group || book.group === group));
  const count = order.length;
  const book = order.at(current);
  const shelf = shelves.find(({ id }) => id === filter);
  const out = book && current, standingNow = `${filter ?? ''}|${group ?? ''}`;

  const go = (k: number) => { if (count) setCurrent(Math.min(count - 1, Math.max(0, k))); };

  // Changing the shelf or the category keeps the same book out if it is among the new ones (and going back to all).
  const choose = (status: string | null, category: string | null) => {
    const first = Math.max(0, shelved.filter((item) => (!status || item.status === status) && (!category || item.group === category)).findIndex(({ slug }) => slug === book?.slug));
    setAway(null); setBegan(first);
    setFilter(status); setGroup(category); setPanel(null); setArranged(true);
    setCurrent(first);
  };
  const categories = [...new Set(shelved.map((item) => item.group))].filter(Boolean).sort((a, b) => a.localeCompare(b));
  // How many books there would be: of a shelf in this category, of a category on this shelf.
  const many = (status: string | null, category: string | null) => shelved.filter((item) => (!status || item.status === status) && (!category || item.group === category)).length;

  // A book found by the search comes out; if it is not on the shelf being shown, all are shown again.
  const reveal = (slug: string) => {
    setSearching(false);
    setPanel(null);
    const at = order.findIndex((item) => item.slug === slug);
    if (at >= 0) { setCurrent(at); return; }
    setFilter(null); setGroup(null);
    setCurrent(Math.max(0, shelved.findIndex((item) => item.slug === slug)));
  };

  const [shown, setShown] = useState(show);
  if (show !== shown) { setShown(show); if (show) reveal(show); }

  // The motion: a spring for each book (0 on the shelf, 1 out) and one for where the shelf stands.
  const motion = useRef<{
    target: (at: number | undefined) => void;
    grab: () => void;
    slide: (dx: number) => void;
    release: (velocity: number, light: boolean) => number | undefined;
    /** The book that is out: turned by so many pixels of the hand, let go at a speed, or turned over. */
    turn: (dx: number, dy: number) => void;
    leave: (velocity: number) => void;
    over: () => void;
  } | null>(null);
  const shade = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const view = stage.current!, line = row.current!;
    const books = new Map<number, Taken>();
    const pan: Spring = { x: NaN, v: 0, to: 0 };
    let chosen: number | undefined;
    let frame = 0, last = 0;
    let held: number | null = null; // where the shelf stood when it was taken hold of
    let wanted = 0; // where the hand has it since, past the ends too
    let m: { centers: number[]; width: number; inner: number; stageW: number; stageH: number; shelfTop: number; left: number } | null = null;
    const measure = () => {
      m = {
        centers: slots.current.filter((slot) => slot !== null).map((slot) => slot.offsetLeft + slot.offsetWidth / 2),
        width: line.scrollWidth, inner: line.parentElement!.clientWidth,
        stageW: view.clientWidth, stageH: view.clientHeight,
        shelfTop: line.parentElement!.offsetTop, left: line.parentElement!.offsetLeft,
      };
    };
    const panFor = (at: number | undefined) => {
      if (!m) measure();
      const { width, inner, centers } = m!;
      if (width <= inner) return (inner - width) / 2;
      return Math.min(0, Math.max(inner - width, inner / 2 - (at === undefined ? width / 2 : centers[at])));
    };
    const draw = (now: number) => {
      frame = 0;
      if (!m) measure();
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const still = reduced();
      let moving = false;
      if (still || Number.isNaN(pan.x)) { pan.x = pan.to; pan.v = 0; } else moving = stepSpring(pan, SPRING_PAN, dt) || moving;
      line.style.transform = `translateX(${pan.x.toFixed(1)}px)`;
      // Where a book goes when it is out: in front of the shelf, right of the middle, at eye height.
      const wide = m!.stageW > 760;
      // How far it comes towards the eye: less on a short phone, where there is less room for it.
      const targetX = m!.stageW * (wide ? 0.6 : 0.5), lift = wide ? 440 : m!.stageH < 700 ? 180 : 280;
      let targetY = m!.stageH * (wide ? 0.41 : 0.5);
      // On a narrow screen the book comes out under the card, not over it: its top just clear of the
      // card's last line, however many lines the title takes. Brought towards the eye it looks larger
      // than on the shelf (the stage's perspective is 1200px), so that is allowed for.
      const card = details.current;
      if (!wide && card) {
        const shelfH = slots.current.find(Boolean)?.offsetHeight ?? 0;
        const half = (shelfH * 1200 / (1200 - lift)) / 2;
        targetY = Math.max(targetY, card.offsetTop + card.offsetHeight + 16 + half);
        // and never down onto the bar of shelves at the bottom.
        const bar = view.querySelector<HTMLElement>('.library-views');
        if (bar) targetY = Math.min(targetY, bar.getBoundingClientRect().top - view.getBoundingClientRect().top - 12 - half);
      }
      // Whichever book is furthest out has the shadow; between two books, both are too close to the shelf for one.
      let dark = 0;
      for (const [at, s] of books) {
        if (still) { s.x = s.to; s.v = 0; } else moving = stepSpring(s, SPRING_BOOK, dt) || moving;
        const slot = slots.current[at];
        const pose = slot?.firstElementChild as HTMLElement | undefined;
        if (!slot || !pose) { books.delete(at); continue; }
        const t = Math.min(1.02, Math.max(0, s.x));
        if (t <= 0.001 && s.to === 0) {
          pose.style.transform = ''; slot.style.removeProperty('--spin'); slot.style.removeProperty('--tip'); delete pose.dataset.out; slot.classList.remove('is-out'); books.delete(at);
          continue;
        }
        // Turned by hand: thrown, it goes on turning for a while; turned over, or on its way back, it settles.
        if (!s.held) {
          if (s.goal !== null) {
            const spin = { x: s.spin, v: s.speed, to: s.goal };
            if (still) { s.spin = s.goal; s.speed = 0; s.goal = null; }
            else { stepSpring(spin, SPRING_BOOK, dt); s.spin = spin.x; s.speed = spin.v; if (Math.abs(spin.x - s.goal) < 0.05 && Math.abs(spin.v) < 1) { s.spin = facing(s.goal); s.speed = 0; s.goal = null; } }
          } else if (Math.abs(s.speed) > 4 && !still) { s.spin += s.speed * dt; s.speed *= Math.exp(-2.6 * dt); } else s.speed = 0;
          s.tip = still ? 0 : s.tip * Math.exp(-7 * dt);
          if (Math.abs(s.tip) < 0.1) s.tip = 0;
          moving = moving || s.goal !== null || s.speed !== 0 || s.tip !== 0;
        }
        slot.style.setProperty('--spin', s.spin.toFixed(2) + 'deg'); slot.style.setProperty('--tip', s.tip.toFixed(2) + 'deg');
        pose.dataset.out = '1';
        slot.classList.toggle('is-out', s.to === 1 && t > 0.6);
        // Right-to-left books turn the other way: their spine is on the right.
        const turn = slot.dataset.rtl ? -1 : 1;
        const x = (targetX - (m!.left + pan.x + m!.centers[at])) * t;
        const y = (targetY - (m!.shelfTop + slot.offsetTop + slot.offsetHeight / 2)) * t;
        pose.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, calc(${(t * lift).toFixed(1)}px + var(--w) / -2 * ${(1 - t).toFixed(3)})) rotateX(${(-9 * t).toFixed(2)}deg) rotateY(${(turn * (90 - 64 * t)).toFixed(2)}deg)`;
        const cast = shade.current, much = Math.min(1, Math.max(0, (t - 0.55) / 0.4));
        if (cast && much > dark) {
          dark = much;
          cast.style.setProperty('--w', slot.style.getPropertyValue('--w') || null);
          cast.style.transform = `translateX(${(pan.x + m!.centers[at]).toFixed(1)}px) ${pose.style.transform}`;
        }
      }
      if (shade.current) (shade.current.firstElementChild as HTMLElement).style.opacity = dark.toFixed(3);
      if (moving) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(draw); };
    motion.current = {
      target(at) {
        if (chosen !== undefined && chosen !== at) { const s = books.get(chosen); if (s) { s.to = 0; s.held = false; s.spin = facing(s.spin); s.speed = 0; s.goal = 0; } }
        chosen = at;
        if (at !== undefined) {
          const s = books.get(at) ?? { x: 0, v: 0, to: 1, spin: 0, speed: 0, tip: 0, goal: null, held: false };
          s.to = 1;
          books.set(at, s);
        }
        pan.to = panFor(at);
        kick();
      },
      // Grabbed: the shelf follows the hand exactly, and past either end it stretches
      // (a third as far as the hand goes) rather than stopping dead.
      grab() { held = wanted = Number.isNaN(pan.x) ? pan.to : pan.x; },
      slide(dx) {
        if (held === null) return;
        if (!m) measure();
        const low = Math.min(0, m!.inner - m!.width), high = Math.max(0, (m!.inner - m!.width) / 2);
        let x = wanted = held + dx;
        if (x > high) x = high + (x - high) / 3;
        if (x < low) x = low + (x - low) / 3;
        pan.x = pan.to = x; pan.v = 0;
        kick();
      },
      // Let go: the shelf carries on for a moment with the throw, and the book that would then be in
      // the middle is the one that comes out (pulled past an end: the first or the last). A finger's throw
      // is light: it carries further.
      release(velocity, light) {
        if (held === null || !m) { held = null; return undefined; }
        held = null;
        const most = light ? 3200 : 1600;
        const middle = m.inner / 2 - (wanted + Math.max(-most, Math.min(most, velocity)) * (light ? 0.3 : 0.22));
        let best: number | undefined, gap = Infinity;
        for (const [at, center] of m.centers.entries()) {
          const d = Math.abs(center - middle);
          if (d < gap) { gap = d; best = at; }
        }
        return best;
      },
      turn(dx, dy) {
        const s = chosen === undefined ? undefined : books.get(chosen);
        if (!s) return;
        s.held = true; s.goal = null; s.speed = 0;
        s.spin += dx * 0.55; s.tip = Math.max(-32, Math.min(32, s.tip - dy * 0.3));
        kick();
      },
      leave(velocity) {
        const s = chosen === undefined ? undefined : books.get(chosen);
        if (!s) return;
        s.held = false; s.speed = Math.max(-1400, Math.min(1400, velocity * 0.55));
        kick();
      },
      // From however it is held: to its back if its front is seen, else to its front.
      over() {
        const s = chosen === undefined ? undefined : books.get(chosen);
        if (!s) return;
        s.spin = facing(s.spin);
        s.goal = Math.abs(s.spin) < 90 ? (s.spin < 0 ? -180 : 180) : 0;
        kick();
      },
    };
    const onResize = () => { measure(); pan.to = panFor(chosen); pan.x = pan.to; kick(); };
    // (Its own size, not the window's: at the desk it may be hidden at first, and have none.)
    const observer = new ResizeObserver(onResize);
    observer.observe(view);
    void document.fonts?.ready.then(onResize);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); motion.current = null; };
    // (Other books on the shelf: another shelf, measured anew, and the chosen one is drawn out of it.)
  }, [standingNow]);
  useEffect(() => { motion.current?.target(out); }, [out, standingNow]);

  // Dust from the gap a book leaves (after Josh W. Comeau's particles: each speck flung at an angle and
  // a distance). Only for the book you land on: a moment's wait, cancelled if another comes out first.
  const dust = useRef<HTMLDivElement>(null);
  const lastOut = useRef<number | undefined>(undefined);
  useEffect(() => {
    // Not for the book the room opens on, nor the same book again.
    const before = lastOut.current;
    lastOut.current = out;
    if (out === undefined || before === undefined || before === out) return;
    const timer = window.setTimeout(() => puff(dust.current, slots.current[out] ?? null), 140);
    return () => window.clearTimeout(timer);
  }, [out]);

  // The wheel and the trackpad: a notch of a mouse wheel is a book; a trackpad stroke is a book too, and
  // its glide afterwards is ignored, so a flick never races through the shelf.
  useEffect(() => {
    const view = stage.current!;
    let sum = 0, quietUntil = 0, lastEvent = 0, lastStep = 0;
    const step = (direction: number, now: number) => {
      lastStep = now;
      setCurrent((k) => Math.min(Math.max(0, count - 1), Math.max(0, k + direction)));
    };
    const wheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement).closest('.library-index, .site-search') || event.ctrlKey) return;
      event.preventDefault();
      const now = performance.now();
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const delta = event.deltaMode === 1 ? raw * 40 : event.deltaMode === 2 ? raw * window.innerHeight : raw;
      if (now - lastEvent > 220) { sum = 0; quietUntil = 0; } // a new stroke
      lastEvent = now;
      // A mouse wheel: big, whole steps. One book per notch, at most one every 170 ms.
      if (event.deltaMode !== 0 || Math.abs(delta) >= 60) {
        if (now - lastStep > 170) step(Math.sign(delta), now);
        return;
      }
      // A trackpad: small, smooth deltas. A stroke of 110 px is a book; then its glide is let go.
      if (now < quietUntil) return;
      sum += delta;
      if (Math.abs(sum) >= 110) { step(Math.sign(sum), now); sum = 0; quietUntil = now + 480; }
    };
    view.addEventListener('wheel', wheel, { passive: false });
    return () => view.removeEventListener('wheel', wheel);
  }, [count]);

  // Touch: a finger moving sideways takes the shelf with it, as the mouse does; a swipe up or down is the next
  // book or the one before (a longer one skips a few); a tap on a spine draws that book out.
  const swipe = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  // The book that is out is turned by whoever takes hold of it.
  // The mouse, a pen or a finger: grab the shelf and slide it left or right; let go and the book nearest the
  // middle comes out. A press that hardly moves is still a click on a spine.
  const drag = useRef<{ x: number; id: number; held: boolean; touch: boolean; /** Taken by the book that is out: it turns, and the shelf stays. */ book: boolean; at: { x: number; y: number }; trail: { x: number; t: number }[] } | null>(null);
  const noClick = () => {
    const stop = (click: MouseEvent) => { click.preventDefault(); click.stopPropagation(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
  };
  const letGo = (event: ReactPointerEvent | null) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.held) return;
    delete stage.current!.dataset.grabbing;
    // The speed of the last tenth of a second of the slide, in px a second.
    // (A slow phone draws, and tells, only so often: then from the one before that. Held still at the end, it has none.)
    const now = event?.timeStamp ?? 0, from = d.trail.findIndex((p) => now - p.t < 100);
    const end = from < 0 ? undefined : d.trail.at(-1), first = d.trail[Math.max(0, Math.min(from, d.trail.length - 2))];
    const velocity = event && end && end.t > first.t ? ((end.x - first.x) / (end.t - first.t)) * 1000 : 0;
    if (d.book) { motion.current?.leave(velocity); if (event) noClick(); return; }
    let k = motion.current?.release(velocity, d.touch) ?? -1;
    // A little push with a finger is at least one book.
    if (d.touch && k === current && event) k = Math.min(count - 1, Math.max(0, current - Math.sign(event.clientX - d.x)));
    if (k < 0 || k === current) motion.current?.target(out); // back to the book that is out
    else go(k);
    if (event) noClick();
  };
  const onPointerDown = (event: ReactPointerEvent) => {
    if ((event.target as HTMLElement).closest('.library-index, .library-views, .library-details, .library-word, .site-search')) return;
    // With a list open, a press beside it closes it, and does nothing else.
    if (panel) { setPanel(null); window.addEventListener('pointerup', noClick, { once: true }); return; }
    const touch = event.pointerType === 'touch';
    if (touch && !event.isPrimary) return; // (a second finger is a pinch)
    if (event.button === 0) drag.current = { x: event.clientX, id: event.pointerId, held: false, touch, book: !!(event.target as HTMLElement).closest('.is-out .library-book'), at: { x: event.clientX, y: event.clientY }, trail: [] };
    if (touch) swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false };
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const d = drag.current;
    if (d && d.id === event.pointerId) {
      const dx = event.clientX - d.x;
      const s = swipe.current;
      // A finger says with its first move which way it is going.
      if (d.touch && !d.held && s) {
        const dy = event.clientY - s.y;
        if (Math.hypot(dx, dy) <= 10) return;
        if (Math.abs(dx) <= Math.abs(dy)) { drag.current = null; s.moved = true; return; }
        swipe.current = null;
      }
      if (!d.held && (Math.abs(dx) > 6 || (d.book && Math.abs(event.clientY - d.at.y) > 6))) {
        d.held = true;
        if (d.touch) d.x = event.clientX; // (the shelf doesn't jump by what it took to tell)
        stage.current!.setPointerCapture(event.pointerId);
        stage.current!.dataset.grabbing = '';
        if (d.book) d.at = { x: event.clientX, y: event.clientY }; else motion.current?.grab();
      }
      if (d.held) {
        if (d.book) { motion.current?.turn(event.clientX - d.at.x, event.clientY - d.at.y); d.at = { x: event.clientX, y: event.clientY }; }
        else motion.current?.slide(event.clientX - d.x);
        d.trail.push({ x: event.clientX, t: event.timeStamp });
        if (d.trail.length > 12) d.trail.shift();
      }
      return;
    }
    const s = swipe.current;
    if (s && s.id === event.pointerId && Math.hypot(event.clientX - s.x, event.clientY - s.y) > 12) s.moved = true;
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    if (drag.current) { letGo(event); swipe.current = null; return; }
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== event.pointerId || !s.moved) return;
    const along = s.y - event.clientY;
    if (Math.abs(along) < 40) return;
    const books = Math.min(6, 1 + Math.floor((Math.abs(along) - 40) / 140));
    go(current + Math.sign(along) * books);
    noClick(); // the swipe is not a tap on whatever spine it ended on
  };

  // The book that is out leans a little towards the pointer.
  useEffect(() => {
    const node = stage.current!;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduced()) return;
    const move = (event: PointerEvent) => {
      node.style.setProperty('--px', ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      node.style.setProperty('--py', ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  // The arrow keys (and Page Up/Down, Home, End) step through the books; Escape closes the index.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      // Ctrl K (⌘K on a Mac), or / when not typing: the search.
      const typing = (event.target as HTMLElement).closest?.('input, textarea, [contenteditable="true"]');
      // Either one sounds like the search button being clicked.
      if ((event.key === 'k' || event.key === 'K') && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        clickSound('hi75-soft');
        setPanel(null);
        setSearching((open) => !open);
        return;
      }
      if (event.key === '/' && !typing && !searching && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        clickSound('hi75-soft');
        setPanel(null);
        setSearching(true);
        return;
      }
      if (searching || event.altKey || event.ctrlKey || event.metaKey || typing) return;
      if (event.key === 'Escape') setPanel(null);
      if ((event.target as HTMLElement).closest?.('.library-index')) return;
      // Enter opens the page of the book that is out, wherever the focus was left on the shelf. On any other
      // link or button it does what it always does.
      if (event.key === 'Enter' && !event.shiftKey) {
        const on = (event.target as HTMLElement).closest?.('a, button, summary, select, [role="button"]');
        if (event.repeat || (on && !on.matches('.library-book'))) return;
        const open = details.current?.querySelector<HTMLElement>('.library-open');
        if (!open) return;
        event.preventDefault();
        clickSound('hi75-soft');
        open.click();
        return;
      }
      const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -Infinity, End: Infinity };
      const step = keys[event.key];
      if (!step) return;
      event.preventDefault();
      go(Number.isFinite(step) ? current + step : step < 0 ? 0 : count - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <div className="library">
      <div className="library-stage" ref={stage} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; letGo(null); }} onDragStart={(event) => event.preventDefault()}>
        <div className="library-room" aria-hidden="true">
          <span className="library-light" />
          <span className="library-lamp"><span className="library-lamp-shade" /></span>
          <span className="library-wainscot" />
        </div>

        <header ref={details} className="library-details" aria-live="polite">
          <h1 className="library-heading" tabIndex={-1}>Library{shelf && <> · {shelf.button}</>}{group && <> · {group}</>} <span>· {count ? two(current + 1) : '00'} / {two(count)}</span></h1>
          {!count && <p className="library-empty">{group ? `Nothing on ${group} here.` : shelf?.empty}</p>}
          {book && (
            <div key={book.slug} className="library-card">
              <h2 dir="auto" lang={langOf(book.title)}>{titleParts(book.title)[0]}{titleParts(book.title)[1] && <>: <small>{titleParts(book.title)[1]}</small></>}</h2>
              <dl>
                <div><dt>Written by</dt><dd dir="auto">{book.author}</dd></div>
                <div><dt>Shelf</dt><dd>{shelfLabel(book)}</dd></div>
                {book.pages && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
                {book.group && book.group !== 'General' && <div><dt>Category</dt><dd><button type="button" className="library-category" data-press="hi75-soft" aria-pressed={group === book.group} title={group === book.group ? 'Show every category' : `Show only ${book.group}`} onClick={() => choose(filter, group === book.group ? null : book.group)}>{book.group}</button></dd></div>}
              </dl>
              {book.notes && <blockquote dir="auto">“{book.notes}”</blockquote>}
              <div className="library-do">
                <a className="library-open" data-press="hi75-soft" aria-keyshortcuts="Enter" href={'/library/' + book.slug}>{book.reflection ? 'Read my thoughts on it' : 'Open its page'} <span aria-hidden="true">→</span></a>
                <kbd className="library-enter" aria-hidden="true">Enter</kbd>
                <button type="button" className="library-over" data-press="hi75-soft" onClick={() => motion.current?.over()}>Turn it over</button>
              </div>
            </div>
          )}
        </header>

        {shelf?.about && shelf.id !== away && (
          <aside key={shelf.id} className="library-word" aria-label={`What “${shelf.button}” means`} data-left={current !== began || undefined}>
            <strong dir="auto">{shelf.button}</strong>
            <Markdown blocks={parseMarkdown(shelf.about)} />
            <button type="button" aria-label="Put the card away" data-press="hi75-soft" onClick={() => setAway(shelf.id)}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M1.5 1.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
          </aside>
        )}

        <div className="library-shelf">
          <span className="library-shade" aria-hidden="true" ref={shade}><span /></span>
          <span className="library-bracket is-left" aria-hidden="true" />
          <span className="library-bracket is-right" aria-hidden="true" />
          <ul key={standingNow} className="library-row" ref={row} data-arriving={arranged ? '' : undefined}>
            <li className="library-bookend" aria-hidden="true" />
            {order.map((item, at) => {
              const spine = spineOf(item);
              // A book as wide as its cover says (a square book is square), most about two thirds.
              const style = { '--at': Math.min(at, 14), '--tn': thickness(item), '--spine': spine, '--ink': inkOn(spine), ...(item.aspect ? { '--w': `calc(var(--h) * ${item.aspect})` } : {}) } as CSSProperties;
              return (
                <li key={item.slug} ref={(node) => { slots.current[at] = node; }} className={at === out ? 'is-current' : undefined} data-rtl={isRtl(item) || undefined} style={style}
                  // The place a book stands in is as near as its spine, and where the book is seen edge-on a browser
                  // finds only the place: a click there is for the book too. (By key, its link.)
                  data-press="low-thumps" onClick={(event) => { if (event.target === event.currentTarget && at !== out) go(at); }}>
                  <div className="library-pose">
                    <a
                      className="library-book"
                      data-press="low-thumps"
                      href={'/library/' + item.slug}
                      tabIndex={at === out ? 0 : -1}
                      aria-label={`${item.title}, by ${item.author}`}
                      onClick={(event) => { if (at !== out) { event.preventDefault(); go(at); } }}
                    >
                      <span className="library-turn"><Book3D book={item} near={Math.abs(at - current) <= 2} /></span>
                    </a>
                  </div>
                </li>
              );
            })}
            <li className="library-bookend is-end" aria-hidden="true" />
            <li className="library-plant" aria-hidden="true">
              <svg viewBox="0 0 60 90"><path d="M30 52 C18 40 8 38 4 26 C16 26 26 34 30 46 C30 30 24 18 26 4 C36 16 36 32 32 48 C38 36 48 30 58 30 C54 42 42 46 32 54" fill="#3f7a4a" /><path d="M30 52 C24 44 18 42 12 36" stroke="#2c5a35" strokeWidth="2" fill="none" /><path d="M14 56 H46 L42 88 H18 Z" fill="#b8643a" /><path d="M12 52 H48 V58 H12 Z" fill="#9c5230" /></svg>
            </li>
          </ul>
          <span className="library-board" aria-hidden="true" />
        </div>

        {searching && <LibrarySearch books={shelved} shelfOf={shelfLabel} onChoose={(item) => reveal(item.slug)} onClose={() => setSearching(false)} />}

        {panel === 'categories' && (
          <nav className="library-index library-categories" aria-label="Categories">
            <ul>
              {[null, ...categories].map((name) => (
                <li key={name ?? ''}>
                  <button type="button" data-press="hi75-soft" aria-current={group === name || undefined} disabled={!many(filter, name)} onClick={() => choose(filter, name)}>
                    <span className="library-index-title" dir="auto">{name ?? 'Every category'}</span>
                    <span className="library-index-n">{many(filter, name)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {panel === 'index' && (
          <nav className="library-index" aria-label="All the books">
            <ol>
              {order.map((item, k) => (
                <li key={item.slug}>
                  <button type="button" data-press="hi75-soft" aria-current={k === current || undefined} onPointerEnter={() => { if (item.cover) new Image().src = item.cover; }} onClick={() => { setPanel(null); go(k); }}>
                    <span className="library-index-n">{two(k + 1)}</span>
                    <span className="library-index-title" dir="auto" lang={langOf(item.title)}>{item.title}</span>
                    <span className="library-index-shelf">{shelfLabel(item)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="library-dust" ref={dust} aria-hidden="true" />
        <nav className="library-views" aria-label="Shelves">
          {shelves.map((item) => {
            const total = many(item.id, group);
            return (
              <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => choose(filter === item.id ? null : item.id, group)} data-press="hi75-soft">
                {item.button} <span className="library-views-count">{total}</span>
              </button>
            );
          })}
          <span className="library-views-rule" aria-hidden="true" />
          <button type="button" className="library-views-category" data-on={group ? '' : undefined} aria-expanded={panel === 'categories'} aria-label={group ? `Category: ${group}` : 'Category'} onClick={() => setPanel((open) => (open === 'categories' ? null : 'categories'))} data-press="hi75-soft">
            <svg className="library-views-list" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5V5a1 1 0 0 1 1-1h7.5L20 11.5 12.5 19zM8.5 8.5h.01" /></svg>
            <span className="library-views-word">{group ?? 'Category'}</span> <span aria-hidden="true" className="library-views-caret" />
          </button>
          <button type="button" className="site-search-open" onClick={() => { setPanel(null); setSearching(true); }} data-press="hi75-soft" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /" aria-label="Search books" title={'Search books (' + shortcut + ')'}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
            <kbd aria-hidden="true">{shortcut}</kbd>
          </button>
          <button type="button" aria-expanded={panel === 'index'} onClick={() => setPanel((open) => (open === 'index' ? null : 'index'))} data-press="hi75-soft" disabled={!count}>
            <svg className="library-views-list" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>
            <span className="library-views-word">Index</span> <span aria-hidden="true" className="library-views-caret" />
          </button>
        </nav>
      </div>
    </div>
  );
}
