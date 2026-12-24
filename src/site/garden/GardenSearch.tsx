import { clickSound } from '../sound';
import { useEffect, useState } from 'react';
import { garden } from '../../content/house';
import type { GardenNote } from '../../content/gardenModel';
import { plainText } from '../../content/markdown';
import { searcher } from '../search/search';
import { SearchDialog } from '../search/SearchDialog';
import { Pot } from './Plants';

/** Every note, by its title, then its topics and summary, then every word in it. */
const search = searcher<GardenNote>(garden.notes.map((note) => ({
  item: note,
  title: note.title,
  sub: [note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · '),
  other: [note.kind.name, note.stage.name, ...note.stamps.map((stamp) => stamp.words), plainText(note.blocks)].join(' '),
})));


/** The Garden's search: Ctrl K (⌘K on a Mac) or /, anywhere in the Garden; either sounds like its button. */
export function useGardenSearch() {
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.('input, textarea, [contenteditable="true"]');
      if ((event.key === 'k' || event.key === 'K') && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        clickSound('hi75-soft');
        setSearching((open) => !open);
      } else if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        clickSound('hi75-soft');
        setSearching(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const dialog = searching ? (
    <SearchDialog<GardenNote>
      label="Search the garden"
      listLabel="Notes"
      placeholder="Search notes, topics, words…"
      run={search}
      total={garden.notes.length}
      keyOf={(note) => note.slug}
      href={(note) => '/garden/' + note.slug}
      onClose={() => setSearching(false)}
      enterSays="to open it"
      row={(note) => ({
        thumb: <Pot stage={note.stage} size={18} />,
        title: note.title,
        sub: [note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · '),
        side: note.kind.name,
      })}
    />
  ) : null;
  return { open: () => setSearching(true), dialog };
}

