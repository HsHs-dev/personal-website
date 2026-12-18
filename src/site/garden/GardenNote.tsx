import { useEffect, useMemo, useState } from 'react';
import { garden } from '../../content/house';
import { kindNames, longDate, stageNames } from '../../content/gardenModel';
import type { GardenNote as Note } from '../../content/gardenModel';
import type { Inline } from '../../content/markdown';
import { Markdown } from '../Markdown';
import type { Links } from '../Markdown';
import { Cover, Plant, SearchButton, Stamp, StageKey } from './Plants';
import { useGardenSearch } from './GardenSearch';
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
export function GardenNote({ note }: { note: Note }) {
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
  }), []);
  useEffect(() => {
    if (!peek) return;
    const hide = () => setPeek(null);
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('scroll', hide); window.removeEventListener('keydown', key); };
  }, [peek]);

  const headings = note.blocks.filter((block) => block.kind === 'heading' && block.level === 2);
  // How it has grown, newest first, ending where it was planted.
  const growth = note.grew.some((entry) => entry.date === note.planted) ? note.grew : [...note.grew, { date: note.planted, stage: undefined, text: 'Planted' }];

  return (
    <article className="garden garden-note">
      <p className="garden-back"><a href="/garden">← The Garden</a><SearchButton onOpen={search.open} /></p>
      <header className="garden-note-head">
        <p className="garden-note-tags">
          <Stamp stage={note.stage} words />
          <span className="garden-kind">{kindNames[note.kind][0]}</span>
          {note.topics.map((t) => <a key={t.slug} href={'/garden/topics/' + t.slug}>{t.name}</a>)}
        </p>
        <h1 tabIndex={-1} dir="auto">{note.title}</h1>
        <p className="garden-dates">
          <span>Planted <time dateTime={note.planted}>{longDate(note.planted)}</time></span>
          {note.tended !== note.planted && <span>Last tended <time dateTime={note.tended}>{longDate(note.tended)}</time></span>}
          <span>{note.minutes} {note.minutes === 1 ? 'minute' : 'minutes'} to read</span>
        </p>
      </header>
      {note.cover && <figure className="garden-note-cover"><Cover note={note} /></figure>}

      <div className="garden-note-body">
        <div className="garden-note-text">
          {note.sure && (
            <aside className="garden-sure" aria-label="How sure I am">
              <p className="garden-hand">How sure I am</p>
              <p dir="auto">{note.sure}</p>
            </aside>
          )}
          <Markdown blocks={note.blocks} links={links} className="garden-prose" />
        </div>
        <aside className="garden-note-side">
          {headings.length > 1 && (
            <nav aria-label="In this note">
              <p className="garden-side-title">In this note</p>
              <ol className="garden-toc">
                {headings.map((h) => h.kind === 'heading' && <li key={h.id}><a href={'#' + h.id} dir="auto">{h.plain}</a></li>)}
              </ol>
            </nav>
          )}
          <section aria-label="How it has grown">
            <p className="garden-side-title">How it has grown</p>
            <ol className="garden-growth">
              {growth.map((entry, i) => (
                <li key={entry.date + i} className={i === 0 ? 'is-latest' : undefined}>
                  <strong><time dateTime={entry.date}>{longDate(entry.date).replace(/ \d{4}$/, '')}</time>{entry.stage && ' · ' + stageNames[entry.stage].toLowerCase()}</strong>
                  <span dir="auto">{entry.text}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="Growth stages">
            <p className="garden-side-title">Growth stages</p>
            <StageKey />
          </section>
        </aside>
      </div>

      <section className="garden-backlinks" aria-labelledby="garden-backlinks">
        <h2 id="garden-backlinks">Notes that link here</h2>
        {note.backlinks.length ? (
          <>
            <p className="garden-backlinks-lead">Where this idea is rooted elsewhere in the garden.</p>
            <div className="garden-backlink-cards">
              {note.backlinks.map((link) => (
                <a key={link.slug} href={'/garden/' + link.slug}>
                  <span className="garden-meta"><Plant stage={link.stage} size={16} />{kindNames[link.kind][0]} · {stageNames[link.stage].toLowerCase()}</span>
                  <span className="garden-backlink-title" dir="auto">{link.title}</span>
                  <span className="garden-backlink-context" dir="auto">…<Context pieces={link.context} target={link.target} />{/[.!?…:]$/.test(link.context.map((p) => p.text).join('').trim()) ? '' : '…'}</span>
                </a>
              ))}
            </div>
          </>
        ) : (
          <p className="garden-backlinks-lead">Nothing links here yet. It’s a young part of the garden.</p>
        )}
      </section>

      {peek && (
        <div className={'garden-peek' + (peek.above ? ' is-above' : '')} role="tooltip" style={{ left: peek.x, top: peek.y }}>
          <span className="garden-meta"><Plant stage={peek.note.stage} size={16} />{stageNames[peek.note.stage]} · {kindNames[peek.note.kind][0]}</span>
          <span className="garden-peek-title" dir="auto">{peek.note.title}</span>
          {peek.note.summary && <span className="garden-peek-summary" dir="auto">{peek.note.summary}</span>}
        </div>
      )}
      {search.dialog}
    </article>
  );
}
