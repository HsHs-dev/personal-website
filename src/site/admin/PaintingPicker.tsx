import { useEffect, useRef, useState } from 'react';
import { paintingOf } from '../../content/paintbox';
import { PaintingSheets } from '../garden/Paintbox';
import { Painting } from '../garden/Painting';

/** The Paintbox, to choose from. */
export function PaintingPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [words, setWords] = useState('');
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="draw paint-picker" aria-label="Choose an icon" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in">
        <header>
          <input className="desk-find" type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder="A word, such as carrot" aria-label="Find an icon" autoFocus />
          <button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        <PaintingSheets words={words} onPick={({ id }) => { onPick(id); dialog.current?.close(); }} />
      </div>
    </dialog>
  );
}

/** A place that may have an icon: which one it has, and buttons to choose another or none. `usual` is what stands there if nothing is said. */
export function IconChoice({ label, icon, usual, change }: { label: string; icon: string | undefined; usual?: string; change: (icon: string | undefined) => void }) {
  const [choosing, setChoosing] = useState(false), shown = icon ?? usual;
  return (
    <div className="room-line icon-choice" role="group" aria-label={label}>
      <span className="icon-now">{shown && paintingOf(shown) ? <><Painting of={shown} /><span>{paintingOf(shown)!.name}</span></> : 'No icon'}</span>
      <button type="button" className="desk-plain" onClick={() => setChoosing(true)}>{shown ? 'Another icon' : 'Choose an icon'}</button>
      {shown && <button type="button" className="desk-plain" onClick={() => change(usual ? '' : undefined)}>No icon</button>}
      {usual && icon !== undefined && <button type="button" className="desk-link" onClick={() => change(undefined)}>The usual one</button>}
      {choosing && <PaintingPicker onPick={change} onClose={() => setChoosing(false)} />}
    </div>
  );
}
