import { useState, type ReactNode } from 'react';
import type { Garden } from '../../content/gardenModel';
import { Plant, Pot } from '../garden/Plants';
import { searcher } from '../search/search';
import { ago } from './desk';

/** The Garden as a list: the last tended first, each note opening into its form. A phase or a word finds the others. */
export function NoteRows({ garden, open, setOpen, wrong, mark, onPlant, rooms, form }: {
  garden: Garden; open: string | null; setOpen: (slug: string | null) => void; wrong: Map<string, string[]>; mark: (slug: string) => string | null; onPlant: () => void;
  /** The windows for the rest of the room, by name. */ rooms: [name: string, open: () => void][]; form: ReactNode;
}) {
  const [words, setWords] = useState('');
  const [stage, setStage] = useState('');
  const some = garden.notes.filter((note) => note.slug === open || !stage || note.stage.id === stage);
  const shown = words.trim() ? searcher(some.map((note) => ({ item: note, title: note.title, sub: note.summary, other: [note.kind.name, note.slug, ...note.topics.map(({ name }) => name), ...note.stamps.map((stamp) => stamp.words)].join(' ') })))(words).map(({ item }) => item) : some;
  return (
    <>
      <div className="room-line books-top">
        <button type="button" className="desk-main" onClick={onPlant}>Plant a note</button>
        <input className="desk-find" type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder="Find a note" aria-label="Find a note" />
      </div>
      <div className="room-line" role="group" aria-label="The room">{rooms.map(([name, show]) => <button key={name} type="button" className="desk-plain" onClick={show}>{name}</button>)}</div>
      <div className="desk-filters" role="group" aria-label="Phases">
        <button type="button" aria-pressed={!stage} onClick={() => setStage('')}>All <span>{garden.notes.length}</span></button>
        {garden.room.stages.map((one) => <button key={one.id} type="button" aria-pressed={stage === one.id} onClick={() => setStage(one.id)}><Plant stage={one} size={16} /> {one.many} <span>{garden.notes.filter((note) => note.stage.id === one.id).length}</span></button>)}
      </div>
      {!shown.length && <p className="desk-empty">{words.trim() ? 'No such note. Is it a new one? Plant it.' : 'Nothing here yet.'}</p>}
      <ol className="room-stops books-rows on-paper">
        {shown.map((note) => {
          const isOpen = open === note.slug, said = mark(note.slug);
          return (
            // (The open one keeps its place when it gets another address, and whoever is writing in it, theirs.)
            <li key={isOpen ? ' open' : note.slug} className="room-card" data-open={isOpen || undefined}>
              <h2>
                <button type="button" className="books-one" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : note.slug)}>
                  <Pot stage={note.stage} />
                  <span className="books-name"><b dir="auto">{note.title || 'No title yet'}</b><small dir="auto">{[note.stage.name, note.kind.name, ...note.topics.map(({ name }) => name), ago(Date.parse(note.tended || note.planted))].join(', ')}</small></span>
                  {said && <em>{said}</em>}
                </button>
              </h2>
              {!isOpen && wrong.has(note.slug) && <p className="room-wrong">{wrong.get(note.slug)![0]}</p>}
              {isOpen && form}
            </li>
          );
        })}
      </ol>
    </>
  );
}
