import { useState } from 'react';
import { books as shelves, garden as here, type Book } from '../../content/house';
import { fits, longDate, notesOf, usualIcon, type Fits, type Garden, type GardenNote, type Section } from '../../content/gardenModel';
import { BackSign, Cover, Drawing, Plant, Pot, SearchButton, Titled } from './Plants';
import { Painting } from './Painting';
import { Year } from './Year';
import { useGardenSearch } from './GardenSearch';
import './garden.css';

const shortDate = (date: string) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const Meta = ({ note }: { note: GardenNote }) => <span className="garden-meta"><Plant stage={note.stage} size={18} />{note.stage.name} · {note.kind.name}{note.topics.length > 0 && ' · ' + note.topics.map((t) => t.name).join(', ')}</span>;

/** Notes the way their section shows them: large, with their drawing; as rows; as pots on a shelf; as slips of paper. */
function Notes({ notes, look, garden }: { notes: GardenNote[]; look: Section['look']; garden: Garden }) {
  switch (look) {
    case 'cards': return (
      <div className="garden-featured">
        {notes.map((note) => (
          <a key={note.slug} className="garden-card" href={'/garden/' + note.slug}>
            <span className="garden-card-art"><Cover note={note} room={garden.room} /></span>
            <span className="garden-card-body">
              <Meta note={note} />
              <span className="garden-card-title" dir="auto"><Titled note={note} /></span>
              {note.summary && <span className="garden-card-summary" dir="auto">{note.summary}</span>}
            </span>
          </a>
        ))}
      </div>
    );
    case 'shelf': return (
      <ul className="garden-shelf">
        {notes.map((note) => <li key={note.slug}><a href={'/garden/' + note.slug}><Pot stage={note.stage} size={34} /><span className="garden-shelf-title" dir="auto"><Titled note={note} /></span></a></li>)}
      </ul>
    );
    case 'slips': return (
      <ul className="garden-slips">
        {notes.map((note) => <li key={note.slug}><a href={'/garden/' + note.slug}><Meta note={note} /><span className="garden-slip-title" dir="auto"><Titled note={note} /></span>{note.summary && <span className="garden-slip-line" dir="auto">{note.summary}</span>}</a></li>)}
      </ul>
    );
    default: return (
      <ul>
        {notes.map((note) => (
          <li key={note.slug}>
            <a href={'/garden/' + note.slug}>
              <Pot stage={note.stage} />
              <span className="garden-row-text">
                <span className="garden-row-title" dir="auto"><Titled note={note} /></span>
                <span className="garden-row-line" dir="auto">{[note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="garden-row-kind">{note.kind.name}</span>
              <span className="garden-row-date">{note.tended === note.planted ? 'planted' : 'tended'} {shortDate(note.tended)}</span>
            </a>
          </li>
        ))}
      </ul>
    );
  }
}

/**
 * The Garden: what it is, what I'm doing now, and its sections as content/garden.json lists them. One of them has
 * every note, by when it was last tended; it is what the filters (phase, kind, stamp) and a topic's page show.
 */
export function GardenIndex({ topic, garden = here, books = shelves }: { topic?: string; garden?: Garden; books?: Book[] }) {
  const { room } = garden, { now } = room;
  const [chosen, setChosen] = useState<Fits>({});
  const search = useGardenSearch();
  const selected = garden.topics.find((item) => item.id === topic);
  const inTopic = selected ? garden.notes.filter((note) => fits(note, { topic: selected.id })) : garden.notes;
  const shown = inTopic.filter((note) => fits(note, chosen)), filtered = !!selected || Object.values(chosen).some(Boolean);
  const [youngest] = room.stages, seedlings = garden.notes.filter((note) => note.stage.id === youngest.id).length;
  const reading = books.filter((book) => book.status === now.reading);
  const month = now.updated ? new Date(now.updated + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : undefined;
  const pressed = room.stamps.filter(({ id }) => garden.notes.some((note) => fits(note, { stamp: id })));
  const choose = (key: keyof Fits, id?: string) => setChosen({ ...chosen, [key]: id });
  /** What the chosen phase, kind or stamp means. */
  const meaning = [room.kinds.find(({ id }) => id === chosen.kind)?.words, room.stages.find(({ id }) => id === chosen.stage)?.words, room.stamps.find(({ id }) => id === chosen.stamp)?.means].filter(Boolean).join(' · ');

  /** The year's bed, when it comes first, is above the filters: it has no notes for them to choose from, and it stays when they are used. */
  const first = room.sections[0], above = !selected && first.look === 'year';
  const every = room.sections.find(({ id }) => id === 'all')!;
  const all = (
    <section key="all" className="garden-list" aria-labelledby="garden-tended">
      <div className="garden-list-head">
        <h2 id="garden-tended" dir="auto"><Drawing of={every.icon ?? usualIcon(every, 0)} />{every.name}</h2>
        <p aria-live="polite">{shown.length === inTopic.length ? 'all ' + shown.length : shown.length + ' of ' + inTopic.length}</p>
      </div>
      {every.line && !filtered && <p className="garden-section-line" dir="auto">{every.line}</p>}
      {shown.length === 0 ? <p className="garden-empty">{room.words.empty}</p> : <Notes notes={shown} look={filtered ? 'list' : every.look} garden={garden} />}
    </section>
  );
  return (
    <div className="garden">
      <header className="garden-head">
        <div className="garden-intro">
          {(selected || room.eyebrow) && <p className="garden-eyebrow" dir="auto">{selected ? <BackSign>{room.title}</BackSign> : room.eyebrow}</p>}
          <h1 tabIndex={-1} dir="auto">{selected ? selected.name : room.title}</h1>
          <p className="garden-lead" dir="auto">{selected ? selected.words || `Notes on ${selected.name}, from rough ${youngest.many.toLowerCase()} to ${room.stages.at(-1)!.many.toLowerCase()}.` : room.lead}</p>
          <p className="garden-stats">
            <span><strong>{inTopic.length}</strong> {inTopic.length === 1 ? 'note' : 'notes'}</span>
            {!selected && seedlings > 0 && <span><strong>{seedlings}</strong> {(seedlings === 1 ? youngest.name : youngest.many).toLowerCase()} sprouting</span>}
            {garden.notes[0] && <span>last tended <strong>{longDate(garden.notes[0].tended).replace(/ \d{4}$/, '')}</strong></span>}
          </p>
          <p className="garden-tags">
            <a href="/garden/paintbox" data-press="hi75-soft"><Painting of="palette" /><span>The Paintbox</span></a>
            <a href="/garden/follow" data-press="hi75-soft"><Painting of="letter" /><span>Follow by RSS</span></a>
          </p>
        </div>
        {!selected && (reading.length > 0 || now.items.length > 0) && (
          <aside className="garden-now" aria-label="What I’m doing now">
            <p className="garden-now-title">Now{month && <> · {month}</>}</p>
            <dl>
              {reading.slice(0, 2).map((book, i) => (
                <div key={book.slug}><dt>{i === 0 ? 'Reading' : ''}</dt><dd><a href={'/library/' + book.slug} dir="auto" className={/[\u0600-\u06FF]/.test(book.title) ? 'is-arabic' : undefined}>{book.title}</a></dd></div>
              ))}
              {now.items.map((item, i) => <div key={i}><dt>{item.label}</dt><dd dir="auto">{item.text}</dd></div>)}
            </dl>
            {!!now.letters?.length && <p className="garden-now-more"><a href="/now">More about now</a></p>}
          </aside>
        )}
      </header>

      {above && <Year section={first} icon={usualIcon(first, 0)} notes={garden.notes} />}
      <nav className="garden-filters" aria-label="Filter notes">
        <i className="garden-bed" aria-hidden="true" />
        <SearchButton onOpen={search.open} />
        <div role="group" aria-label="Growth stage">
          <button type="button" className="garden-chip" aria-pressed={!chosen.stage} onClick={() => choose('stage')} data-press="hi75-soft">All stages</button>
          {room.stages.map((stage) => <button key={stage.id} type="button" className="garden-chip" aria-pressed={chosen.stage === stage.id} onClick={() => choose('stage', stage.id)} data-press="hi75-soft"><Plant stage={stage} size={16} />{stage.many}</button>)}
        </div>
        <div role="group" aria-label="Kind of note">
          <button type="button" className="garden-chip" aria-pressed={!chosen.kind} onClick={() => choose('kind')} data-press="hi75-soft">Everything</button>
          {room.kinds.map(({ id, many }) => <button key={id} type="button" className="garden-chip" aria-pressed={chosen.kind === id} onClick={() => choose('kind', id)} data-press="hi75-soft">{many}</button>)}
        </div>
        {pressed.length > 0 && (
          <div role="group" aria-label="Stamps">
            {pressed.map(({ id, words, mark }) => <button key={id} type="button" className="garden-chip" aria-pressed={chosen.stamp === id} onClick={() => choose('stamp', chosen.stamp === id ? undefined : id)} data-press="hi75-soft">{mark && <span aria-hidden="true">{mark}</span>}{words}</button>)}
          </div>
        )}
        {garden.topics.length > 0 && (
          <div className="garden-topics" aria-label="Topics">
            {garden.topics.map((t) => (
              <a key={t.id} data-press="hi75-soft" href={t.id === selected?.id ? '/garden' : '/garden/topics/' + t.id} aria-current={t.id === selected?.id ? 'page' : undefined}>{t.name}</a>
            ))}
          </div>
        )}
        {meaning && <p className="garden-meaning" dir="auto">{meaning}</p>}
      </nav>

      {filtered ? all : room.sections.map((section, i) => {
        if (section.id === 'all') return all;
        if (section.look === 'year') return !(above && i === 0) && <Year key={section.id} section={section} icon={usualIcon(section, i)} notes={garden.notes} />;
        const notes = notesOf(section, garden.notes);
        return notes.length > 0 && (
          <section key={section.id} className="garden-section" aria-label={section.quiet ? section.name : undefined} aria-labelledby={section.quiet ? undefined : 'garden-' + section.id}>
            {!section.quiet && <h2 id={'garden-' + section.id} dir="auto"><Drawing of={section.icon ?? usualIcon(section, i)} />{section.name}</h2>}
            {section.line && <p className="garden-section-line" dir="auto">{section.line}</p>}
            {section.look === 'list' ? <div className="garden-list"><Notes notes={notes} look="list" garden={garden} /></div> : <Notes notes={notes} look={section.look} garden={garden} />}
          </section>
        );
      })}
      {search.dialog}
    </div>
  );
}
