import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPage, guestNumber, imageUrl, longDay } from '../../guestbook/api';
import type { PageFull } from '../../guestbook/api';
import { wasHere } from '../../guestbook/doc';
import type { Doc } from '../../guestbook/doc';
import { bounds, drawItems, drawPaper, drawPortraitFrame, paperLook } from '../../guestbook/render';
import type { Pictures } from '../../guestbook/render';

/**
 * One guest's page, the whole of it: drag to move around, scroll or pinch to zoom, and Replay to
 * watch it drawn again. The replay keeps the guest's own pace while drawing but shortens the pauses
 * between strokes (no one wants to watch someone think for forty seconds).
 */
const GAP = 450;

/** The page with its pauses shortened, and how long it then lasts. */
function timeline(doc: Doc) {
  let clock = 0, lastEnd = 0;
  const items = doc.items.map((it) => {
    const length = it.type === 'stroke' ? it.points[it.points.length - 1][3] : 120;
    const start = clock + Math.min(GAP, Math.max(0, it.t - lastEnd));
    lastEnd = it.t + length;
    clock = start + length;
    return { ...it, t: start };
  });
  return { doc: { ...doc, items }, length: clock + 300 };
}

export default function Viewer({ id, replay: startReplay, onClose }: { id: string; replay: boolean; onClose: () => void }) {
  const [page, setPage] = useState<PageFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pictures, setPictures] = useState<Pictures>(new Map());
  const paperCanvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const view = useRef({ scale: 1, x: 0, y: 0 });
  const [time, setTime] = useState(startReplay ? 0 : Infinity);
  const [playing, setPlaying] = useState(startReplay);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    let alive = true;
    getPage(id).then(async (full) => {
      if (!alive) return;
      setPage(full);
      const ids = [...new Set(full.doc.items.flatMap((it) => (it.type === 'image' ? [it.image] : [])))];
      const loaded: Pictures = new Map();
      await Promise.all(ids.map(async (pid) => {
        const img = new Image();
        img.src = imageUrl(pid);
        try { await img.decode(); loaded.set(pid, img); } catch { /* drawn as an empty frame */ }
      }));
      if (alive) setPictures(loaded);
    }).catch((e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [id]);

  const replayed = useMemo(() => (page ? timeline(page.doc) : null), [page]);

  const draw = useCallback(() => {
    const paper = paperCanvas.current, ink = inkCanvas.current, frame = box.current;
    if (!paper || !ink || !frame || !page || !replayed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = frame.clientWidth, h = frame.clientHeight;
    for (const c of [paper, ink]) { if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } }
    const { scale, x, y } = view.current;
    const pc = paper.getContext('2d')!, ic = ink.getContext('2d')!;
    pc.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y);
    drawPaper(pc, page.doc.paper, -x / scale, -y / scale, w / scale, h / scale, scale);
    ic.setTransform(1, 0, 0, 1, 0, 0);
    ic.clearRect(0, 0, ink.width, ink.height);
    ic.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y);
    if (page.doc.frame) drawPortraitFrame(ic);
    drawItems(ic, (time === Infinity ? page.doc : replayed.doc).items, pictures, time);
  }, [page, replayed, pictures, time]);

  const fit = useCallback(() => {
    const frame = box.current;
    if (!frame || !page) return;
    const b = bounds(page.doc);
    const w = frame.clientWidth, h = frame.clientHeight;
    const scale = Math.min((w * 0.86) / b.w, (h * 0.86) / b.h, 3);
    view.current = { scale, x: w / 2 - (b.x + b.w / 2) * scale, y: h / 2 - (b.y + b.h / 2) * scale };
    draw();
  }, [page, draw]);

  useEffect(() => { fit(); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { draw(); }, [draw]);
  useEffect(() => {
    const resize = new ResizeObserver(() => draw());
    if (box.current) resize.observe(box.current);
    return () => resize.disconnect();
  }, [draw]);

  // Replay: the clock runs at the chosen speed; it stops at the end.
  useEffect(() => {
    if (!playing || !replayed) return;
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) * speed; last = now;
      setTime((t) => {
        const next = (t === Infinity ? 0 : t) + dt;
        if (next >= replayed.length) { setPlaying(false); return Infinity; }
        return next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, replayed, speed]);

  // Dragging, wheel and pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const zoomAt = (factor: number, cx: number, cy: number) => {
    const v = view.current;
    const scale = Math.min(12, Math.max(0.05, v.scale * factor));
    const k = scale / v.scale;
    view.current = { scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    draw();
  };
  const onWheel = (event: React.WheelEvent) => {
    const r = box.current!.getBoundingClientRect();
    zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX - r.left, event.clientY - r.top);
  };
  const onPointerDown = (event: React.PointerEvent) => {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), scale: view.current.scale };
    }
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, now);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const r = box.current!.getBoundingClientRect();
      const target = pinch.current.scale * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.distance);
      zoomAt(target / view.current.scale, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    view.current = { ...view.current, x: view.current.x + now.x - before.x, y: view.current.y + now.y - before.y };
    draw();
  };
  const onPointerUp = (event: React.PointerEvent) => { pointers.current.delete(event.pointerId); if (pointers.current.size < 2) pinch.current = null; };

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      // Space is the replay's, but on a button it presses the button.
      if (event.key === ' ' && replayed && !(event.target as Element | null)?.closest?.('button')) { event.preventDefault(); if (time === Infinity) setTime(0); setPlaying((p) => !p); }
      if (event.key === '+' || event.key === '=') { const r = box.current!.getBoundingClientRect(); zoomAt(1.25, r.width / 2, r.height / 2); }
      if (event.key === '-') { const r = box.current!.getBoundingClientRect(); zoomAt(0.8, r.width / 2, r.height / 2); }
      if (event.key === '0') fit();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // A native modal dialog sits in the browser's top layer, above the house controls (door, sound,
  // lamp chain) whatever the page's stacking, and makes everything behind it unreachable.
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    d.showModal();
    // The page itself, not its first button (the close button), which Space would press.
    d.focus();
    return () => { if (d.open) d.close(); trigger?.focus(); };
  }, []);

  const dark = page?.doc.paper === 'black';
  const centre = () => { const r = box.current!.getBoundingClientRect(); return [r.width / 2, r.height / 2] as const; };

  return (
    <dialog ref={dialog} tabIndex={-1} className="gb-viewer" onCancel={(event) => event.preventDefault()} aria-label={page ? wasHere(page.name) : 'A page of the guest book'} data-dark={dark || undefined} style={{ background: page ? paperLook[page.doc.paper].background : undefined }}>
      <header className="gb-viewer-bar">
        <div>
          <h2 className="gb-hand" dir="auto">{page ? wasHere(page.name) : error ?? 'Opening the page…'}</h2>
          {page && <p>Guest {guestNumber(page.number)} · {longDay(page.created)}</p>}
        </div>
        <button type="button" className="gb-viewer-close" onClick={onClose} aria-label="Close the page">✕</button>
      </header>
      <div className="gb-viewer-canvas" ref={box} onWheel={onWheel} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <canvas ref={paperCanvas} aria-hidden="true" />
        <canvas ref={inkCanvas} role="img" aria-label={page ? `${page.name}’s drawing` : ''} />
      </div>
      {page && replayed && (
        <footer className="gb-viewer-tools">
          <button type="button" onClick={() => { if (time === Infinity) setTime(0); setPlaying((p) => !p); }} aria-keyshortcuts="Space">{playing ? '❚❚ Pause' : '▶ Replay'}</button>
          <input type="range" min={0} max={Math.round(replayed.length)} step={10} value={time === Infinity ? Math.round(replayed.length) : Math.round(time)} aria-label="Replay position"
            onChange={(event) => { setPlaying(false); const v = Number(event.target.value); setTime(v >= replayed.length - 10 ? Infinity : v); }} />
          <button type="button" onClick={() => setSpeed((s) => (s >= 4 ? 1 : s * 2))} aria-label={`Replay speed: ${speed} times`}>{speed}×</button>
          <span className="gb-viewer-zoom">
            <button type="button" onClick={() => zoomAt(0.8, ...centre())} aria-label="Zoom out">−</button>
            <button type="button" onClick={fit}>Fit</button>
            <button type="button" onClick={() => zoomAt(1.25, ...centre())} aria-label="Zoom in">+</button>
          </span>
        </footer>
      )}
    </dialog>
  );
}
