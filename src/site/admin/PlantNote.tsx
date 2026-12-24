import { useEffect, useRef, useState } from 'react';
import type { GardenRoom, NoteDraft } from '../../content/gardenModel';
import { Plant } from '../garden/Plants';
import { emptyNote, fromMarkdown } from './noteFiles';

/** A new note: a title and what it is, and it is in the ground. Or a Markdown file from somewhere else, or several. */
export function PlantNote({ room, plant, onClose }: { room: GardenRoom; plant: (notes: NoteDraft[]) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), file = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState((room.kinds.find(({ id }) => id === 'note') ?? room.kinds[0]).id);
  const [stage, setStage] = useState(room.stages[0].id);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const take = async (files: FileList) => plant(await Promise.all([...files].map(async (one) => fromMarkdown(one.name, await one.text(), room))));
  return (
    <dialog ref={dialog} className="draw plant-note" aria-label="Plant a note" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <form className="draw-in room-card" onSubmit={(event) => { event.preventDefault(); plant([emptyNote({ title: title.trim(), kind, stage })]); }}>
        <header><h2>Plant a note</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        <label className="room-label">What is it called? (It can wait.)<input value={title} dir="auto" autoFocus onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="room-label">What kind of note<select value={kind} onChange={(event) => setKind(event.target.value)}>{room.kinds.map(({ id, name, words }) => <option key={id} value={id}>{name}{words && ': ' + words}</option>)}</select></label>
        <div className="room-line note-phases" role="group" aria-label="Its phase">{room.stages.map((one) => <button key={one.id} type="button" className="desk-plain" aria-pressed={stage === one.id} onClick={() => setStage(one.id)}><Plant stage={one} size={18} />{one.name}</button>)}</div>
        <div className="room-line">
          <button type="submit" className="desk-main">Plant it</button>
          <button type="button" className="desk-plain" onClick={() => file.current?.click()}>Open Markdown files</button>
          <input ref={file} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" multiple hidden onChange={(event) => { if (event.target.files?.length) void take(event.target.files); }} />
        </div>
        <p className="desk-hint">A file’s header is read if it has one (Obsidian’s, too); else its first heading is its title. Its pictures have to be put in by hand.</p>
      </form>
    </dialog>
  );
}
