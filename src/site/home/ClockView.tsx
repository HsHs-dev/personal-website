import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CLOCK_BOUNDS } from '../../components/doors/art/clock';
import type { Clock } from '../../components/doors/art/clock';
import { prepareClock } from './clockEngine';
import { clockTick, preloadTick } from '../sound';

export interface ClockRect { left: number; top: number; width: number; height: number }

const spoken = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit', second: '2-digit' });
// On the wall the clock is turned to face out of the right-hand wall: mostly towards the left.
const WALL_YAW = -0.85;
const OPEN_MS = 720, CLOSE_MS = 520;

/**
 * The hall clock, taken off the wall: it lifts from where it hangs, turns to face you and comes to the
 * middle of the screen, big, ticking (a real recorded tick each second) with its pendulum swinging.
 * Click anywhere, press Escape or the close button, and it goes back on the wall.
 */
export default function ClockView({ from, night, onClosed }: { from: ClockRect; night: boolean; onClosed: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvasBox = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [time, setTime] = useState(() => spoken.format(new Date()));
  const closing = useRef<() => void>(() => undefined);

  useEffect(() => {
    const box = canvasBox.current!, root = stage.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = prepareClock();
    if (!engine) { onClosed(); return; } // no WebGL here: no closer look to show
    const { canvas, renderer, scene, turntable, camera, ready: compiled, light } = engine;
    let clock: Clock | null = null;
    light(night);
    box.appendChild(canvas);

    function size() {
      // Layout size, not on-screen size: while it flies in the box is scaled, and the canvas must
      // still be drawn at its full size (or it comes out pixelated).
      const width = box.clientWidth, height = box.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Far enough back that the whole clock fits, its height and its width.
      const tall = (CLOCK_BOUNDS.top - CLOCK_BOUNDS.bottom) * 1.08, wide = CLOCK_BOUNDS.halfWidth * 2 * 1.08;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max(tall / 2 / tan, wide / 2 / (tan * camera.aspect));
      camera.updateProjectionMatrix();
    }
    const resize = new ResizeObserver(size);
    resize.observe(box);

    // Turn from the wall's angle to facing us as it comes forward (and back again as it goes).
    let yaw = WALL_YAW, yawFrom = WALL_YAW, yawTo = 0, yawStart = performance.now(), yawMs = reduced ? 1 : OPEN_MS;
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    let first = true;
    const frame = (now: number) => {
      const t = Math.min(1, (now - yawStart) / yawMs);
      yaw = yawFrom + (yawTo - yawFrom) * ease(t);
      turntable.rotation.y = yaw;
      turntable.rotation.x = 0.04 * (1 - Math.abs(yaw / WALL_YAW));
      if (!clock) return;
      clock.swing(reduced);
      if (clock.tick()) {
        if (!first) clockTick();
        first = false;
        setTime(spoken.format(new Date()));
      }
      renderer.render(scene, camera);
    };

    // The flight: from the clock's place on the wall to the middle of the screen.
    const flight = () => {
      const target = box.getBoundingClientRect();
      const sx = from.width / target.width, sy = from.height / target.height;
      const s = Math.min(sx, sy) * 1.08;
      const dx = from.left + from.width / 2 - (target.left + target.width / 2);
      const dy = from.top + from.height / 2 - (target.top + target.height / 2);
      return `translate(${dx}px, ${dy}px) scale(${s})`;
    };
    preloadTick();
    clockTick(); // wakes the sound up if this click was the page's first
    // The room dims at once; the clock sets off only once its shaders are ready, so its flight never
    // stutters on a first frame that is still compiling.
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 120 : 320, easing: 'ease-out', fill: 'both' });
    closeButton.current?.focus({ preventScroll: true });
    let ready = false, closed = false, disposed = false;
    void compiled.then((built) => {
      if (disposed || closed) return;
      clock = built;
      ready = true;
      size();
      yawStart = performance.now();
      if (reduced) yaw = yawFrom = yawTo = 0;
      frame(yawStart);
      try { performance.measure('clock:first-frame', { start: yawStart }); } catch { /* old browsers */ }
      box.style.visibility = 'visible';
      if (!reduced) box.animate([{ transform: flight() }, { transform: 'none' }], { duration: OPEN_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      renderer.setAnimationLoop(frame);
    });

    closing.current = () => {
      if (closed) return;
      closed = true;
      const done = () => onClosed();
      if (reduced || !ready) { root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).onfinish = done; return; }
      yawFrom = yaw; yawTo = WALL_YAW; yawStart = performance.now(); yawMs = CLOSE_MS;
      box.animate([{ transform: 'none' }, { transform: flight() }], { duration: CLOSE_MS, easing: 'cubic-bezier(0.55, 0, 0.75, 0.35)', fill: 'both' }).onfinish = done;
      root.querySelector<HTMLElement>('.clock-view-backdrop')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, fill: 'both' });
      root.querySelector<HTMLElement>('.clock-view-caption')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' });
    };
    // Escape puts it back; Tab stays on the one control in here (the close button).
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closing.current();
      else if (event.key === 'Tab') { event.preventDefault(); closeButton.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      disposed = true;
      window.removeEventListener('keydown', onKey);
      resize.disconnect();
      renderer.setAnimationLoop(null);
      // The engine stays, ready for the next look; only its canvas leaves the page.
      canvas.remove();
    };
  // Where it came from and the light are fixed for one look at the clock.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="clock-view" ref={stage} role="dialog" aria-modal="true" aria-label="Hassan’s clock" data-theme-night={night || undefined} onClick={() => closing.current()}>
      <div className="clock-view-backdrop" aria-hidden="true" />
      <div className="clock-view-clock" ref={canvasBox} style={{ visibility: 'hidden' }} />
      <p className="clock-view-caption" aria-live="off">
        <span className="clock-view-time">{time}</span>
        <span className="clock-view-where">Time where I am</span>
      </p>
      <button ref={closeButton} className="clock-view-close" type="button" aria-label="Put the clock back on the wall" data-press="hi75-soft" onClick={(event) => { event.stopPropagation(); closing.current(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
