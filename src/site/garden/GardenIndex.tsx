import { useState } from 'react';
import { books, garden, now } from '../../content/house';
import { kindNames, kinds, longDate, stageNames } from '../../content/gardenModel';
import type { Kind, Stage } from '../../content/gardenModel';
import { Cover, Plant, SearchButton } from './Plants';
import { useGardenSearch } from './GardenSearch';
import './garden.css';

const shortDate = (date: string) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * The Garden: what it is, what I'm doing now, the notes worth starting with, and everything else by
 * when it was last tended, filtered by stage, kind and topic.
 */
export function GardenIndex({ topic }: { topic?: string }) {
  const [stage, setStage] = useState<Stage | 'all'>('all');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const search = useGardenSearch();
  const selected = garden.topics.find((item) => item.slug === topic);
  const inTopic = selected ? garden.notes.filter((note) => note.topics.some((t) => t.slug === selected.slug)) : garden.notes;
  const shown = inTopic.filter((note) => (stage === 'all' || note.stage === stage) && (kind === 'all' || note.kind === kind));
  const featured = selected ? [] : garden.notes.filter((note) => note.featured).slice(0, 2);
  const seedlings = garden.notes.filter((note) => note.stage === 'seedling').length;
  const reading = books.filter((book) => book.status === 'reading');
  const month = now.updated ? new Date(now.updated + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : undefined;

  return (
    <div className="garden">
      <header className="garden-head">
        <div className="garden-intro">
          <p className="garden-eyebrow">{selected ? <a href="/garden">The Garden</a> : '04 · Growing thoughts'}</p>
          <h1 tabIndex={-1}>{selected ? selected.name : 'The Garden'}</h1>
          <p className="garden-lead">
            {selected
              ? 'Notes on ' + selected.name + ', from rough seedlings to evergreens.'
              : 'Notes I’m growing in public. Some are seedlings, a few have grown into evergreens. Wander, follow the links, and come back later: things change here.'}
          </p>
          <p className="garden-stats">
            <span><strong>{inTopic.length}</strong> {inTopic.length === 1 ? 'note' : 'notes'}</span>
            {!selected && seedlings > 0 && <span><strong>{seedlings}</strong> {seedlings === 1 ? 'seedling' : 'seedlings'} sprouting</span>}
            {garden.notes[0] && <span>last tended <strong>{longDate(garden.notes[0].tended).replace(/ \d{4}$/, '')}</strong></span>}
            <a href="/garden/follow">Follow by RSS</a>
          </p>
        </div>
        {!selected && (reading.length > 0 || now.items.length > 0) && (
          <aside className="garden-now" aria-label="What I’m doing now">
            <p className="garden-now-title">Now{month && <> · {month}</>}</p>
            <dl>
              {reading.slice(0, 2).map((book, i) => (
                <div key={book.slug}><dt>{i === 0 ? 'Reading' : ''}</dt><dd><a href={'/library/' + book.slug} dir="auto" className={/[\u0600-\u06FF]/.test(book.title) ? 'is-arabic' : undefined}>{book.title}</a></dd></div>
              ))}
              {now.items.map((item) => <div key={item.label}><dt>{item.label}</dt><dd dir="auto">{item.text}</dd></div>)}
            </dl>
          </aside>
        )}
      </header>

      <nav className="garden-filters" aria-label="Filter notes">
        <SearchButton onOpen={search.open} />
        <div role="group" aria-label="Growth stage">
          {(['all', 'seedling', 'budding', 'evergreen'] as const).map((id) => (
            <button key={id} type="button" className="garden-chip" aria-pressed={stage === id} onClick={() => setStage(id)} data-press="hi75-soft">
              {id !== 'all' && <Plant stage={id} size={16} />}
              {id === 'all' ? 'All stages' : stageNames[id] === 'Budding' ? 'Budding' : stageNames[id] + 's'}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Kind of note">
          {(['all', ...kinds] as const).map((id) => (
            <button key={id} type="button" className="garden-chip" aria-pressed={kind === id} onClick={() => setKind(id)} data-press="hi75-soft">
              {id === 'all' ? 'Everything' : kindNames[id][1]}
            </button>
          ))}
        </div>
        {garden.topics.length > 0 && (
          <div className="garden-topics" aria-label="Topics">
            {garden.topics.map((t) => (
              <a key={t.slug} data-press="hi75-soft" href={t.slug === selected?.slug ? '/garden' : '/garden/topics/' + t.slug} aria-current={t.slug === selected?.slug ? 'page' : undefined}>{t.name}</a>
            ))}
          </div>
        )}
      </nav>

      {featured.length > 0 && stage === 'all' && kind === 'all' && (
        <section className="garden-featured" aria-label="Start here">
          {featured.map((note) => (
            <a key={note.slug} className="garden-card" href={'/garden/' + note.slug}>
              <span className="garden-card-art"><Cover note={note} /></span>
              <span className="garden-card-body">
                <span className="garden-meta"><Plant stage={note.stage} size={18} />{stageNames[note.stage]} · {kindNames[note.kind][0]}{note.topics.length > 0 && ' · ' + note.topics.map((t) => t.name).join(', ')}</span>
                <span className="garden-card-title" dir="auto">{note.title}</span>
                {note.summary && <span className="garden-card-summary" dir="auto">{note.summary}</span>}
              </span>
            </a>
          ))}
        </section>
      )}

      <section className="garden-list" aria-labelledby="garden-tended">
        <div className="garden-list-head">
          <h2 id="garden-tended">Recently tended</h2>
          <p aria-live="polite">{shown.length === inTopic.length ? 'all ' + shown.length : shown.length + ' of ' + inTopic.length}</p>
        </div>
        {shown.length === 0 ? (
          <p className="garden-empty">Nothing growing here yet.</p>
        ) : (
          <ul>
            {shown.map((note) => (
              <li key={note.slug}>
                <a href={'/garden/' + note.slug}>
                  <span className={'garden-pot is-' + note.stage} role="img" aria-label={stageNames[note.stage]}><Plant stage={note.stage} /></span>
                  <span className="garden-row-text">
                    <span className="garden-row-title" dir="auto">{note.title}</span>
                    <span className="garden-row-line" dir="auto">{[note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="garden-row-kind">{kindNames[note.kind][0]}</span>
                  <span className="garden-row-date">{note.tended === note.planted ? 'planted' : 'tended'} {shortDate(note.tended)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      {search.dialog}
    </div>
  );
}

