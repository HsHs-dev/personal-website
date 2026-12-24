/* eslint-disable react-refresh/only-export-components -- the handle and what moves it belong together. */
import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

/**
 * A list whose rows are put in order by hand: each has a handle (six dots) to take it by, or to move it with the
 * arrow keys. The row follows the hand, the others make room, and near an edge of the window the page moves
 * along. Nothing changes before it is let go. `count` rows can move; any after those stay where they are.
 */
export function useReorder(count: number, move: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const held = useRef<{ from: number; to: number; y: number; last: number; scroll: number; middles: number[]; room: number; frame: number } | null>(null);
  const rows = () => ([...(list.current?.children ?? [])] as HTMLElement[]).slice(0, count);
  const draw = () => {
    const h = held.current;
    if (!h) return;
    const by = h.last - h.y + window.scrollY - h.scroll, at = h.middles[h.from] + by;
    h.to = h.middles.filter((middle, i) => i !== h.from && middle < at).length;
    rows().forEach((row, i) => { row.style.translate = i === h.from ? `0 ${by}px` : i > h.from && i <= h.to ? `0 ${-h.room}px` : i < h.from && i >= h.to ? `0 ${h.room}px` : ''; });
  };
  const take = (event: ReactPointerEvent<HTMLButtonElement>, from: number) => {
    if (event.button) return;
    const all = rows(), boxes = all.map((row) => row.getBoundingClientRect()), gap = boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { from, to: from, y: event.clientY, last: event.clientY, scroll: window.scrollY, middles: boxes.map(({ top, height }) => top + height / 2), room: boxes[from].height + gap, frame: 0 };
    all[from].dataset.held = '';
    const along = () => {
      const h = held.current;
      if (!h) return;
      const near = h.last < 120 ? h.last - 120 : h.last > innerHeight - 80 ? h.last - innerHeight + 80 : 0;
      if (near) { window.scrollBy({ top: near / 6, behavior: 'instant' }); draw(); }
      h.frame = requestAnimationFrame(along);
    };
    along();
  };
  const drop = (keep: boolean) => {
    const h = held.current;
    if (!h) return;
    held.current = null;
    cancelAnimationFrame(h.frame);
    for (const row of rows()) { row.style.translate = ''; delete row.dataset.held; }
    if (keep && h.to !== h.from) move(h.from, h.to);
  };
  const step = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const to = event.key === 'ArrowUp' ? at - 1 : event.key === 'ArrowDown' ? at + 1 : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : at;
    if (to === at || to < 0 || to >= count) return;
    event.preventDefault();
    const button = event.currentTarget;
    move(at, to);
    requestAnimationFrame(() => button.focus());
  };
  const handle = (at: number) => ({
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => step(event, at), onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => take(event, at),
    onPointerMove: (event: ReactPointerEvent) => { if (held.current) { held.current.last = event.clientY; draw(); } }, onPointerUp: () => drop(true), onPointerCancel: () => drop(false),
  });
  return { list, handle };
}

export function Handle({ name, at, of, ...hand }: { name: string; at: number; of: number } & ReturnType<ReturnType<typeof useReorder>['handle']>) {
  return (
    <button type="button" className="row-handle" aria-label={`Move ${name}, number ${at + 1} of ${of}`} title="Drag it, or use the arrow keys" {...hand}>
      <svg viewBox="0 0 12 20" aria-hidden="true"><path d="M3 4h.01M9 4h.01M3 10h.01M9 10h.01M3 16h.01M9 16h.01" /></svg>
    </button>
  );
}
