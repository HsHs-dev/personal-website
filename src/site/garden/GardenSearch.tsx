import { clickSound } from '../sound';
import { useEffect, useState } from 'react';
import { garden } from '../../content/house';
import { kindNames, stageNames } from '../../content/gardenModel';
import type { GardenNote } from '../../content/gardenModel';
import { plainText } from '../../content/markdown';
import { searcher } from '../search/search';
import { SearchDialog } from '../search/SearchDialog';
import { Plant } from './Plants';

/** Every note, by its title, then its topics and summary, then every word in it. */
const search = searcher<GardenNote>(garden.notes.map((note) => ({
  item: note,
  title: note.title,
  sub: [note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · '),
  other: kindNames[note.kind][0] + ' ' + note.stage + ' ' + plainText(note.blocks),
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
        thumb: <span className={'garden-pot is-' + note.stage} aria-label={stageNames[note.stage]} role="img"><Plant stage={note.stage} size={18} /></span>,
        title: note.title,
        sub: [note.topics.map((t) => t.name).join(', '), note.summary].filter(Boolean).join(' · '),
        side: kindNames[note.kind][0],
      })}
    />
  ) : null;
  return { open: () => setSearching(true), dialog };
}

