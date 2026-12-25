import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DOOR_DETAILS, DOOR_IDS, PAUSED } from './catalog';
import type { DoorScene } from './scene';
import type { DoorGalleryHandle, DoorGalleryProps, DoorId } from './types';
import { useSystemReducedMotion } from './useSystemReducedMotion';
import '../../fonts/door-body.css';
import './doors.css';

type Status = 'loading' | 'ready' | 'entering' | 'arrived' | 'exiting' | 'error';
// In the hall, start fetching the 3D code as soon as this module runs, not after the first render.
// On any other page it would compete with that page's own files, so it waits until the browser is idle
// (and is skipped on a data saver), and the hall is still quick to come back to.
const inHall = typeof window !== 'undefined' && window.location.pathname === '/';
const scenePromise = inHall ? import('./scene') : null;
scenePromise?.catch(() => undefined);
if (typeof window !== 'undefined' && !inHall) {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const warm = () => { void import('./scene').catch(() => undefined); };
  const idle = () => { if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 8000 }); else setTimeout(warm, 3000); };
  if (!saveData) { if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true }); }
}
// A different scene configuration needs fresh UI state and WebGL resources.
export const DoorGallery = forwardRef<DoorGalleryHandle, DoorGalleryProps>(function DoorGallery(props, ref) {
  const idsKey = [...new Set(props.doors ?? DOOR_IDS)].filter(id => DOOR_IDS.includes(id)).join(',') || DOOR_IDS.join(',');
  const maxPixelRatio = props.maxPixelRatio ?? 1.8;
  return <DoorGalleryScene key={JSON.stringify([idsKey, maxPixelRatio])} {...props} idsKey={idsKey} maxPixelRatio={maxPixelRatio} ref={ref} />;
});

const DoorGalleryScene = forwardRef<DoorGalleryHandle, DoorGalleryProps & { idsKey: string }>(function DoorGalleryScene({ idsKey, mood = 'night', interaction, onEnter, hrefForDoor, onEnterStart, onError, onFallback, reducedMotion, sound = false, onDoorSound, maxPixelRatio = 1.8, hall, television, onHoverChange, onFloorLight, onHallLayout, hideLoading = false, onReady, onStatusChange, resetKey, exitFrom, onTravel, className = '', style }, ref) {
  const ids = useMemo(() => idsKey.split(',') as DoorId[], [idsKey]);
  const systemReduced = useSystemReducedMotion();
  const reduced = reducedMotion ?? systemReduced;
  const mode = interaction ?? (onEnter ? 'enter' : 'preview');
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), veil = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<DoorId, HTMLElement>());
  const engine = useRef<DoorScene | null>(null);
  const generation = useRef(0), mounted = useRef(false), busyRef = useRef(false);
  const [status, setStatus] = useState<Status>('loading');
  const [selected, setSelected] = useState<DoorId | null>(null);
  const [hovered, setHovered] = useState<DoorId | null>(null);
  const [sceneError, setSceneError] = useState('');
  const [builds, setBuilds] = useState(0);
  const [navigationError, setNavigationError] = useState('');
  const descriptionId = useId();
  const busy = status === 'entering' || status === 'arrived' || status === 'exiting' || status === 'error';
  const latest = useRef({ mood, reduced, onError, hall, television, onFloorLight, onHallLayout, onTravel });
  // Callbacks are read through a ref, so a parent passing fresh functions never touches the scene.
  useEffect(() => { latest.current = { mood, reduced, onError, hall, television, onFloorLight, onHallLayout, onTravel }; });
  useEffect(() => { engine.current?.setMood(mood); }, [mood]);
  useEffect(() => { engine.current?.setReducedMotion(reduced); }, [reduced]);

  const reset = useCallback(() => {
    generation.current++; busyRef.current = false;
    engine.current?.reset();
    if (veil.current) veil.current.style.opacity = '0';
    setStatus(engine.current || sceneError ? 'ready' : 'loading');
    setSelected(null); setNavigationError(''); setHovered(null);
  }, [sceneError]);
  useImperativeHandle(ref, () => ({ reset, pullChain: () => engine.current?.pullChain(), holdChain: (amount: number, side: number) => engine.current?.holdChain(amount, side), releaseChain: () => engine.current?.releaseChain(), setClockAway: (away: boolean) => engine.current?.setClockAway(away), hoverLectern: (on: boolean) => engine.current?.hoverLectern(on), setGuests: (names: string[]) => engine.current?.setGuests(names), hoverNuke: (on: boolean) => engine.current?.hoverNuke(on), armNuke: (on: boolean) => engine.current?.armNuke(on) }), [reset]);

  function playSound(id: DoorId) {
    if (sound) { try { onDoorSound?.(id); } catch { /* Optional host audio cannot block navigation. */ } }
  }

  async function choose(id: DoorId) {
    if (busyRef.current || status === 'loading') return;
    playSound(id);
    if (mode === 'preview') { const next = selected === id ? null : id; setSelected(next); engine.current?.preview(next); return; }
    busyRef.current = true;
    root.current?.focus({ preventScroll: true });
    const token = ++generation.current;
    setSelected(id); setHovered(null); setStatus('entering');
    try {
      onEnterStart?.(id);
      if (engine.current && !sceneError) await engine.current.enter(id);
      else if (veil.current) veil.current.style.opacity = '1';
      if (!mounted.current || token !== generation.current) return;
      await onEnter?.(id);
      if (mounted.current && token === generation.current) setStatus('arrived');
    } catch (reason) {
      if (!mounted.current || token !== generation.current || (reason instanceof DOMException && reason.name === 'AbortError')) return;
      const error = reason instanceof Error ? reason : new Error(String(reason));
      if (veil.current) veil.current.style.opacity = '1';
      setNavigationError('This room could not be opened. Return to the doors and try again.');
      setStatus('error'); onError?.(error);
    }
  }
  const selectRef = useRef(choose);
  useEffect(() => { selectRef.current = choose; });

  useEffect(() => {
    mounted.current = true;
    let cancelled = false, local: DoorScene | null = null;
    if (veil.current) veil.current.style.opacity = '0';
    labels.current.forEach(label => { label.style.opacity = '1'; });
    // Built again, perhaps in the middle of a walk: whoever was walking stands in the hall once more.
    if (builds) { generation.current++; setSelected(null); latest.current.onTravel?.(0); }
    const timer = { id: 0 };
    // Wait only for the faces painted into the door art (canvas text cannot swap fonts later).
    const fonts = document.fonts ? Promise.allSettled([document.fonts.load('600 52px HDSCaveat'), document.fonts.load('600 20px HDSBody')]) : Promise.resolve();
    const timeout = new Promise<void>(resolve => { timer.id = window.setTimeout(resolve, 2000); });
    void Promise.all([scenePromise ?? import('./scene'), Promise.race([fonts, timeout])]).then(async ([module]) => {
      clearTimeout(timer.id);
      if (cancelled || !canvas.current || !stage.current || !veil.current) return;
      const built = await module.createDoorScene({
        canvas: canvas.current, container: stage.current, veil: veil.current, labels: labels.current, ids, hall: latest.current.hall, television: latest.current.television, onFloorLight: panes => latest.current.onFloorLight?.(panes), onHallLayout: layout => latest.current.onHallLayout?.(layout), onTravel: travel => latest.current.onTravel?.(travel), mood: latest.current.mood, reducedMotion: latest.current.reduced, maxPixelRatio,
        onSelect: id => { void selectRef.current(id); },
        onHover: id => { if (mounted.current) setHovered(id); },
        onError: error => { if (mounted.current) { setSceneError(error.message); latest.current.onError?.(error); } },
        abandoned: () => cancelled,
      });
      // The page may have moved on while the hall was being built.
      if (cancelled) { built.dispose(); return; }
      local = built;
      engine.current = local; setStatus('ready');
      // (If the browser took the drawing away while it was being built, the plain hall stays until it is given back.)
      if (!canvas.current?.getContext('webgl2')?.isContextLost()) setSceneError('');
      // The light may have been changed meanwhile.
      local.setMood(latest.current.mood); local.setReducedMotion(latest.current.reduced);
    }).catch(reason => {
      if (cancelled) return;
      const error = reason instanceof Error ? reason : new Error(String(reason));
      setSceneError('The 3D scene is unavailable. The door buttons still work.'); setStatus('ready'); latest.current.onError?.(error);
    });
    return () => { cancelled = true; mounted.current = false; busyRef.current = false; clearTimeout(timer.id); local?.dispose(); if (engine.current === local) engine.current = null; };
  }, [ids, maxPixelRatio, builds]);

  // The browser may take the drawing away and give it back at any time (a phone does, from pages left in the
  // background), also while the hall is being built: all it held is gone then, and the hall is built anew.
  useEffect(() => {
    const drawing = canvas.current!;
    const lost = (event: Event) => { event.preventDefault(); setSceneError(PAUSED); };
    const restored = () => setBuilds(count => count + 1);
    drawing.addEventListener('webglcontextlost', lost);
    drawing.addEventListener('webglcontextrestored', restored);
    return () => { drawing.removeEventListener('webglcontextlost', lost); drawing.removeEventListener('webglcontextrestored', restored); };
  }, []);

  const readyListener = useRef(onReady);
  useEffect(() => { readyListener.current = onReady; });
  const isLoading = status === 'loading';
  useEffect(() => { if (!isLoading) readyListener.current?.(); }, [isLoading]);

  const statusListener = useRef(onStatusChange);
  useEffect(() => { statusListener.current = onStatusChange; });
  useEffect(() => { statusListener.current?.(status); }, [status]);

  const fallbackListener = useRef(onFallback);
  useEffect(() => { fallbackListener.current = onFallback; });
  useEffect(() => { fallbackListener.current?.(!!sceneError); }, [sceneError]);

  const hoverListener = useRef(onHoverChange);
  useEffect(() => { hoverListener.current = onHoverChange; });
  useEffect(() => { hoverListener.current?.(hovered); }, [hovered]);

  // Back in the hall: close the gallery, and if the visitor came out of a room, walk back out of its door.
  // Before paint, so the hall never shows for a frame before the doorway covers it.
  const previousReset = useRef(resetKey);
  useLayoutEffect(() => {
    if (previousReset.current === resetKey) return;
    previousReset.current = resetKey;
    reset();
    const scene = engine.current;
    if (!exitFrom || !scene || sceneError) return;
    const token = ++generation.current;
    busyRef.current = true;
    setStatus('exiting');
    scene.exit(exitFrom).then(() => {
      if (!mounted.current || token !== generation.current) return;
      busyRef.current = false;
      setStatus('ready');
    }, () => {
      // The drawing was taken away on the way out: whoever was walking stands in the hall, and its doors open.
      if (mounted.current && token === generation.current) reset();
    });
  }, [resetKey, reset, exitFrom, sceneError]);
  function hover(id: DoorId | null) { if (!busy) { setHovered(id); engine.current?.hover(id); } }
  function close() { const id = selected; reset(); if (id) requestAnimationFrame(() => { if (mounted.current) labels.current.get(id)?.focus({ preventScroll: true }); }); }

  return <section ref={root} tabIndex={-1} className={`hds-doors hds-gallery ${className}`} data-mood={mood} data-reduced={reduced} data-count={ids.length} data-selected={selected ?? undefined} data-status={status} data-fallback={!!sceneError} style={style} aria-label="Doors into my digital space" onKeyDown={event => { if (event.key === 'Escape' && selected) { event.preventDefault(); close(); } }}>
    <div className="hds-stage" ref={stage}>
      <canvas ref={canvas} className="hds-canvas" aria-hidden="true" />
      <div className="hds-labels">
        {ids.map(id => {
          const href = mode === 'enter' ? hrefForDoor?.(id) : undefined;
          const Control = href ? 'a' : 'button';
          return <Control key={id} href={href}
            ref={(element: HTMLButtonElement | HTMLAnchorElement | null) => { if (element) labels.current.set(id, element); else labels.current.delete(id); }}
            className={`hds-label ${hovered === id ? 'is-hovered' : ''}`} data-door={id}
            disabled={href ? undefined : status === 'loading' || busy}
            aria-disabled={href && busy ? true : undefined}
            aria-expanded={mode === 'preview' ? selected === id : undefined} aria-describedby={descriptionId}
            onClick={event => {
              if (href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
              if (href && status === 'loading') return;
              event.preventDefault();
              void choose(id);
            }}
            onPointerEnter={event => { if (event.pointerType !== 'touch') hover(id); }}
            onPointerLeave={() => hover(null)}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) hover(id); }}
            onBlur={() => hover(null)}>
            {mode === 'preview' && <span className="hds-number">0{DOOR_IDS.indexOf(id) + 1}</span>}<span className="hds-name">{DOOR_DETAILS[id].name}</span><span className="hds-description">{DOOR_DETAILS[id].description}</span>{mode === 'preview' && <span className="hds-invitation">{selected === id ? 'Close the door ×' : `${DOOR_DETAILS[id].invitation} ↗`}</span>}
          </Control>;
        })}
      </div>
      {status === 'loading' && !hideLoading && <div className="hds-loading" role="status"><span className="hds-loading-door" /><p>Entering the home…</p></div>}
      {!!sceneError && <p className="hds-fallback-message" role="status">{sceneError}</p>}
    </div>
    <div ref={veil} className="hds-entry-veil" aria-hidden="true" />
    {/* Entering is announced to screen readers only; the camera move says it to everyone else. Errors stay visible. */}
    {busy && status !== 'error' && status !== 'exiting' && <p className="hds-visually-hidden" role="status" aria-live="polite">{status === 'arrived' && selected ? `${DOOR_DETAILS[selected].name} is ready.` : selected ? `Entering ${DOOR_DETAILS[selected].name.toLowerCase()}…` : ''}</p>}
    {status === 'error' && <div className="hds-entry-status" role="status" aria-live="polite"><p>{navigationError}</p><button onClick={close}>Back to the doors</button></div>}
  </section>;
});
