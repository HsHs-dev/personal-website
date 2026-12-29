import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import '../../fonts/caveat.css';
import '../../fonts/sriracha-400.css';
import '../../fonts/aref-ruqaa-400.css';
import '../../fonts/lilita-one-400.css';
import '../../fonts/fraunces.css';
import { config, signPage } from '../../guestbook/api';
import { loadTurnstile } from '../turnstile';
import { cleanName, fonts, LIMIT, MAX_DOC_BYTES, MAX_IMAGE_BYTES, MAX_IMAGES, MAX_NAME, MAX_TEXT, papers, shapes as shapeKinds, stickers, validate, VERSION } from '../../guestbook/doc';
import type { Doc, Font, Frame, ImageItem, Item, Paper, Pen, ShapeKind, Sticker, Stroke } from '../../guestbook/doc';
import { bounds, drawFitted, drawItems, drawPaper, drawPortraitFrame, fontFamily, forgetStroke, PORTRAIT } from '../../guestbook/render';
import type { Pictures } from '../../guestbook/render';
import { stickerArt, stickerNames, STICKER_SIZE } from '../../guestbook/stickers';
import { navigate } from '../useRoute';
import { foley, preloadLetterbox, preloadThings, touch } from '../sound';
import { pageTurn } from './pageSound';
import './guestbook.css';

/**
 * Signing the guest book: a page of your own, endless in every direction. Pens (pressure from a
 * stylus), shapes, text, the house's stickers, pictures pasted or dropped in, a choice of paper and a
 * self-portrait frame; drag with two fingers, the hand, or Space to move around; pinch or scroll to
 * zoom. Everything is kept as a draft in this browser until it is signed.
 */
type Tool = Pen | 'shape' | 'text' | 'sticker' | 'select' | 'hand';
type View = { scale: number; x: number; y: number };
type Drag =
  | { kind: 'draw'; stroke: Stroke; start: number }
  | { kind: 'shape'; index: number }
  | { kind: 'pan'; x: number; y: number; view: View }
  | { kind: 'move'; index: number; x: number; y: number; item: Item }
  | { kind: 'scale'; index: number; cx: number; cy: number; d0: number; item: Item }
  | { kind: 'rotate'; index: number; cx: number; cy: number; a0: number; item: Item }
  | null;

const HOUSE_COLOURS = ['#2c3440', '#1d1b1f', '#ffffff', '#9e2b25', '#e1442f', '#ff9f43', '#ffc93c', '#7f9b62', '#2f6b4f', '#254344', '#3a6ea5', '#6b4fa0', '#f6a6c1', '#6b3f24', '#c9a24f'];
const DEFAULT_SIZE: Record<string, number> = { pencil: 3, pen: 5, brush: 14, marker: 22, eraser: 28, shape: 4, text: 40 };
const PAPER_NAMES: Record<Paper, string> = { blank: 'Blank', lined: 'Lined', grid: 'Grid', dotted: 'Dotted', kraft: 'Kraft', black: 'Black' };
const FONT_NAMES: Record<Font, string> = { caveat: 'Handwriting', sriracha: 'Marker', aref: 'Ruqaa (عربي)', lilita: 'Bubbly', fraunces: 'Bookish' };
const SHAPE_NAMES: Record<ShapeKind, string> = { line: 'Line', arrow: 'Arrow', rect: 'Box', ellipse: 'Circle' };
const DRAFT = 'hds-guestbook-draft';

const clamp = (v: number) => Math.max(-LIMIT, Math.min(LIMIT, v));
const round = (v: number) => Math.round(v * 10) / 10;
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, 'x');

/** A picture made small enough to keep: WebP (JPEG where the browser cannot), at most 1600 px. Or what is wrong with it. */
async function shrink(file: Blob): Promise<{ blob: Blob; bitmap: ImageBitmap } | 'unreadable' | 'too big'> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return 'unreadable'; }
  for (const [side, quality] of [[1600, 0.82], [1280, 0.75], [1024, 0.7], [800, 0.65], [640, 0.6]] as const) {
    const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * k));
    canvas.height = Math.max(1, Math.round(bitmap.height * k));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality));
    const fallback = blob && blob.type === 'image/webp' ? blob : await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (fallback && fallback.size <= MAX_IMAGE_BYTES) return { blob: fallback, bitmap: await createImageBitmap(fallback) };
  }
  return 'too big';
}

/** The box an item covers (before its rotation), its centre and rotation: for picking and handles. */
function itemBox(it: Item, measure: CanvasRenderingContext2D): { cx: number; cy: number; w: number; h: number; rotate: number } | null {
  if (it.type === 'sticker') return { cx: it.x, cy: it.y, w: STICKER_SIZE * it.scale, h: STICKER_SIZE * it.scale, rotate: it.rotate };
  if (it.type === 'image') return { cx: it.x + it.w / 2, cy: it.y + it.h / 2, w: it.w, h: it.h, rotate: it.rotate };
  if (it.type === 'shape') return { cx: (it.x1 + it.x2) / 2, cy: (it.y1 + it.y2) / 2, w: Math.max(24, Math.abs(it.x2 - it.x1)), h: Math.max(24, Math.abs(it.y2 - it.y1)), rotate: 0 };
  if (it.type === 'text') {
    measure.font = `${it.size}px ${fontFamily[it.font]}`;
    const lines = it.text.split('\n');
    const w = Math.max(...lines.map((l) => measure.measureText(l).width), it.size);
    const h = lines.length * it.size * 1.15;
    const rtl = /[\u0590-\u08ff]/.test(it.text);
    // Text is anchored at its top corner (left, or right for Arabic) and rotates about it.
    const a = (it.rotate * Math.PI) / 180;
    const ox = rtl ? -w / 2 : w / 2, oy = h / 2;
    return { cx: it.x + ox * Math.cos(a) - oy * Math.sin(a), cy: it.y + ox * Math.sin(a) + oy * Math.cos(a), w, h, rotate: it.rotate };
  }
  return null;
}
function hits(box: NonNullable<ReturnType<typeof itemBox>>, x: number, y: number) {
  const a = (-box.rotate * Math.PI) / 180;
  const dx = x - box.cx, dy = y - box.cy;
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= box.w / 2 + 6 && Math.abs(ly) <= box.h / 2 + 6;
}
/** Moves an item so its box's centre lands where it was plus (dx, dy). */
function shifted(it: Item, dx: number, dy: number): Item {
  switch (it.type) {
    case 'sticker': return { ...it, x: clamp(it.x + dx), y: clamp(it.y + dy) };
    case 'image': return { ...it, x: clamp(it.x + dx), y: clamp(it.y + dy) };
    case 'text': return { ...it, x: clamp(it.x + dx), y: clamp(it.y + dy) };
    case 'shape': return { ...it, x1: clamp(it.x1 + dx), y1: clamp(it.y1 + dy), x2: clamp(it.x2 + dx), y2: clamp(it.y2 + dy) };
    default: return it;
  }
}
function scaled(it: Item, k: number): Item {
  switch (it.type) {
    case 'sticker': return { ...it, scale: Math.max(0.1, Math.min(10, it.scale * k)) };
    case 'image': { const w = Math.max(8, Math.min(4000, it.w * k)), h = Math.max(8, Math.min(4000, it.h * k)); return { ...it, x: it.x + (it.w - w) / 2, y: it.y + (it.h - h) / 2, w, h }; }
    case 'text': return { ...it, size: Math.max(8, Math.min(400, it.size * k)) };
    case 'shape': { const cx = (it.x1 + it.x2) / 2, cy = (it.y1 + it.y2) / 2; return { ...it, x1: clamp(cx + (it.x1 - cx) * k), y1: clamp(cy + (it.y1 - cy) * k), x2: clamp(cx + (it.x2 - cx) * k), y2: clamp(cy + (it.y2 - cy) * k) }; }
    default: return it;
  }
}
const rotated = (it: Item, degrees: number): Item => {
  const r = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return it.type === 'sticker' || it.type === 'image' || it.type === 'text' ? { ...it, rotate: Math.round(r) } : it;
};

/** `pictures`: how many there were (they themselves are not kept). */
type Draft = { name: string; doc: Doc; pictures?: number };
function loadDraft(): Draft | null {
  try { const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null; return d?.doc?.v === VERSION ? d : null; } catch { return null; }
}

export default function Editor() {
  const draft = useMemo(() => loadDraft(), []);
  const [name, setName] = useState(draft?.name ?? '');
  const [paper, setPaper] = useState<Paper>(draft?.doc.paper ?? 'lined');
  const [frame, setFrame] = useState(draft?.doc.frame ?? false);
  // Pictures do not survive a reload (only their places would): drop them from an old draft.
  const [items, showItems] = useState<Item[]>(() => (draft?.doc.items ?? []).filter((it) => it.type !== 'image'));
  // What is on the page this very moment, for what happens before it is drawn again.
  const onPage = useRef(items);
  const setItems = useCallback((next: Item[] | ((old: Item[]) => Item[])) => {
    onPage.current = typeof next === 'function' ? next(onPage.current) : next;
    showItems(onPage.current);
  }, []);
  const [past, setPast] = useState<Item[][]>([]);
  const [future, setFuture] = useState<Item[][]>([]);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(draft?.doc.paper === 'black' ? '#ffffff' : '#2c3440');
  const [sizes, setSizes] = useState(DEFAULT_SIZE);
  const [shape, setShape] = useState<ShapeKind>('rect');
  const [fill, setFill] = useState(false);
  const [font, setFont] = useState<Font>('caveat');
  const [sticker, setSticker] = useState<Sticker>('heart');
  const [panel, setPanel] = useState<null | 'colour' | 'size' | 'shape' | 'text' | 'sticker' | 'paper' | 'more'>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [writing, setWriting] = useState<{ x: number; y: number; index: number | null; text: string } | null>(null);
  const [signing, setSigning] = useState(false);
  // A notice can offer to undo what was just done (clearing the page), until something else is.
  const [notice, setNotice] = useState<{ words: string; undo?: boolean } | null>(() => (draft?.pictures ? { words: 'Your page is as you left it, but not its pictures: a draft can’t keep them. Add them again before you sign.' } : null));
  const tell = useCallback((words: string) => setNotice({ words }), []);
  const [view, setViewState] = useState<View>({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  const pictures = useRef<Pictures>(new Map());
  const blobs = useRef(new Map<string, Blob>());
  const stage = useRef<HTMLDivElement>(null);
  const paperCanvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag>(null);
  const live = useRef<Stroke | null>(null);
  // The page's clock (for the replay): it carries on from a draft's last moment.
  const born = useRef<number | null>(null);
  const wet = useRef(new Map<Stroke, number>());
  const spaceDown = useRef(false);
  // The eraser's ring: its real size on the page, following the pointer (moved directly, not re-rendered).
  const ring = useRef<HTMLDivElement>(null);
  const placeRing = (clientX: number, clientY: number) => {
    const el = ring.current, box = stage.current;
    if (!el || !box) return;
    const r = box.getBoundingClientRect();
    el.style.translate = `${clientX - r.left}px ${clientY - r.top}px`;
    el.style.opacity = '1';
  };
  // Holding Space shows the open hand; moving the page closes it, as on any canvas app.
  const [spaceHeld, setSpaceHeld] = useState(false);
  const byMouse = useRef(false);
  const [panning, setPanning] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>());
  // The page as it was before the finger that is down now did anything to it: a second finger means it was not meant to.
  const before = useRef<{ items: Item[]; past: Item[][]; future: Item[][] } | null>(null);
  const pinch = useRef<{ d: number; mx: number; my: number; view: View } | null>(null);
  const measure = useMemo(() => document.createElement('canvas').getContext('2d')!, []);
  const now = useCallback(() => {
    born.current ??= performance.now() - Math.max(0, ...(draft?.doc.items ?? []).map((it) => it.t + 1000));
    return Math.round(performance.now() - born.current);
  }, [draft]);
  const size = sizes[tool] ?? sizes.pen;

  const setView = (next: View) => { viewRef.current = next; setViewState(next); };
  const doc: Doc = useMemo(() => ({ v: VERSION, paper, frame, items }), [paper, frame, items]);

  // ---------- history ----------
  // The picture whose caption is being written: that is one step to undo, not one for each letter.
  const captioned = useRef<string | null>(null);
  const commit = useCallback((next: Item[] | ((old: Item[]) => Item[])) => {
    const old = onPage.current, value = typeof next === 'function' ? next(old) : next;
    // Nothing is different: no step to undo, and what was undone can still be done again.
    if (value.length === old.length && value.every((it, i) => it === old[i] || JSON.stringify(it) === JSON.stringify(old[i]))) return;
    setItems(value);
    setPast((p) => [...p.slice(-80), old]);
    setFuture([]);
    setNotice((n) => (n?.undo ? null : n));
    captioned.current = null;
  }, [setItems]);
  // While something is being drawn, moved or turned, nothing else may change what is on the page.
  const busy = () => !!drag.current && drag.current.kind !== 'pan';
  const remove = () => { if (busy()) return; commit((old) => old.filter((_, i) => i !== selected)); setSelected(null); };
  const undo = () => { if (!past.length || busy()) return; setNotice((n) => (n?.undo ? null : n)); setFuture((f) => [items, ...f]); setItems(past[past.length - 1]); setPast((p) => p.slice(0, -1)); setSelected(null); };
  const redo = () => { if (!future.length || busy()) return; setPast((p) => [...p, items]); setItems(future[0]); setFuture((f) => f.slice(1)); setSelected(null); };

  // Keep the draft (without pictures) as the guest works.
  useEffect(preloadThings, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(DRAFT, JSON.stringify({ name, doc: { ...doc, items: doc.items.filter((it) => it.type !== 'image') }, pictures: doc.items.filter((it) => it.type === 'image').length } satisfies Draft)); } catch { /* full or private: no draft */ }
    }, 400);
    return () => clearTimeout(timer);
  }, [name, doc]);

  // ---------- drawing ----------
  const toPage = (clientX: number, clientY: number) => {
    const r = stage.current!.getBoundingClientRect(), v = viewRef.current;
    return { x: (clientX - r.left - v.x) / v.scale, y: (clientY - r.top - v.y) / v.scale };
  };
  const frameRequest = useRef(0);
  // The wet-ink shine asks for more frames until it has dried.
  const again = useRef<() => void>(() => undefined);
  const draw = useCallback(() => {
    cancelAnimationFrame(frameRequest.current);
    frameRequest.current = requestAnimationFrame(() => {
      const paperEl = paperCanvas.current, inkEl = inkCanvas.current, box = stage.current;
      if (!paperEl || !inkEl || !box) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = box.clientWidth, h = box.clientHeight;
      for (const c of [paperEl, inkEl]) if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const v = viewRef.current;
      const pc = paperEl.getContext('2d')!, ic = inkEl.getContext('2d')!;
      pc.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.x, dpr * v.y);
      drawPaper(pc, paper, -v.x / v.scale, -v.y / v.scale, w / v.scale, h / v.scale, v.scale);
      ic.setTransform(1, 0, 0, 1, 0, 0);
      ic.clearRect(0, 0, inkEl.width, inkEl.height);
      ic.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.x, dpr * v.y);
      if (frame) drawPortraitFrame(ic);
      drawItems(ic, live.current ? [...items, live.current] : items, pictures.current);
      // Wet ink: a fresh stroke shines for a moment, then dries.
      const t = performance.now();
      let wetLeft = false;
      for (const [stroke, at] of wet.current) {
        const age = t - at;
        if (age > 1400) { wet.current.delete(stroke); continue; }
        wetLeft = true;
        const shine = 0.32 * (1 - age / 1400);
        ic.save();
        ic.globalCompositeOperation = 'source-atop';
        ic.globalAlpha = shine;
        ic.strokeStyle = '#ffffff';
        ic.lineWidth = Math.max(1, stroke.size * 0.22);
        ic.lineCap = 'round';
        ic.beginPath();
        stroke.points.forEach(([x, y], i) => (i ? ic.lineTo(x - stroke.size * 0.18, y - stroke.size * 0.18) : ic.moveTo(x - stroke.size * 0.18, y - stroke.size * 0.18)));
        ic.stroke();
        ic.restore();
      }
      if (wetLeft) again.current();
    });
  }, [items, paper, frame]);
  useEffect(() => { again.current = draw; }, [draw]);
  useEffect(() => { draw(); }, [draw, view]);
  useEffect(() => {
    const resize = new ResizeObserver(() => draw());
    if (stage.current) resize.observe(stage.current);
    return () => resize.disconnect();
  }, [draw]);

  // Start centred: the origin in the middle, the page at a size that suits the screen.
  useLayoutEffect(() => {
    const box = stage.current!;
    const w = box.clientWidth, h = box.clientHeight;
    const target = frame ? { x: PORTRAIT.x - 60, y: PORTRAIT.y - 60, w: PORTRAIT.w + 120, h: PORTRAIT.h + 160 } : items.length ? bounds(doc) : { x: -450, y: -300, w: 900, h: 600 };
    const scale = Math.min(w / target.w, h / target.h, 1.2);
    setView({ scale, x: w / 2 - (target.x + target.w / 2) * scale, y: h / 2 - (target.y + target.h / 2) * scale });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = (factor: number, cx: number, cy: number) => {
    const v = viewRef.current;
    const scale = Math.min(8, Math.max(0.08, v.scale * factor));
    const k = scale / v.scale;
    setView({ scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k });
  };
  const fit = () => {
    const box = stage.current!;
    const b = bounds(doc);
    const scale = Math.min((box.clientWidth * 0.86) / b.w, (box.clientHeight * 0.8) / b.h, 2);
    setView({ scale, x: box.clientWidth / 2 - (b.x + b.w / 2) * scale, y: box.clientHeight / 2 - (b.y + b.h / 2) * scale });
  };

  const pick = (x: number, y: number) => {
    for (let i = items.length - 1; i >= 0; i--) {
      const box = itemBox(items[i], measure);
      if (box && hits(box, x, y)) return i;
    }
    return null;
  };

  /** The middle of what is on screen, in page units. */
  const centre = () => {
    const box = stage.current!, v = viewRef.current;
    return { x: (box.clientWidth / 2 - v.x) / v.scale, y: (box.clientHeight / 2 - v.y) / v.scale };
  };
  // The keyboard's way onto the page (focus it, then Enter): text, stickers and shapes go in the middle
  // of the view; with the select tool, Enter picks each thing on the page in turn.
  const onStageKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    const c = centre();
    if (tool === 'text') setWriting({ x: c.x, y: c.y, index: null, text: '' });
    else if (tool === 'sticker') commit((old) => { setSelected(old.length); return [...old, { type: 'sticker', t: now(), sticker, x: round(clamp(c.x)), y: round(clamp(c.y)), scale: 1, rotate: 0 }]; });
    else if (tool === 'shape') {
      const line = shape === 'line' || shape === 'arrow';
      commit((old) => { setSelected(old.length); return [...old, { type: 'shape', t: now(), shape, color, size, fill, x1: round(c.x - 80), y1: round(c.y - (line ? 0 : 55)), x2: round(c.x + 80), y2: round(c.y + (line ? 0 : 55)) }]; });
      setTool('select');
    } else if (tool === 'select') {
      const movable = items.map((it, i) => (itemBox(it, measure) ? i : -1)).filter((i) => i >= 0);
      if (movable.length) setSelected(movable[(movable.indexOf(selected ?? -1) + 1) % movable.length]);
    }
    if (tool === 'sticker') setTool('select');
  };

  /** Takes back whatever the finger that is down has begun. */
  const takeBack = () => {
    live.current = null;
    drag.current = null;
    setPanning(false);
    if (before.current) { setItems(before.current.items); setPast(before.current.past); setFuture(before.current.future); setWriting(null); }
    before.current = null;
    draw();
  };
  /** The first two fingers that are down hold the page from here on. */
  const startPinch = () => {
    const r = stage.current!.getBoundingClientRect(), [a, b] = [...pointers.current.values()];
    pinch.current = b ? { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, view: viewRef.current } : null;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // (The right button has a menu to open. A text box that is open is for typing, unless this is a second finger.)
    if (event.button === 2 || (writing && !(before.current && pointers.current.size === 1))) return;
    // No focus change and no text selection from pressing on the page (a new text box keeps its focus).
    event.preventDefault();
    const target = event.target as HTMLElement;
    // A hand that rests on the page while its pen writes is no finger: it does nothing, whichever comes first.
    if (event.pointerType === 'touch' && [...pointers.current.values()].some((p) => p.type === 'pen')) return;
    if (event.pointerType === 'pen' && pointers.current.size) { takeBack(); pointers.current.clear(); pinch.current = null; }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
    stage.current!.setPointerCapture(event.pointerId);
    setPanel(null);
    // Two fingers (or more): pinch and move, whatever the tool.
    if (pointers.current.size > 1) { takeBack(); startPinch(); return; }
    before.current = { items: onPage.current, past, future };
    const p = toPage(event.clientX, event.clientY);
    const handle = target.dataset.handle;
    if (handle && selected !== null) {
      const box = itemBox(items[selected], measure)!;
      if (handle === 'scale') drag.current = { kind: 'scale', index: selected, cx: box.cx, cy: box.cy, d0: Math.hypot(p.x - box.cx, p.y - box.cy), item: items[selected] };
      if (handle === 'rotate') drag.current = { kind: 'rotate', index: selected, cx: box.cx, cy: box.cy, a0: Math.atan2(p.y - box.cy, p.x - box.cx), item: items[selected] };
      if (handle === 'move') drag.current = { kind: 'move', index: selected, x: p.x, y: p.y, item: items[selected] };
      return;
    }
    if (tool === 'hand' || spaceDown.current || event.button === 1) {
      drag.current = { kind: 'pan', x: event.clientX, y: event.clientY, view: viewRef.current };
      setPanning(true);
      return;
    }
    if (tool === 'select') {
      const index = pick(p.x, p.y);
      setSelected(index);
      if (index !== null) drag.current = { kind: 'move', index, x: p.x, y: p.y, item: items[index] };
      else { drag.current = { kind: 'pan', x: event.clientX, y: event.clientY, view: viewRef.current }; setPanning(true); }
      return;
    }
    setSelected(null);
    if (tool === 'text') {
      setWriting({ x: p.x, y: p.y, index: null, text: '' });
      return;
    }
    if (tool === 'sticker') {
      const it: Item = { type: 'sticker', t: now(), sticker, x: round(clamp(p.x)), y: round(clamp(p.y)), scale: 1, rotate: Math.round((Math.random() - 0.5) * 16) };
      commit((old) => [...old, it]);
      touch('stick');
      return;
    }
    if (tool === 'shape') {
      const it: Item = { type: 'shape', t: now(), shape, color, size, fill, x1: round(clamp(p.x)), y1: round(clamp(p.y)), x2: round(clamp(p.x)), y2: round(clamp(p.y)) };
      drag.current = { kind: 'shape', index: onPage.current.length };
      commit((old) => [...old, it]);
      return;
    }
    // A pen.
    const pressure = event.pointerType === 'pen' ? Math.max(0.05, event.pressure || 0.5) : 0.5;
    const stroke: Stroke = { type: 'stroke', t: now(), pen: tool as Pen, color, size, points: [[round(clamp(p.x)), round(clamp(p.y)), pressure, 0]] };
    live.current = stroke;
    drag.current = { kind: 'draw', stroke, start: performance.now() };
    draw();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (tool === 'eraser' && event.pointerType !== 'touch') placeRing(event.clientX, event.clientY);
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
    if (pinch.current) {
      const r = stage.current!.getBoundingClientRect();
      const [a, b] = [...pointers.current.values()];
      const start = pinch.current;
      const scale = Math.min(8, Math.max(0.08, start.view.scale * (Math.hypot(a.x - b.x, a.y - b.y) / start.d)));
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      const k = scale / start.view.scale;
      setView({ scale, x: mx - (start.mx - start.view.x) * k, y: my - (start.my - start.view.y) * k });
      return;
    }
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pan') { setView({ ...d.view, x: d.view.x + event.clientX - d.x, y: d.view.y + event.clientY - d.y }); return; }
    const p = toPage(event.clientX, event.clientY);
    if (d.kind === 'draw') {
      const events = event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent];
      for (const e of events) {
        const q = toPage(e.clientX, e.clientY);
        const pressure = e.pointerType === 'pen' ? Math.max(0.05, e.pressure || 0.5) : 0.5;
        d.stroke.points.push([round(clamp(q.x)), round(clamp(q.y)), Math.round(pressure * 100) / 100, Math.round(performance.now() - d.start)]);
      }
      forgetStroke(d.stroke);
      draw();
      return;
    }
    if (d.kind === 'shape') {
      setItems((old) => old.map((it, i) => {
        if (i !== d.index || it.type !== 'shape') return it;
        let x2 = p.x, y2 = p.y;
        if (event.shiftKey) {
          if (it.shape === 'line' || it.shape === 'arrow') { const a = Math.round(Math.atan2(y2 - it.y1, x2 - it.x1) / (Math.PI / 4)) * (Math.PI / 4); const len = Math.hypot(x2 - it.x1, y2 - it.y1); x2 = it.x1 + Math.cos(a) * len; y2 = it.y1 + Math.sin(a) * len; }
          else { const s = Math.max(Math.abs(x2 - it.x1), Math.abs(y2 - it.y1)); x2 = it.x1 + Math.sign(x2 - it.x1) * s; y2 = it.y1 + Math.sign(y2 - it.y1) * s; }
        }
        return { ...it, x2: round(clamp(x2)), y2: round(clamp(y2)) };
      }));
      return;
    }
    if (d.kind === 'move') setItems((old) => old.map((it, i) => (i === d.index ? shifted(d.item, p.x - d.x, p.y - d.y) : it)));
    if (d.kind === 'scale') setItems((old) => old.map((it, i) => (i === d.index ? scaled(d.item, Math.hypot(p.x - d.cx, p.y - d.cy) / Math.max(1, d.d0)) : it)));
    if (d.kind === 'rotate') {
      const deg = ((Math.atan2(p.y - d.cy, p.x - d.cx) - d.a0) * 180) / Math.PI;
      const base = 'rotate' in d.item ? d.item.rotate : 0;
      setItems((old) => old.map((it, i) => (i === d.index ? rotated(d.item, event.shiftKey ? Math.round((base + deg) / 15) * 15 : base + deg) : it)));
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    // (A hand that was no finger, above, is none now either.)
    if (!pointers.current.delete(event.pointerId)) return;
    if (pinch.current) startPinch();
    before.current = null;
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    if (!d) return;
    if (d.kind === 'draw') {
      live.current = null;
      const stroke = d.stroke;
      // A tap is a dot.
      if (stroke.points.length === 1) stroke.points.push([stroke.points[0][0] + 0.1, stroke.points[0][1], stroke.points[0][2], 16]);
      forgetStroke(stroke);
      if (stroke.pen !== 'eraser' && stroke.pen !== 'marker') wet.current.set(stroke, performance.now());
      commit((old) => [...old, stroke]);
      return;
    }
    if (d.kind === 'shape') {
      // A shape that was only a click: give it a sensible size.
      setItems((old) => old.map((it, i) => (i === d.index && it.type === 'shape' && Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 4 ? { ...it, x2: it.x1 + 160, y2: it.y1 + (it.shape === 'line' || it.shape === 'arrow' ? 0 : 110) } : it)));
      return;
    }
    if (d.kind === 'move' || d.kind === 'scale' || d.kind === 'rotate') {
      // One undo step for the whole drag; none if it is where it was.
      const moved = onPage.current;
      setItems(moved.map((it, i) => (i === d.index ? d.item : it)));
      commit(moved);
    }
  };

  const onWheel = (event: React.WheelEvent) => {
    const r = stage.current!.getBoundingClientRect();
    // Pinch on a trackpad (ctrlKey) or a mouse wheel zooms; a two-finger trackpad swipe moves.
    if (event.ctrlKey || (Math.abs(event.deltaX) < 1 && event.deltaMode !== 0) || (Math.abs(event.deltaX) < 1 && Math.abs(event.deltaY) >= 40 && Number.isInteger(event.deltaY))) {
      zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.0016)), event.clientX - r.left, event.clientY - r.top);
    } else {
      const v = viewRef.current;
      setView({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY });
    }
  };
  // React's wheel listener is passive; this one may stop the page from scrolling under the desk.
  useEffect(() => {
    const el = stage.current!;
    const stop = (e: WheelEvent) => e.preventDefault();
    el.addEventListener('wheel', stop, { passive: false });
    return () => el.removeEventListener('wheel', stop);
  }, []);

  // ---------- pictures ----------
  const addPicture = useCallback(async (file: Blob, at?: { x: number; y: number }) => {
    if (items.filter((it) => it.type === 'image').length >= MAX_IMAGES) { tell(`A page can hold ${MAX_IMAGES} pictures.`); return; }
    if (!file.type.startsWith('image/')) { tell('That isn’t a picture I can use (PNG, JPEG, WebP or GIF).'); return; }
    tell('Pasting the picture…');
    const out = await shrink(file);
    if (out === 'unreadable') { tell('That picture can’t be read: the file is damaged, or not what it says it is.'); return; }
    if (out === 'too big') { tell('That picture is too big to keep, even made smaller.'); return; }
    const id = newId();
    // (The desk may have been left meanwhile.)
    const box = stage.current;
    if (!box) return;
    pictures.current.set(id, out.bitmap);
    blobs.current.set(id, out.blob);
    const v = viewRef.current;
    const centre = at ?? { x: (box.clientWidth / 2 - v.x) / v.scale, y: (box.clientHeight / 2 - v.y) / v.scale };
    const w = Math.min(380 / v.scale, 380), h = (w * out.bitmap.height) / out.bitmap.width;
    const it: ImageItem = { type: 'image', t: now(), image: id, x: round(clamp(centre.x - w / 2)), y: round(clamp(centre.y - h / 2)), w: round(w), h: round(h), rotate: Math.round((Math.random() - 0.5) * 8), frame: 'polaroid', caption: '' };
    commit((old) => [...old, it]);
    // (A finger that is down now cannot take this back with its own mark.)
    before.current = null;
    setSelected(onPage.current.length - 1);
    setTool('select');
    tell('Pictures aren’t kept if you leave: sign before you go.');
  }, [items, commit, now, tell]);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if ((event.target as HTMLElement)?.closest('input, textarea')) return;
      const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { event.preventDefault(); void addPicture(file); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [addPicture]);
  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = [...event.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    if (file) void addPicture(file, toPage(event.clientX, event.clientY));
  };
  const filePicker = useRef<HTMLInputElement>(null);

  // ---------- text ----------
  const finishWriting = () => {
    const w = writing;
    setWriting(null);
    if (!w) return;
    const text = w.text.slice(0, MAX_TEXT);
    if (w.index !== null) {
      const was = onPage.current[w.index];
      if (was?.type === 'text' && was.text === text) return;
      commit((old) => (text.trim() ? old.map((it, i) => (i === w.index && it.type === 'text' ? { ...it, text } : it)) : old.filter((_, i) => i !== w.index)));
      return;
    }
    if (!text.trim()) return;
    commit((old) => [...old, { type: 'text', t: now(), text, font, color, size: sizes.text, x: round(clamp(w.x)), y: round(clamp(w.y - sizes.text * 0.15)), rotate: 0 }]);
  };

  // ---------- keyboard ----------
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement)?.closest('input, textarea, select');
      // Space presses the button that has the keyboard. A tool that was clicked has it too, but whoever is at
      // work with the mouse holds Space to move the page. (Not in the sheet over it: nothing moves there.)
      if (event.key === 'Tab') byMouse.current = false;
      const button = (event.target as Element | null)?.closest?.('button, a[href]');
      if (event.key === ' ' && button && (!byMouse.current || button.closest('dialog'))) return;
      if (event.key === ' ' && !typing) { spaceDown.current = true; if (!event.repeat) setSpaceHeld(true); event.preventDefault(); }
      if (typing) return;
      // (AltGr, with which some keyboards type [ and ], counts as Ctrl and Alt on Windows.)
      const mod = (event.ctrlKey || event.metaKey) && !event.getModifierState('AltGraph');
      if (busy()) { if (mod) event.preventDefault(); return; }
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return; }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selected !== null) { event.preventDefault(); remove(); return; }
      if (event.key === 'Escape') { setSelected(null); setPanel(null); return; }
      if (mod) return;
      // Arrow keys: move what is selected (Shift: further), or else move around the page.
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[event.key]) {
        // (Alt and an arrow are the browser's: Back and Forward.)
        if (event.altKey) return;
        event.preventDefault();
        const [dx, dy] = arrows[event.key];
        const step = (event.shiftKey ? 48 : 8) / viewRef.current.scale;
        if (selected !== null) commit((old) => old.map((it, i) => (i === selected ? shifted(it, dx * step, dy * step) : it)));
        else { const v = viewRef.current; setView({ ...v, x: v.x - dx * (event.shiftKey ? 240 : 60), y: v.y - dy * (event.shiftKey ? 240 : 60) }); }
        return;
      }
      // With something selected: [ and ] turn it, , and . make it smaller and bigger.
      if (selected !== null && (event.key === '[' || event.key === ']')) { event.preventDefault(); commit((old) => old.map((it, i) => (i === selected ? rotated(it, ('rotate' in it ? it.rotate : 0) + (event.key === '[' ? -15 : 15)) : it))); return; }
      if (selected !== null && (event.key === ',' || event.key === '.')) { event.preventDefault(); commit((old) => old.map((it, i) => (i === selected ? scaled(it, event.key === ',' ? 1 / 1.1 : 1.1) : it))); return; }
      const keys: Record<string, Tool> = { p: 'pencil', n: 'pen', b: 'brush', m: 'marker', e: 'eraser', s: 'shape', t: 'text', k: 'sticker', v: 'select', h: 'hand' };
      const next = keys[event.key.toLowerCase()];
      if (next) { setTool(next); setSelected(null); }
      if (event.key === '+' || event.key === '=') { const b = stage.current!; zoomAt(1.2, b.clientWidth / 2, b.clientHeight / 2); }
      if (event.key === '-') { const b = stage.current!; zoomAt(1 / 1.2, b.clientWidth / 2, b.clientHeight / 2); }
      if (event.key === '0') fit();
    };
    const up = (event: KeyboardEvent) => { if (event.key === ' ') { spaceDown.current = false; setSpaceHeld(false); } };
    // Leaving the window with Space held down never gets its key-up.
    const away = () => { spaceDown.current = false; setSpaceHeld(false); };
    const press = () => { byMouse.current = true; };
    window.addEventListener('pointerdown', press, { capture: true });
    window.addEventListener('blur', away);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('pointerdown', press, { capture: true }); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', away); };
  });

  // ---------- the selection's handles, on screen ----------
  const sel = selected !== null && items[selected] ? items[selected] : null;
  const selBox = sel ? itemBox(sel, measure) : null;
  const handleStyle: CSSProperties | undefined = selBox ? {
    left: selBox.cx * view.scale + view.x, top: selBox.cy * view.scale + view.y,
    width: selBox.w * view.scale + 16, height: selBox.h * view.scale + 16, rotate: `${selBox.rotate}deg`,
  } : undefined;

  // Clearing needs no question first: it can be undone, right there in the notice.
  const clearAll = () => {
    if (!items.length || busy()) return;
    commit([]);
    setSelected(null);
    setNotice({ words: 'Page cleared.', undo: true });
  };

  const pickTool = (next: Tool, opens?: typeof panel) => {
    setTool(next);
    setSelected(null);
    setPanel((p) => (opens && (p !== opens || tool !== next) ? opens : null));
    if (next === 'hand' || next === 'select') setPanel(null);
  };

  const cursor = panning ? 'grabbing' : spaceHeld || tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : tool === 'eraser' ? 'none' : 'crosshair';
  const showRing = tool === 'eraser' && !spaceHeld && !panning;

  return (
    <div className="gbe" data-paper={paper}>
      <header className="gbe-top">
        <a className="gbe-back" href="/guestbook" aria-label="Back to the book" data-press="hi75-soft"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5c2-1 4.5-1.2 7 0v14c-2.5-1.2-5-1-7 0z M19 5.5c-2-1-4.5-1.2-7 0v14c2.5-1.2 5-1 7 0z" /></svg><span>The book</span></a>
        <label className="gbe-name">
          <span className="visually-hidden">Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, MAX_NAME))} placeholder="Your name" maxLength={MAX_NAME} autoComplete="nickname" spellCheck={false} dir="auto" />
          <span className="gbe-was" aria-hidden="true">was here</span>
        </label>
        <button type="button" className="gbe-sign" data-press="low-thumps" onClick={() => {
          if (!cleanName(name)) { tell('Write your name first, up top.'); return; }
          if (!items.length) { tell('The page is empty: draw something first.'); return; }
          // The book's own limits, checked here rather than after the person check and a trip to the server.
          const problem = validate(doc) ?? (JSON.stringify(doc).length > MAX_DOC_BYTES ? 'too much on the page' : null);
          if (problem) { tell(`This page is too full to keep (${problem}). Erase a little, then sign.`); return; }
          setSelected(null); setSigning(true);
        }}>Sign</button>
      </header>

      <div
        ref={stage}
        tabIndex={0}
        aria-label="Your page"
        aria-describedby="gbe-keys"
        onKeyDown={onStageKey}
        className="gbe-stage"
        onPointerLeave={() => { if (ring.current) ring.current.style.opacity = '0'; }}
        style={{ cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(event) => { if (event.pointerType === 'touch' && before.current && pointers.current.has(event.pointerId)) takeBack(); onPointerUp(event); }}
        onWheel={onWheel}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onDoubleClick={(event) => {
          const p = toPage(event.clientX, event.clientY);
          const index = pick(p.x, p.y);
          const it = index !== null ? items[index] : null;
          if (it?.type === 'text') { setWriting({ x: it.x, y: it.y, index, text: it.text }); setSelected(null); }
        }}
      >
        <p id="gbe-keys" className="visually-hidden">With the text, sticker or shape tool, press Enter to place one in the middle. With the select tool, Enter picks each thing in turn; arrow keys move it, square brackets turn it, comma and full stop resize it, Delete removes it. Without a selection, arrow keys move around the page.</p>
        <canvas ref={paperCanvas} aria-hidden="true" />
        {showRing && <div ref={ring} className="gbe-eraser-ring" style={{ width: sizes.eraser * view.scale, height: sizes.eraser * view.scale }} aria-hidden="true" />}
        <canvas ref={inkCanvas} role="img" aria-label={`Your page: ${items.length} ${items.length === 1 ? 'thing' : 'things'} on it`} />
        {!items.length && !frame && <p className="gbe-empty" aria-hidden="true">Draw anywhere. The page goes on forever.</p>}
        {handleStyle && sel && (
          <div className="gbe-selection" style={handleStyle}>
            <span className="gbe-handle gbe-handle--move" data-handle="move" aria-hidden="true" />
            <span className="gbe-handle gbe-handle--scale" data-handle="scale" aria-hidden="true" />
            {sel.type !== 'shape' && <span className="gbe-handle gbe-handle--rotate" data-handle="rotate" aria-hidden="true" />}
          </div>
        )}
        {writing && (
          <textarea
            className="gbe-writing"
            autoFocus
            dir="auto"
            value={writing.text}
            maxLength={MAX_TEXT}
            placeholder="Write…"
            onChange={(e) => setWriting({ ...writing, text: e.target.value })}
            onBlur={finishWriting}
            onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
            style={(() => {
              const editing = writing.index !== null && items[writing.index]?.type === 'text' ? (items[writing.index] as Extract<Item, { type: 'text' }>) : null;
              const px = (editing ? editing.size : sizes.text) * view.scale;
              // Never under 16px on screen (iPhone zooms the whole page into smaller fields): drawn at
              // 16 and shrunk to its true size instead.
              const k = px < 16 ? px / 16 : 1;
              return { left: writing.x * view.scale + view.x, top: writing.y * view.scale + view.y, font: `${Math.max(16, px)}px ${fontFamily[editing ? editing.font : font]}`, color, transform: k < 1 ? `scale(${k})` : undefined, transformOrigin: '0 0' } as CSSProperties;
            })()}
          />
        )}
      </div>

      {sel?.type === 'image' && (
        <div className="gbe-picture-bar" role="group" aria-label="This picture">
          {(['polaroid', 'tape', 'plain'] as Frame[]).map((f) => (
            <button key={f} type="button" data-press="hi75-soft" aria-pressed={sel.frame === f} onClick={() => !busy() && commit((old) => old.map((it, i) => (i === selected && it.type === 'image' ? { ...it, frame: f } : it)))}>{f === 'polaroid' ? 'Polaroid' : f === 'tape' ? 'Taped' : 'Plain'}</button>
          ))}
          <input placeholder="Caption" maxLength={80} value={sel.caption} onFocus={() => { captioned.current = null; }} onChange={(e) => { const caption = e.target.value; (captioned.current === sel.image ? setItems : commit)((old) => old.map((it, i) => (i === selected && it.type === 'image' ? { ...it, caption } : it))); captioned.current = sel.image; }} aria-label="Caption" dir="auto" />
          <button type="button" data-press="hi75-soft" onClick={remove}>Remove</button>
        </div>
      )}
      {sel && sel.type !== 'image' && (
        <div className="gbe-picture-bar" role="group" aria-label="This thing">
          <span className="gbe-hint">Drag to move · corner to resize{sel.type !== 'shape' ? ' · top to turn' : ''}</span>
          <button type="button" data-press="hi75-soft" onClick={() => { if (busy()) return; commit((old) => [...old.filter((_, i) => i !== selected), old[selected!]]); setSelected(items.length - 1); }}>To the front</button>
          <button type="button" data-press="hi75-soft" onClick={remove}>Remove</button>
        </div>
      )}

      {/* Always present (empty when quiet), so screen readers hear every new message. */}
      <div className="gbe-notice" role="status" data-shown={notice ? '' : undefined}>
        {notice && (
          <>
            <span>{notice.words}</span>
            {notice.undo && <button type="button" data-press="hi75-soft" onClick={undo}>Undo</button>}
            <button type="button" className="gbe-notice-close" data-press="hi75-soft" aria-label="Dismiss the message" onClick={() => setNotice(null)}>✕</button>
          </>
        )}
      </div>

      {panel && (
        <div className={`gbe-panel gbe-panel--${panel}`} role="dialog" aria-label={panel}>
          {panel === 'size' && (
            <label className="gbe-size gbe-size--alone">Eraser size <input type="range" min={4} max={160} value={sizes.eraser} onChange={(e) => setSizes((s) => ({ ...s, eraser: Number(e.target.value) }))} /><span>{sizes.eraser}</span></label>
          )}
          {panel === 'colour' && (
            <>
              <div className="gbe-swatches">
                {HOUSE_COLOURS.map((c) => <button key={c} type="button" data-press="hi75-soft" className="gbe-swatch" style={{ background: c }} aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} />)}
                <label className="gbe-swatch gbe-swatch--custom" aria-label="Any colour" data-press="hi75-soft"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
              </div>
              <label className="gbe-size">Size <input type="range" min={1} max={tool === 'text' ? 200 : 80} value={size} onChange={(e) => setSizes((s) => ({ ...s, [tool]: Number(e.target.value) }))} /><span>{size}</span></label>
            </>
          )}
          {panel === 'shape' && (
            <div className="gbe-choices">
              {shapeKinds.map((k) => <button key={k} type="button" data-press="hi75-soft" aria-pressed={shape === k} onClick={() => setShape(k)}>{SHAPE_NAMES[k]}</button>)}
              <label className="gbe-check" data-press="hi75-soft"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> Filled</label>
            </div>
          )}
          {panel === 'text' && (
            <div className="gbe-choices gbe-choices--fonts">
              {fonts.map((f) => <button key={f} type="button" data-press="hi75-soft" aria-pressed={font === f} style={{ fontFamily: fontFamily[f] }} onClick={() => setFont(f)}>{FONT_NAMES[f]}</button>)}
              <label className="gbe-size">Size <input type="range" min={12} max={200} value={sizes.text} onChange={(e) => setSizes((s) => ({ ...s, text: Number(e.target.value) }))} /></label>
            </div>
          )}
          {panel === 'sticker' && (
            <div className="gbe-sticker-sheet">
              {stickers.map((s) => (
                <button key={s} type="button" data-press="hi75-soft" aria-pressed={sticker === s} aria-label={stickerNames[s]} onClick={() => { setSticker(s); setPanel(null); }}>
                  <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(stickerArt[s])} alt="" />
                </button>
              ))}
            </div>
          )}
          {panel === 'paper' && (
            <div className="gbe-choices">
              {papers.map((p) => <button key={p} type="button" data-press="hi75-soft" aria-pressed={paper === p} className={`gbe-paper-chip gbe-paper-chip--${p}`} onClick={() => { setPaper(p); if ((p === 'black') !== (paper === 'black')) setColor(p === 'black' ? '#ffffff' : '#2c3440'); }}>{PAPER_NAMES[p]}</button>)}
              <label className="gbe-check" data-press="hi75-soft"><input type="checkbox" checked={frame} onChange={(e) => setFrame(e.target.checked)} /> Self-portrait frame</label>
            </div>
          )}
        </div>
      )}

      <nav className="gbe-tools" aria-label="Drawing tools">
        <ToolButton label="Pencil (P)" ink={{ color, size: sizes.pencil, pen: 'pencil' }} on={tool === 'pencil'} onClick={() => pickTool('pencil', 'colour')}><path d="M4 20l1-5L16 4l4 4L9 19z M14 6l4 4" /></ToolButton>
        <ToolButton label="Pen (N)" ink={{ color, size: sizes.pen, pen: 'pen' }} on={tool === 'pen'} onClick={() => pickTool('pen', 'colour')}><path d="M5 19c3-1 5-3 6-5l6-9 2 2-9 6c-2 1-4 3-5 6z M3 21h4" /></ToolButton>
        <ToolButton label="Brush (B)" ink={{ color, size: sizes.brush, pen: 'brush' }} on={tool === 'brush'} onClick={() => pickTool('brush', 'colour')}><path d="M18 3l3 3-8 8-3-3z M10 11c-3 0-5 2-5 5 0 1-1 3-3 3 3 2 9 1 10-3" /></ToolButton>
        <ToolButton label="Marker (M)" ink={{ color, size: sizes.marker, pen: 'marker' }} on={tool === 'marker'} onClick={() => pickTool('marker', 'colour')}><path d="M14 4l6 6-9 9H5v-6z M4 21h8" /></ToolButton>
        <ToolButton label="Eraser (E)" on={tool === 'eraser'} onClick={() => pickTool('eraser', 'size')}><path d="M9 20l-5-5 10-10 6 6-9 9z M20 20H9 M7 11l6 6" /></ToolButton>
        <span className="gbe-rule" aria-hidden="true" />
        <button type="button" data-press="hi75-soft" className="gbe-tool gbe-colour" aria-label={`Colour and size (now ${color})`} aria-expanded={panel === 'colour'} onClick={() => setPanel((p) => (p === 'colour' ? null : 'colour'))}><span style={{ background: color, boxShadow: '0 0 0 2px #f3e6cc, 0 0 0 3px rgb(30 12 4 / 0.4)' }} /></button>
        <ToolButton label="Shapes (S)" on={tool === 'shape'} onClick={() => pickTool('shape', 'shape')}><path d="M4 4h7v7H4z M17.5 7.5m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0 M4 20l7-6 M14 20h7l-3.5-6z" /></ToolButton>
        <ToolButton label="Text (T)" on={tool === 'text'} onClick={() => pickTool('text', 'text')}><path d="M5 6V4h14v2 M12 4v16 M9 20h6" /></ToolButton>
        <ToolButton label="Stickers (K)" on={tool === 'sticker'} onClick={() => pickTool('sticker', 'sticker')}><path d="M4 4h16v10l-6 6H4z M14 20v-6h6" /></ToolButton>
        <ToolButton label="Add a picture (or paste one)" on={false} onClick={() => filePicker.current?.click()}><path d="M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15.5 9.5m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0" /></ToolButton>
        <ToolButton label="Paper and frame" on={panel === 'paper'} onClick={() => setPanel((p) => (p === 'paper' ? null : 'paper'))}><path d="M6 3h9l4 4v14H6z M15 3v4h4 M9 11h7 M9 15h7" /></ToolButton>
        <span className="gbe-rule" aria-hidden="true" />
        <ToolButton label="Select and move (V)" on={tool === 'select'} onClick={() => pickTool('select')}><path d="M5 3l14 8-6 2-2 6z" /></ToolButton>
        <ToolButton label="Move around (H, or hold Space)" on={tool === 'hand'} onClick={() => pickTool('hand')}><path d="M8 13V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-6 7s-4-1-6-4l-2-3a1.5 1.5 0 0 1 2.5-1.6L8 15" /></ToolButton>
        <span className="gbe-rule" aria-hidden="true" />
        <ToolButton label="Undo (Ctrl Z)" on={false} disabled={!past.length} onClick={undo}><path d="M9 7L4 12l5 5 M4 12h11a5 5 0 0 1 0 10h-3" /></ToolButton>
        <ToolButton label="Redo (Ctrl Shift Z)" on={false} disabled={!future.length} onClick={redo}><path d="M15 7l5 5-5 5 M20 12H9a5 5 0 0 0 0 10h3" /></ToolButton>
        <ToolButton label="Clear the page" press="low-thumps" on={false} disabled={!items.length} onClick={clearAll}><path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6" /></ToolButton>
      </nav>
      <div className="gbe-zoom" role="group" aria-label="Zoom">
        <button type="button" data-press="hi75-soft" aria-label="Zoom out" onClick={() => { const b = stage.current!; zoomAt(1 / 1.25, b.clientWidth / 2, b.clientHeight / 2); }}>−</button>
        <button type="button" data-press="hi75-soft" onClick={fit} aria-label={`${Math.round(view.scale * 100)}%: fit the page on screen`}>{Math.round(view.scale * 100)}%</button>
        <button type="button" data-press="hi75-soft" aria-label="Zoom in" onClick={() => { const b = stage.current!; zoomAt(1.25, b.clientWidth / 2, b.clientHeight / 2); }}>+</button>
      </div>
      <input ref={filePicker} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void addPicture(f); e.target.value = ''; }} />

      {signing && <SignSheet name={cleanName(name)!} doc={doc} pictures={pictures} blobs={blobs} onClose={() => setSigning(false)} onSigned={(id) => { try { localStorage.removeItem(DRAFT); } catch { /* fine */ } navigate(`/guestbook/${id}`); }} />}
    </div>
  );
}

function ToolButton({ label, on, onClick, disabled, children, press = 'hi75-soft', ink }: { label: string; on: boolean; onClick: () => void; disabled?: boolean; children: ReactNode; press?: 'hi75-soft' | 'low-thumps'; ink?: { color: string; size: number; pen: Pen } }) {
  return (
    <button type="button" data-press={press} className="gbe-tool" aria-label={label} title={label} aria-pressed={on} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
      {ink && <span className={`gbe-ink gbe-ink--${ink.pen}`} style={{ '--ink': ink.color, height: Math.max(2, Math.min(6, Math.round(ink.size / 5) + 1)) } as CSSProperties} aria-hidden="true" />}
    </button>
  );
}

// ---------- signing: the last look, the postmark, the human check ----------
function SignSheet({ name, doc, pictures, blobs, onClose, onSigned }: { name: string; doc: Doc; pictures: { current: Pictures }; blobs: { current: Map<string, Blob> }; onClose: () => void; onSigned: (id: string) => void }) {
  const preview = useRef<HTMLCanvasElement>(null);
  const widget = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState<string | null>(null);
  const check = useRef('');
  const [postmark, setPostmark] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kept = doc.items.some((it) => it.type === 'image') ? 'Your draft is kept, but not its pictures' : 'Your draft is kept';

  useEffect(preloadLetterbox, []);
  useEffect(() => { if (preview.current) drawFitted(preview.current, doc, pictures.current); }, [doc, pictures]);
  useEffect(() => {
    let id = '';
    let alive = true;
    config().then(async ({ sitekey }) => {
      if (!sitekey) { setError(`The guest book isn’t open for signing yet. ${kept}: come back soon.`); return; }
      await loadTurnstile();
      if (!alive || !widget.current || !window.turnstile) return;
      check.current = id = window.turnstile.render(widget.current, { sitekey, theme: 'light', callback: (t: string) => setToken(t), 'expired-callback': () => setToken(null), 'error-callback': () => setError('The check didn’t work. Try again in a moment.') });
    }).catch(() => alive && setError(`The guest book isn’t answering right now. ${kept}.`));
    return () => { alive = false; check.current = ''; if (id) window.turnstile?.remove(id); };
  }, [kept]);

  const sign = async () => {
    if (!token) return;
    setBusy(true); setError(null);
    try {
      const form = new FormData();
      form.append('name', name);
      form.append('doc', JSON.stringify(doc));
      form.append('turnstile', token);
      form.append('postmark', postmark ? 'yes' : 'no');
      for (const it of doc.items) if (it.type === 'image') { const blob = blobs.current.get(it.image); if (blob) form.append('image:' + it.image, blob, it.image); }
      // The picture the book shows: the page fitted onto a sheet, as small as it can be.
      const thumb = document.createElement('canvas');
      thumb.width = 900; thumb.height = 700;
      drawFitted(thumb, doc, pictures.current, Infinity, 0.06);
      let blob: Blob | null = null;
      for (const q of [0.8, 0.65, 0.5]) {
        blob = await new Promise<Blob | null>((done) => thumb.toBlob(done, 'image/webp', q));
        if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((done) => thumb.toBlob(done, 'image/jpeg', q));
        if (blob && blob.size < 140_000) break;
      }
      if (blob) form.append('thumb', blob, 'thumb');
      const out = await signPage(form);
      // It is in the book: the stamp comes down on it, or the page is turned.
      if (postmark) foley('postmark'); else pageTurn();
      onSigned(out.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      // A check is good for one try only.
      setToken(null);
      if (check.current) window.turnstile?.reset(check.current);
    }
  };

  // A native dialog: the page behind goes inert, Escape closes it, focus comes back when it closes.
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    // React removes the dialog before this cleanup runs, so focus goes back to the trigger by hand.
    const trigger = document.activeElement as HTMLElement | null;
    d.showModal();
    return () => { if (d.open) d.close(); trigger?.focus(); };
  }, []);
  return (
    <dialog ref={dialog} className="gbe-sheet-dialog" aria-labelledby="gbe-sheet-title" onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }} onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="gbe-sheet">
        <h2 id="gbe-sheet-title" className="gb-hand" dir="auto">{name} was here</h2>
        <canvas ref={preview} width={560} height={400} className="gbe-sheet-preview" aria-label="Your page, as it will look in the book" role="img" />
        <label className="gbe-check" data-press="hi75-soft"><input type="checkbox" checked={postmark} onChange={(e) => setPostmark(e.target.checked)} /> Add a postmark with my country</label>
        <div ref={widget} className="gbe-turnstile" />
        {error && <p className="gbe-error" role="alert">{error}</p>}
        <p className="gbe-sheet-small">It goes up in the book straight away, for anyone to see.</p>
        <div className="gbe-sheet-actions">
          <button type="button" data-press="hi75-soft" onClick={onClose} disabled={busy}>Keep drawing</button>
          <button type="button" className="gbe-sign" data-press="low-thumps" onClick={() => void sign()} disabled={!token || busy}>{busy ? 'Signing…' : 'Sign the book'}</button>
        </div>
      </div>
    </dialog>
  );
}
