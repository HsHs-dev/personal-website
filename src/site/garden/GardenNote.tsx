import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { garden as here } from '../../content/house';
import { longDate, USUAL_ICONS, type Garden, type GardenNote as Note } from '../../content/gardenModel';
import type { Inline } from '../../content/markdown';
import { Markdown } from '../Markdown';
import type { Links } from '../Markdown';
import { Contents } from './Contents';
import { BackSign, Cover, Drawing, Plant, Pressed, SearchButton, Stamp, StageKey, Titled } from './Plants';
import { useGardenSearch } from './GardenSearch';
import { WATER_WORDS } from '../../content/water';
import { Watering } from './Watering';
import './garden.css';

/** The words around a link to this note, with the link itself marked. */
function Context({ pieces, target }: { pieces: Inline[]; target: string }) {
  return (
    <>
      {pieces.map((piece, i) => (piece.kind === 'wiki' && piece.target === target ? <mark key={i}>{piece.text}</mark> : piece.text))}
    </>
  );
}

type Peek = { note: Note; x: number; y: number; above: boolean } | null;

/**
 * A note: its stage, kind and topics, when it was planted and last tended, how sure I am, the note
 * itself, how it has grown, and the notes that link to it. Pointing at (or tabbing to) a [[link]]
 * shows a peek at the note it leads to.
 */
export function GardenNote({ note, garden = here }: { note: Note; garden?: Garden }) {
  const { room } = garden, { words } = room, icons = { ...USUAL_ICONS, ...room.icons };
  const [peek, setPeek] = useState<Peek>(null);
  const search = useGardenSearch();
  const links: Links = useMemo(() => ({
    resolve: garden.resolve,
    peek: (target, anchor) => {
      if (!target || !anchor) return setPeek(null);
      const box = anchor.getBoundingClientRect();
      const above = box.bottom + 190 > window.innerHeight;
      setPeek({ note: target, x: Math.min(Math.max(12, box.left), window.innerWidth - 352), y: above ? box.top - 10 : box.bottom + 10, above });
    },
  }), [garden]);
  useEffect(() => {
    if (!peek) return;
    const hide = () => setPeek(null);
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('scroll', hide); window.removeEventListener('keydown', key); };
  }, [peek]);

  const headings = note.blocks.filter((block) => block.kind === 'heading');
  // How it has grown, newest first, ending where it was planted.
  const growth = note.grew.some((entry) => entry.date === note.planted) ? note.grew : [...note.grew, { date: note.planted, stage: undefined, text: 'Planted' }];

  return (
    <article className="garden garden-note" data-paper={note.paper} {...(note.colour && { 'data-tint': '', style: { '--tint': note.colour } as CSSProperties })}>
      <p className="garden-back"><BackSign>{room.title}</BackSign><SearchButton onOpen={search.open} /></p>
      <header className="garden-note-head">
        <p className="garden-note-tags">
          <Stamp stage={note.stage} words />
          <span className="garden-kind">{note.kind.name}</span>
          {note.topics.map((t) => <a key={t.id} href={'/garden/topics/' + t.id}>{t.name}</a>)}
        </p>
        <h1 tabIndex={-1} dir="auto"><Titled note={note} /></h1>
        <p className="garden-dates">
          <span>Planted <time dateTime={note.planted}>{longDate(note.planted)}</time></span>
          {note.tended !== note.planted && <span>Last tended <time dateTime={note.tended}>{longDate(note.tended)}</time></span>}
          <span>{note.minutes} {note.minutes === 1 ? 'minute' : 'minutes'} to read</span>
        </p>
        <Pressed stamps={note.stamps} on={note.slug} />
      </header>
      {note.cover && <figure className="garden-note-cover"><Cover note={note} room={room} /></figure>}

      <div className="garden-note-body">
        {headings.length > 1 && <Contents title={words.inside} headings={headings} />}
        <div className="garden-note-text">
          {note.sure && (
            <aside className="garden-sure" aria-label={words.sure}>
              <p className="garden-hand" dir="auto">{words.sure}</p>
              <p dir="auto">{note.sure}</p>
            </aside>
          )}
          <Markdown blocks={note.blocks} links={links} className="garden-prose" />
        </div>
        <aside className="garden-note-side">
          {(words.water ?? WATER_WORDS.water) && <Watering key={note.slug} note={note.slug} words={{ water: words.water ?? WATER_WORDS.water, watered: words.watered || WATER_WORDS.watered }} live={garden === here} />}
          <section aria-label={words.grown}>
            <p className="garden-side-title"><Drawing of={icons.grown} />{words.grown}</p>
            <ol className="garden-growth">
              {growth.map((entry, i) => (
                <li key={entry.date + i} className={i === 0 ? 'is-latest' : undefined}>
                  <strong><time dateTime={entry.date}>{longDate(entry.date).replace(/ \d{4}$/, '')}</time>{entry.stage && ' · ' + entry.stage.name.toLowerCase()}</strong>
                  <span dir="auto">{entry.text}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-label={words.stages}>
            <p className="garden-side-title"><Drawing of={icons.stages} />{words.stages}</p>
            <StageKey stages={room.stages} now={note.stage} />
          </section>
        </aside>
      </div>

      <section className="garden-backlinks" aria-labelledby="garden-backlinks">
        <h2 id="garden-backlinks"><Drawing of={icons.links} />{words.links}</h2>
        {note.backlinks.length ? (
          <>
            <p className="garden-backlinks-lead">{words.rooted}</p>
            <div className="garden-backlink-cards">
              {note.backlinks.map((link) => (
                <a key={link.slug} href={'/garden/' + link.slug}>
                  <span className="garden-meta"><Plant stage={link.stage} size={16} />{link.kind.name} · {link.stage.name.toLowerCase()}</span>
                  <span className="garden-backlink-title" dir="auto">{link.title}</span>
                  <span className="garden-backlink-context" dir="auto">…<Context pieces={link.context} target={link.target} />{/[.!?…:]$/.test(link.context.map((p) => p.text).join('').trim()) ? '' : '…'}</span>
                </a>
              ))}
            </div>
          </>
        ) : (
          <p className="garden-backlinks-lead">{words.alone}</p>
        )}
      </section>

      {peek && (
        <div className={'garden-peek' + (peek.above ? ' is-above' : '')} role="tooltip" style={{ left: peek.x, top: peek.y }}>
          <span className="garden-meta"><Plant stage={peek.note.stage} size={16} />{peek.note.stage.name} · {peek.note.kind.name}</span>
          <span className="garden-peek-title" dir="auto">{peek.note.title}</span>
          {peek.note.summary && <span className="garden-peek-summary" dir="auto">{peek.note.summary}</span>}
        </div>
      )}
      {search.dialog}
    </article>
  );
}
