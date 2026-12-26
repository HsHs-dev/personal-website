import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Desk, OnDesk } from '../../content/hallModel';
import { theDesk } from './theDesk';
import { DeskDrawing } from './DeskDrawing';
import './uses.css';

/** Where each thing's words stand on the drawing: over its middle, in hundredths of the drawing's width and height. */
const OVER: Record<OnDesk, [x: number, y: number]> = { screen: [50, 34], keyboard: [50, 57], laptop: [17, 57], controller: [15, 58], note: [68, 49], earphones: [27, 49], glasses: [66, 80], drink: [53, 77], cloth: [82, 74] };

/** My desk, at /uses (content/hall.json, `desk`): a drawing to look around on, and everything on it in words under it. */
export function Uses({ desk = theDesk }: { desk?: Desk }) {
  const [on, setOn] = useState<OnDesk | null>(null), [kept, setKept] = useState(false), view = useRef<HTMLDivElement>(null), [slides, setSlides] = useState(false);
  const has = (id: OnDesk) => desk.things.some((thing) => thing.id === id), shown = desk.things.find(({ id }) => id === on);
  const choose = (id: OnDesk | null, how: 'point' | 'press') => {
    // What was pressed stays until something else is, or the desk is left alone.
    if (how === 'press') { const again = kept && on === id; setOn(again ? null : id); setKept(!again); return; }
    if (id) { setOn(id); setKept(false); } else if (!kept) setOn(null);
  };
  // On a phone the desk is wider than the screen: it opens on its middle, and slides.
  useLayoutEffect(() => {
    const el = view.current!, watch = new ResizeObserver(() => setSlides(getComputedStyle(el).overflowX === 'auto' && el.scrollWidth > el.clientWidth + 1));
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const put = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOn(null); setKept(false); } };
    window.addEventListener('keydown', put);
    return () => window.removeEventListener('keydown', put);
  }, []);
  return (
    <article className="uses">
      <div className="uses-room">
        <header className="uses-head"><h1 tabIndex={-1}>{desk.title}</h1>{desk.words && <p>{desk.words}</p>}</header>
        <div ref={view} className="desk-view" {...(slides && { tabIndex: 0, role: 'region', 'aria-label': 'A drawing of my desk, wider than the screen' })}>
          <div className="desk-whole">
            <DeskDrawing has={has} on={on} choose={choose} note={desk.note} />
            {shown && <p key={shown.id} className="desk-card" aria-hidden="true" data-side={OVER[shown.id][0] < 24 ? 'left' : OVER[shown.id][0] > 76 ? 'right' : undefined} style={{ left: OVER[shown.id][0] + '%', top: OVER[shown.id][1] + '%' }}><strong>{shown.name}</strong>{shown.text}</p>}
          </div>
        </div>
      </div>
      <div className="uses-words">
        <section aria-label="On the desk">
          <dl className="uses-things">{desk.things.map(({ id, name, text }) => <div key={id} data-on={on === id || undefined} onPointerEnter={() => choose(id, 'point')} onPointerLeave={() => choose(null, 'point')}><dt dir="auto">{name}</dt><dd dir="auto">{text}</dd></div>)}</dl>
        </section>
        {desk.inside.rows.length > 0 && (
          <section className="uses-inside">
            <h2>{desk.inside.title}</h2>
            <dl>{desk.inside.rows.map(({ label, text }, i) => <div key={i}><dt dir="auto">{label}</dt><dd dir="auto">{text}</dd></div>)}</dl>
          </section>
        )}
        <p className="uses-more">How this website itself is made is on <a href="/colophon">the colophon</a>, and what I’m doing at this desk these days is on <a href="/now">my Now page</a>.</p>
      </div>
    </article>
  );
}
