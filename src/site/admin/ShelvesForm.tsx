import { useEffect, useRef } from 'react';
import type { Book } from '../../content/house';
import { addressOf, MOST_SHELVES, type LibraryRoom, type Shelf } from '../../content/libraryModel';

/** The shelves themselves: what they are called, which comes first, a new one, and one less when it is empty. */
export function ShelvesForm({ room, books, change, wrong, onClose }: { room: LibraryRoom; books: Book[]; change: (next: LibraryRoom) => void; wrong: string[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), { shelves } = room;
  useEffect(() => { dialog.current?.showModal(); }, []);
  const put = (next: Shelf[]) => change({ shelves: next, order: Object.fromEntries(next.flatMap(({ id }) => (room.order[id] ? [[id, room.order[id]]] : []))) });
  const set = (i: number, next: Partial<Shelf>) => put(shelves.map((shelf, at) => (at === i ? { ...shelf, ...next } : shelf)));
  const add = () => { const ids = shelves.map(({ id }) => id); let n = shelves.length + 1; while (ids.includes('shelf-' + n)) n++; put([...shelves, { id: addressOf('shelf ' + n), button: 'New shelf', label: 'On the new shelf', empty: 'Nothing here yet.' }]); };
  return (
    <dialog ref={dialog} className="draw" aria-label="The shelves" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in">
        <header><h2>The shelves</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Done</button></header>
        <p className="desk-hint">Their books stand one after the other in the room, in this order. On a phone the buttons share one line, so short names are better.</p>
        <ol className="room-stops">
          {shelves.map((shelf, i) => {
            const count = books.filter(({ status }) => status === shelf.id).length;
            return (
              <li key={shelf.id} className="room-card shelf-one">
                <div className="room-line">
                  <label className="room-label">Its button<input value={shelf.button} dir="auto" maxLength={20} onChange={(event) => set(i, { button: event.target.value })} /></label>
                  <label className="room-label">Said of a book on it<input value={shelf.label} dir="auto" maxLength={40} onChange={(event) => set(i, { label: event.target.value })} /></label>
                </div>
                <label className="room-label">Said when it is empty<input value={shelf.empty} dir="auto" maxLength={80} onChange={(event) => set(i, { empty: event.target.value })} /></label>
                <label className="room-label">On a card beside it, if its name needs explaining<textarea rows={3} value={shelf.about ?? ''} dir="auto" maxLength={260} onChange={(event) => set(i, { about: event.target.value || undefined })} /></label>
                <div className="room-line">
                  <button type="button" className="desk-plain" disabled={i === 0} onClick={() => put(shelves.toSpliced(i, 1).toSpliced(i - 1, 0, shelf))}>Move up</button>
                  <button type="button" className="desk-plain" disabled={i === shelves.length - 1} onClick={() => put(shelves.toSpliced(i, 1).toSpliced(i + 1, 0, shelf))}>Move down</button>
                  {count ? <span className="desk-hint">{count === 1 ? 'One book' : count + ' books'} on it. Only an empty shelf can be deleted.</span> : shelves.length > 1 && <button type="button" className="desk-plain is-danger" onClick={() => put(shelves.toSpliced(i, 1))}>Delete the shelf</button>}
                </div>
              </li>
            );
          })}
        </ol>
        {wrong.length > 0 && <ul className="room-wrong">{wrong.map((words) => <li key={words}>{words}</li>)}</ul>}
        {shelves.length < MOST_SHELVES && <button type="button" className="desk-plain" onClick={add}>Add a shelf</button>}
      </div>
    </dialog>
  );
}
