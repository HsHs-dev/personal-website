import { useEffect, useRef, useState } from 'react';
import type { KeepsakeDraft } from '../../content/aboutModel';
import { artOf, search, set, spoken, useDrawings } from './drawings';

const SOME = 96;
/** Every drawing there is, by group or by a word, to choose a keepsake from. */
export function DrawingPicker({ onPick, onClose }: { onPick: (keepsake: Omit<KeepsakeDraft, 'label'>) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState('');
  const [group, setGroup] = useState(0);
  const [most, setMost] = useState(SOME);
  const found = search(words, group), shown = found.slice(0, most);
  const failed = useDrawings(shown.map(([what]) => ({ kind: 'name', what })));
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="draw" aria-label="Choose a drawing" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in">
        <header>
          <input className="desk-find" type="search" value={words} onChange={(event) => { setWords(event.target.value); setMost(SOME); }} placeholder="A word, such as camel, or an emoji" aria-label="Find a drawing" autoFocus />
          <button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        {!words.trim() && set && (
          <div className="desk-filters" role="group" aria-label="Kinds of drawings">
            {set.groups.slice(0, -1).map((name, i) => <button key={name} type="button" aria-pressed={group === i} onClick={() => { setGroup(i); setMost(SOME); }}>{name}</button>)}
          </div>
        )}
        {failed ? <p className="desk-empty">The drawings didn’t load. Close this and try again.</p>
          : !set ? <p className="desk-wait">Fetching the drawings…</p>
          : !found.length && <p className="desk-empty">No drawing by that name. The names are plain English words: try a simpler one.</p>}
        <ul className="draw-set">
          {shown.map(([name, emoji]) => (
            <li key={name}>
              <button type="button" aria-label={spoken(name)} title={spoken(name)} onClick={() => { onPick(emoji ? { kind: 'emoji', what: emoji } : { kind: 'name', what: name }); dialog.current?.close(); }}>
                {artOf(name) && <img src={artOf(name)} alt="" width="48" height="48" />}
              </button>
            </li>
          ))}
        </ul>
        {found.length > most && <button type="button" className="desk-plain" onClick={() => setMost(most + SOME)}>Show more ({found.length - most})</button>}
      </div>
    </dialog>
  );
}
