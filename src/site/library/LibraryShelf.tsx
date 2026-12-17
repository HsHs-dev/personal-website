import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { BookStatus } from '../../content/house';
import { Book3D } from './Book3D';
import { inkOn, isRtl, shelved, shelves, spineOf, statusOf, thickness } from './books';
import type { Book } from './books';
import './shelf.css';

const shelfLabel = (book: Book) => shelves.find((shelf) => shelf.status === statusOf(book))!.label;
const two = (n: number) => String(n).padStart(2, '0');
/** How much scrolling a book takes: a screen and a half and a bit, so it never rushes past. */
const STEP = 1.6;
const stepPx = () => window.innerHeight * STEP;
const ease = (t: number) => t * t * (3 - 2 * t);
/** How far out of the shelf the book at `at` (in the scroll order) is when the scroll stands at `p`: all the
 *  way out around its own step, back in by the halfway point to the next, so only one is ever out. */
const outness = (at: number, p: number) => ease(Math.min(1, Math.max(0, (0.5 - Math.abs(p - at)) / 0.32)));

/**
 * The Library: one long shelf with every book standing on it, spine out. Scrolling draws a book out of
 * its place: it comes towards you, turns to show its cover and floats in front of the shelf with its
 * details beside it; scroll on and it slides back into its gap as the next one comes out (after the A24
 * film library, on a real shelf). The shelf moves along as you go. Read, Reading and Want to read pick
 * which books come out (the others stay, dimmed); the index jumps to any of them.
 */
export function LibraryShelf() {
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const slots = useRef<(HTMLLIElement | null)[]>([]);
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const [current, setCurrent] = useState(0);
  const [indexOpen, setIndexOpen] = useState(false);
  // The books that come out, in order, as positions on the shelf.
  const order = shelved.map((book, at) => ({ book, at })).filter(({ book }) => !filter || statusOf(book) === filter);
  const count = order.length;
  const book = order[current]?.book;
  const shelf = shelves.find((item) => item.status === filter);

  // Changing the shelf keeps the same book out when it is on the new shelf (and going back to all).
  const keep = useRef<string | null | undefined>(undefined);
  const choose = (status: BookStatus) => {
    keep.current = book?.slug ?? null;
    setFilter((now) => (now === status ? null : status));
    setIndexOpen(false);
  };
  useLayoutEffect(() => {
    const node = track.current;
    if (!node || keep.current === undefined) return;
    const at = Math.max(0, order.findIndex((item) => item.book.slug === keep.current));
    keep.current = undefined;
    setCurrent(at);
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY + at * stepPx(), behavior: 'auto' });
  // Only when the shelf changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  // Every frame the page scrolls: move the shelf along, and draw out (or put back) the books.
  useEffect(() => {
    const node = track.current!, view = stage.current!, line = row.current!;
    let frame = 0, shown = -1, last = 0;
    // The books follow the scroll with a little lag, eased, so even a quick flick of the wheel draws a book
    // out at a calm pace instead of snapping it there (none with reduced motion).
    const calm = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let p = -1;
    let measured: { centers: number[]; width: number; inner: number; stageW: number; stageH: number; shelfTop: number } | null = null;
    const measure = () => {
      const centers = slots.current.map((slot) => (slot ? slot.offsetLeft + slot.offsetWidth / 2 : 0));
      measured = { centers, width: line.scrollWidth, inner: line.parentElement!.clientWidth, stageW: view.clientWidth, stageH: view.clientHeight, shelfTop: line.parentElement!.offsetTop };
    };
    const update = (now = performance.now()) => {
      frame = 0;
      if (!measured) measure();
      const m = measured!;
      const target = Math.min(Math.max(0, count - 1), Math.max(0, -node.getBoundingClientRect().top / stepPx()));
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1;
      last = now;
      p = p < 0 || !calm ? target : p + (target - p) * (1 - Math.exp(-dt * 3.2));
      if (Math.abs(target - p) < 0.0008) p = target;
      else frame = requestAnimationFrame(update);
      // The shelf slides so the book being drawn out is in view (when the shelf is wider than the room).
      const i0 = Math.floor(p), f = p - i0;
      const centerOf = (k: number) => m.centers[order[Math.min(count - 1, k)]?.at ?? 0] ?? 0;
      const focus = count ? centerOf(i0) + (centerOf(i0 + 1) - centerOf(i0)) * f : m.width / 2;
      const pan = m.width <= m.inner ? (m.inner - m.width) / 2 : Math.min(0, Math.max(m.inner - m.width, m.inner / 2 - focus));
      line.style.transform = `translateX(${pan.toFixed(1)}px)`;
      // Where a book goes when it is out: in front of the shelf, right of the middle, at eye height.
      const wide = m.stageW > 760;
      const targetX = m.stageW * (wide ? 0.6 : 0.5), targetY = m.stageH * (wide ? 0.45 : 0.53), lift = wide ? 440 : 280;
      const left = line.parentElement!.offsetLeft;
      order.forEach(({ at }, k) => {
        const slot = slots.current[at];
        if (!slot) return;
        const t = outness(k, p);
        const pose = slot.firstElementChild as HTMLElement;
        if (t <= 0.001) { if (pose.dataset.out) { pose.style.transform = ''; delete pose.dataset.out; slot.classList.remove('is-out'); } return; }
        pose.dataset.out = '1';
        // Right-to-left books turn the other way: their spine is on the right.
        const turn = slot.dataset.rtl ? -1 : 1;
        slot.classList.toggle('is-out', t > 0.5);
        const x = (targetX - (left + pan + m.centers[at])) * t;
        const y = (targetY - (m.shelfTop + slot.offsetTop + slot.offsetHeight / 2)) * t;
        pose.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, calc(${(t * lift).toFixed(1)}px + var(--w) / -2 * ${(1 - t).toFixed(3)})) rotateX(${(-9 * t).toFixed(2)}deg) rotateY(${(turn * (90 - 64 * t)).toFixed(2)}deg)`;
      });
      const nearest = Math.round(p);
      if (nearest !== shown) { shown = nearest; setCurrent(nearest); }
    };
    const onScroll = () => { if (!frame) { last = 0; frame = requestAnimationFrame(update); } };
    const onResize = () => { measured = null; onScroll(); };
    // Books not in the current selection rest in their places.
    slots.current.forEach((slot) => { const pose = slot?.firstElementChild as HTMLElement | undefined; if (pose) { pose.style.transform = ''; delete pose.dataset.out; slot!.classList.remove('is-out'); } });
    p = -1;
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    void document.fonts?.ready.then(onResize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); };
  // The order changes only with the filter.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, count]);

  // The book that is out leans a little towards the pointer.
  useEffect(() => {
    const node = stage.current!;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (event: PointerEvent) => {
      node.style.setProperty('--px', ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      node.style.setProperty('--py', ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  const go = (k: number) => {
    const node = track.current;
    if (!node || !count) return;
    const target = Math.min(count - 1, Math.max(0, k));
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY + target * stepPx(), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // The arrow keys step through the books; Escape closes the index.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest?.('input, textarea')) return;
      if (event.key === 'Escape') setIndexOpen(false);
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      go(current + step);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const out = order[current]?.at;
  return (
    <div className="library" style={{ '--count': Math.max(1, count) } as CSSProperties}>
      <div className="library-track" ref={track} key={filter ?? 'all'}>
        {order.map(({ book: item }) => <div key={item.slug} className="library-slot" aria-hidden="true" />)}
      </div>
      <div className="library-stage" ref={stage}>
        <div className="library-room" aria-hidden="true">
          <span className="library-light" />
          <span className="library-lamp"><span className="library-lamp-shade" /></span>
          <span className="library-wainscot" />
        </div>

        <header className="library-details" aria-live="polite">
          <h1 className="library-heading" tabIndex={-1}>Library{shelf && <> · {shelf.button}</>} <span>· {count ? two(current + 1) : '00'} / {two(count)}</span></h1>
          {!count && <p className="library-empty">{shelf?.empty}</p>}
          {book && (
            <div key={book.slug} className="library-card">
              <h2 dir="auto">{book.title}</h2>
              <dl>
                <div><dt>Written by</dt><dd dir="auto">{book.author}</dd></div>
                <div><dt>Shelf</dt><dd>{shelfLabel(book)}</dd></div>
                {book.pages && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
                {book.group && book.group !== 'General' && <div><dt>Group</dt><dd>{book.group}</dd></div>}
              </dl>
              {book.notes && <blockquote dir="auto">“{book.notes}”</blockquote>}
              <a className="library-open" href={'/library/' + book.slug}>Open its page <span aria-hidden="true">→</span></a>
            </div>
          )}
        </header>

        <div className="library-shelf">
          <span className="library-bracket is-left" aria-hidden="true" />
          <span className="library-bracket is-right" aria-hidden="true" />
          <ul className="library-row" ref={row}>
            <li className="library-bookend" aria-hidden="true" />
            {shelved.map((item, at) => {
              const k = order.findIndex((entry) => entry.at === at);
              const spine = spineOf(item);
              // A book as wide as its cover says (a square book is square), most about two thirds.
              const style = { '--tn': thickness(item), '--spine': spine, '--ink': inkOn(spine), ...(item.aspect ? { '--w': `calc(var(--h) * ${item.aspect})` } : {}) } as CSSProperties;
              return (
                <li key={item.slug} ref={(node) => { slots.current[at] = node; }} className={(k < 0 ? 'is-away' : '') + (at === out ? ' is-current' : '')} data-rtl={isRtl(item) || undefined} style={style}>
                  <div className="library-pose">
                    <a
                      className="library-book"
                      href={'/library/' + item.slug}
                      tabIndex={at === out ? 0 : -1}
                      aria-label={`${item.title}, by ${item.author}`}
                      onClick={(event) => { if (at !== out) { event.preventDefault(); if (k >= 0) go(k); } }}
                    >
                      <Book3D book={item} />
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

        {indexOpen && (
          <nav className="library-index" aria-label="All the books">
            <ol>
              {order.map(({ book: item }, k) => (
                <li key={item.slug}>
                  <button type="button" aria-current={k === current || undefined} onClick={() => { setIndexOpen(false); go(k); }}>
                    <span className="library-index-n">{two(k + 1)}</span>
                    <span className="library-index-title" dir="auto">{item.title}</span>
                    <span className="library-index-shelf">{shelfLabel(item)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <nav className="library-views" aria-label="Shelves">
          {shelves.map((item) => {
            const total = shelved.filter((other) => statusOf(other) === item.status).length;
            return (
              <button key={item.status} type="button" aria-pressed={filter === item.status} onClick={() => choose(item.status)} data-press="hi75-soft">
                {item.button} <span className="library-views-count">{total}</span>
              </button>
            );
          })}
          <span className="library-views-rule" aria-hidden="true" />
          <button type="button" aria-expanded={indexOpen} onClick={() => setIndexOpen((open) => !open)} data-press="hi75-soft" disabled={!count}>
            Index <span aria-hidden="true" className="library-views-caret" />
          </button>
        </nav>
      </div>
    </div>
  );
}
