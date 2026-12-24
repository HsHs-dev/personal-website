import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { writeOutline } from '../../content/aboutModel';
import type { Pen, Stroke } from '../../guestbook/doc';
import { drawItems, forgetStroke } from '../../guestbook/render';
import { tinyPicture } from './drawings';
import { asOutline, iconGround, trimmed } from './pad';

/** The pad is this many units wide and high, however large it is on the screen. */
const SIDE = 400;
const INK = '#25307a';
const COLOURS: [string, string][] = [[INK, 'Ink blue'], ['#d6453a', 'Red'], ['#e27022', 'Orange'], ['#f1b31c', 'Yellow'], ['#5c9e31', 'Green'], ['#61b2e4', 'Sky blue'], ['#a57939', 'Brown'], ['#f6c9a4', 'Skin'], ['#ffffff', 'White']];
const PENS: [Pen, string][] = [['pen', 'Pen'], ['brush', 'Brush'], ['marker', 'Marker'], ['eraser', 'Eraser']];
const SIZES: [number, string][] = [[7, 'Fine'], [14, 'Medium'], [32, 'Thick']];

/**
 * A sheet to draw on: a keepsake of my own (`onPicture` gets it as a small picture), or the outline of a stop
 * (`onOutline` gets its points, and the path's own pen traces it). Or a project's `icon`: a colour, a letter or an
 * emoji on it, and whatever is drawn over them. The guest book's pens, on one small sheet.
 */
export function DrawingPad({ onPicture, icon, onOutline, onClose }: { onPicture?: (data: string) => void; icon?: { colour: string; letter: string; take: (data: string) => void }; onOutline?: (points: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const now = useRef<{ id: number; stroke: Stroke; start: number } | null>(null);
  const [pen, setPen] = useState<Pen>('pen');
  const [colour, setColour] = useState(icon ? '#ffffff' : INK);
  const [size, setSize] = useState(onOutline ? 7 : 14);
  const [trouble, setTrouble] = useState('');
  const [ground, setGround] = useState(icon?.colour ?? '');
  const [letters, setLetters] = useState(icon?.letter ?? '');
  useEffect(() => { dialog.current?.showModal(); }, []);

  const paint = (all: Stroke[]) => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    // On an icon the strokes are a sheet of their own, so that the eraser leaves what is behind them.
    const sheet = icon ? document.createElement('canvas') : c.canvas, on = icon ? sheet.getContext('2d')! : c;
    if (icon) { sheet.width = c.canvas.width; sheet.height = c.canvas.height; }
    on.setTransform(1, 0, 0, 1, 0, 0);
    on.clearRect(0, 0, sheet.width, sheet.height);
    on.scale(sheet.width / SIDE, sheet.height / SIDE);
    drawItems(on, all, new Map());
    if (icon) { iconGround(c, ground, letters.trim()); c.drawImage(sheet, 0, 0); }
  };
  useEffect(() => { paint(strokes); });

  const point = (event: { clientX: number; clientY: number; pointerType: string; pressure: number }, start: number): Stroke['points'][number] => {
    const box = canvas.current!.getBoundingClientRect(), on = (n: number) => Math.round(Math.min(SIDE, Math.max(0, n * SIDE)) * 10) / 10;
    return [on((event.clientX - box.left) / box.width), on((event.clientY - box.top) / box.height), event.pointerType === 'pen' ? Math.max(0.05, event.pressure || 0.5) : 0.5, Math.round(performance.now() - start)];
  };
  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (now.current || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = performance.now();
    now.current = { id: event.pointerId, start, stroke: { type: 'stroke', t: strokes.length, pen, color: colour, size: pen === 'eraser' ? size * 2 : size, points: [point(event, start)] } };
    setTrouble('');
    paint([...strokes, now.current.stroke]);
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const drawing = now.current;
    if (drawing?.id !== event.pointerId) return;
    for (const each of event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent]) drawing.stroke.points.push(point(each, drawing.start));
    forgetStroke(drawing.stroke);
    paint([...strokes, drawing.stroke]);
  };
  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    const drawing = now.current;
    if (drawing?.id !== event.pointerId) return;
    now.current = null;
    setStrokes((all) => [...all, drawing.stroke]);
  };

  const done = async () => {
    if (icon) icon.take(canvas.current!.toDataURL('image/png'));
    else if (onOutline) {
      const outline = asOutline(strokes);
      if (!outline) return setTrouble('Draw something first: a line or two is enough.');
      onOutline(writeOutline(outline));
    } else {
      const picture = trimmed(canvas.current!), blob = picture && await new Promise<Blob | null>((ready) => picture.toBlob(ready)), data = blob && await tinyPicture(blob);
      if (!data) return setTrouble('Draw something first.');
      onPicture?.(data);
    }
    dialog.current?.close();
  };
  const row = <T extends string | number>(name: string, all: [T, string][], chosen: T, choose: (one: T) => void) => (
    <div className="desk-filters" role="group" aria-label={name}>{all.map(([value, words]) => <button key={value} type="button" aria-pressed={chosen === value} onClick={() => choose(value)}>{words}</button>)}</div>
  );
  const title = icon ? 'Make an icon' : onOutline ? 'Draw its shape' : 'Draw a keepsake';
  return (
    <dialog ref={dialog} className="draw pad" aria-label={title} onClose={onClose}
      onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); setStrokes((all) => all.slice(0, -1)); } }}>
      <div className="draw-in">
        <header><h2>{title}</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        {icon && (
          <div className="room-line pad-icon">
            <label className="room-tick"><input type="color" value={ground} onChange={(event) => setGround(event.target.value)} />Behind it</label>
            <label className="room-label">A letter, two, or an emoji<input value={letters} dir="auto" maxLength={12} onChange={(event) => setLetters(event.target.value)} /></label>
          </div>
        )}
        {onOutline ? <p className="desk-hint">One line or a few, as large as you like. The pen on the path draws them after you, in the same order.</p> : (
          <>
            {row('Pen', PENS, pen, setPen)}
            <div className="pad-colours" role="group" aria-label="Colour">
              {[...COLOURS, ...(icon ? [['#15171c', 'Black']] : [])].map(([value, name]) => <button key={value} type="button" aria-label={name} title={name} aria-pressed={colour === value && pen !== 'eraser'} style={{ background: value }} onClick={() => { setColour(value); if (pen === 'eraser') setPen('pen'); }} />)}
            </div>
            {row('Size', SIZES, size, setSize)}
          </>
        )}
        <canvas ref={canvas} data-icon={icon ? '' : undefined} width={SIDE * 2} height={SIDE * 2} role="img" aria-label="The sheet to draw on, with a mouse, a finger or a pen" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        <footer className="room-line">
          <button type="button" className="desk-plain" disabled={!strokes.length} onClick={() => setStrokes((all) => all.slice(0, -1))}>Undo</button>
          <button type="button" className="desk-plain" disabled={!strokes.length} onClick={() => setStrokes([])}>Start over</button>
          <button type="button" className="desk-main" disabled={!strokes.length && !letters.trim()} onClick={() => void done()}>{icon ? 'Use it' : onOutline ? 'Put it on the path' : 'Keep it'}</button>
          <span role="status" className="room-wrong">{trouble}</span>
        </footer>
      </div>
    </dialog>
  );
}
