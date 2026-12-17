import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Book3D } from './Book3D';
import { inkOn, shelved, shelves, spineOf, statusOf, thickness } from './books';
import type { Book } from './books';
import { LibraryViews } from './LibraryViews';
import './browse.css';

const shelfLabel = (book: Book) => shelves.find((shelf) => shelf.status === statusOf(book))!.label;
const two = (n: number) => String(n).padStart(2, '0');

/**
 * Where a book is when the visitor has scrolled to `p` (0 = the first book in front, 1 = the second…):
 * the one in front is big in the middle, turned to show its spine and cover; its neighbours wait small
 * and further turned on either side; the rest are out of sight. Pure, so the first render (and the
 * prerendered page) already has every book in place.
 */
function place(index: number, p: number) {
  const d = index - p, a = Math.abs(d), near = Math.min(a, 1), far = Math.max(a - 1, 0);
  const x = Math.sign(d) * (near + far * 0.62);
  return {
    transform: `translate(-50%, -50%) translate(calc(${x.toFixed(4)} * var(--gap)), calc(${(near * 1).toFixed(4)} * var(--drop))) scale(${(1 - near * 0.56 - far * 0.08).toFixed(4)})`,
    pose: `rotateX(-12deg) rotateY(${(26 + Math.max(-1, Math.min(1, d)) * -16).toFixed(2)}deg) rotateZ(${(-2 + near * 3 * Math.sign(d)).toFixed(2)}deg)`,
    opacity: a > 2.35 ? 0 : 1,
    z: 100 - Math.round(a * 10),
  };
}

/**
 * The Library's second view, after the A24 film library: one book at a time, big and turning in the
 * middle of the screen, its details beside it; scrolling (or the arrow keys, or a swipe) brings the
 * next one in from the side. An index lists them all to jump to.
 */
export function LibraryBrowse() {
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const [indexOpen, setIndexOpen] = useState(false);
  const count = shelved.length;
  const book = shelved[current];

  useEffect(() => {
    const node = track.current!;
    let frame = 0, shown = 0;
    const update = () => {
      frame = 0;
      const top = node.getBoundingClientRect().top;
      const p = Math.min(count - 1, Math.max(0, -top / window.innerHeight));
      items.current.forEach((item, index) => {
        if (!item) return;
        const at = place(index, p);
        item.style.transform = at.transform;
        item.style.opacity = String(at.opacity);
        item.style.zIndex = String(at.z);
        item.style.visibility = at.opacity ? 'visible' : 'hidden';
        (item.firstElementChild as HTMLElement).style.transform = at.pose;
      });
      const nearest = Math.round(p);
      if (nearest !== shown) { shown = nearest; setCurrent(nearest); }
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [count]);

  // The book in front leans a little towards the pointer.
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

  const go = (index: number) => {
    const node = track.current;
    if (!node) return;
    const target = Math.min(count - 1, Math.max(0, index));
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY + target * window.innerHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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

  return (
    <div className="browse" style={{ '--count': count } as CSSProperties}>
      <div className="browse-track" ref={track}>
        {shelved.map((item) => <div key={item.slug} className="browse-slot" aria-hidden="true" />)}
      </div>
      <div className="browse-stage" ref={stage}>
        <header className="browse-details" aria-live="polite">
          <h1 className="browse-room">Library <span>· {two(current + 1)} / {two(count)}</span></h1>
          {book && (
            <div key={book.slug} className="browse-card">
              <h2 dir="auto">{book.title}</h2>
              <dl>
                <div><dt>Written by</dt><dd dir="auto">{book.author}</dd></div>
                <div><dt>Shelf</dt><dd>{shelfLabel(book)}</dd></div>
                {book.pages && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
                {book.group && book.group !== 'General' && <div><dt>Group</dt><dd>{book.group}</dd></div>}
              </dl>
              {book.notes && <blockquote dir="auto">“{book.notes}”</blockquote>}
              <a className="browse-open" href={'/library/' + book.slug}>Open its page <span aria-hidden="true">→</span></a>
            </div>
          )}
        </header>

        <ul className="browse-books">
          {shelved.map((item, index) => {
            const at = place(index, 0);
            const spine = spineOf(item);
            const style = { transform: at.transform, opacity: at.opacity, zIndex: at.z, visibility: at.opacity ? 'visible' : 'hidden', '--tn': thickness(item), '--spine': spine, '--ink': inkOn(spine) } as CSSProperties;
            return (
              <li key={item.slug} ref={(node) => { items.current[index] = node; }} className={index === current ? 'is-current' : undefined} style={style}>
                <div className="browse-pose" style={{ transform: at.pose }}>
                  <a
                    className="browse-book"
                    href={'/library/' + item.slug}
                    tabIndex={index === current ? 0 : -1}
                    aria-label={`${item.title}, by ${item.author}`}
                    onClick={(event) => { if (index !== current) { event.preventDefault(); go(index); } }}
                  >
                    <Book3D book={item} />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>

        {indexOpen && (
          <nav className="browse-index" aria-label="All the books">
            <ol>
              {shelved.map((item, index) => (
                <li key={item.slug}>
                  <button type="button" aria-current={index === current || undefined} onClick={() => { setIndexOpen(false); go(index); }}>
                    <span className="browse-index-n">{two(index + 1)}</span>
                    <span className="browse-index-title" dir="auto">{item.title}</span>
                    <span className="browse-index-shelf">{shelfLabel(item)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <LibraryViews view="browse" index={{ open: indexOpen, toggle: () => setIndexOpen((open) => !open) }} />
      </div>
    </div>
  );
}
