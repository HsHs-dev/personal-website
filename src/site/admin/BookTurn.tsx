import { useRef, useState, type CSSProperties } from 'react';
import type { Book } from '../../content/house';
import { Book3D } from '../library/Book3D';
import { inkOn, isRtl, spineOf, thickness } from '../library/books';

/** The book itself, as it stands in the Library, to turn in the hand: its cover, its spine, its back. */
export function BookTurn({ book }: { book: Book }) {
  // (An Arabic book has its spine on the right: it is turned the other way.)
  const way = isRtl(book) ? -1 : 1, spine = spineOf(book);
  const [turn, setTurn] = useState(28);
  const [held, setHeld] = useState(false);
  const from = useRef({ x: 0, turn: 0 });
  const nearest = ((turn % 360) + 360) % 360, sides = [['Cover', 28], ['Spine', 90], ['Back', 180]] as const;
  // (On the stage only: the lettering's colour is the spine's, not that of the buttons under it.)
  const style = { '--turn': turn * way + 'deg', '--aspect': book.aspect ?? 0.68, '--t': thickness(book) * 1.25 + 'px', '--spine': spine, '--ink': inkOn(spine) } as CSSProperties;
  return (
    <div className="book-turn" data-held={held || undefined}>
      <div
        className="book-turn-stage" title="Drag to turn it" style={style}
        onPointerDown={(event) => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); from.current = { x: event.clientX, turn }; setHeld(true); }}
        onPointerMove={(event) => { if (held) setTurn(from.current.turn + (event.clientX - from.current.x) * 0.8 * way); }}
        onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)}
      >
        <div className="book-turn-in"><Book3D book={book} near /></div>
      </div>
      <div className="desk-filters" role="group" aria-label="Turn the book">
        {sides.map(([name, to]) => <button key={name} type="button" aria-pressed={Math.abs(nearest - to) < 24} onClick={() => setTurn(to)}>{name}</button>)}
      </div>
    </div>
  );
}
