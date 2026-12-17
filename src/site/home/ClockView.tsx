import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildClock, CLOCK_BOUNDS } from '../../components/doors/art/clock';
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
  const canvas = useRef<HTMLCanvasElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [time, setTime] = useState(() => spoken.format(new Date()));
  const closing = useRef<() => void>(() => undefined);

  useEffect(() => {
    const node = canvas.current!, box = canvasBox.current!, root = stage.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas: node, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = night ? 0.95 : 1.05;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = night ? 0.35 : 0.55;
    // The room's light on it: warm low sun from the left by day, the lamp's glow from below right at night.
    const key = new THREE.DirectionalLight(night ? '#ffb46a' : '#ffd2a0', night ? 2.2 : 2.6);
    key.position.set(night ? 2 : -2.5, night ? -0.6 : 1.8, 3);
    const fill = new THREE.HemisphereLight(night ? '#7f9cff' : '#fff1dc', '#5a3218', night ? 0.7 : 0.9);
    scene.add(key, fill);
    const clock = buildClock();
    clock.contact.visible = false; // its shadow on the wall stays on the wall
    const centreY = (CLOCK_BOUNDS.top + CLOCK_BOUNDS.bottom) / 2;
    clock.group.position.y = -centreY;
    const turntable = new THREE.Group();
    turntable.add(clock.group);
    scene.add(turntable);
    const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);

    function size() {
      // Layout size, not on-screen size: while it flies in the box is scaled, and the canvas must
      // still be drawn at its full size (or it comes out pixelated).
      const width = box.clientWidth, height = box.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const tall = (CLOCK_BOUNDS.top - CLOCK_BOUNDS.bottom) * 1.08;
      camera.position.z = tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.updateProjectionMatrix();
    }
    size();
    const resize = new ResizeObserver(size);
    resize.observe(box);

    // Turn from the wall's angle to facing us as it comes forward (and back again as it goes).
    let yaw = WALL_YAW, yawFrom = WALL_YAW, yawTo = 0, yawStart = performance.now(), yawMs = reduced ? 1 : OPEN_MS;
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    let first = true;
    renderer.setAnimationLoop((now) => {
      const t = Math.min(1, (now - yawStart) / yawMs);
      yaw = yawFrom + (yawTo - yawFrom) * ease(t);
      turntable.rotation.y = yaw;
      turntable.rotation.x = 0.04 * (1 - Math.abs(yaw / WALL_YAW));
      clock.swing(reduced);
      if (clock.tick()) {
        if (!first) clockTick();
        first = false;
        setTime(spoken.format(new Date()));
      }
      renderer.render(scene, camera);
    });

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
    if (!reduced) {
      box.animate([{ transform: flight() }, { transform: 'none' }], { duration: OPEN_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    } else yaw = 0;
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 120 : 320, easing: 'ease-out', fill: 'both' });
    closeButton.current?.focus({ preventScroll: true });

    let closed = false;
    closing.current = () => {
      if (closed) return;
      closed = true;
      yawFrom = yaw; yawTo = WALL_YAW; yawStart = performance.now(); yawMs = reduced ? 1 : CLOSE_MS;
      const done = () => onClosed();
      if (reduced) { root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' }).onfinish = done; return; }
      box.animate([{ transform: 'none' }, { transform: flight() }], { duration: CLOSE_MS, easing: 'cubic-bezier(0.55, 0, 0.75, 0.35)', fill: 'both' }).onfinish = done;
      root.querySelector<HTMLElement>('.clock-view-backdrop')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, fill: 'both' });
      root.querySelector<HTMLElement>('.clock-view-caption')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' });
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closing.current(); };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      resize.disconnect();
      renderer.setAnimationLoop(null);
      scene.environment?.dispose(); pmrem.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        materials.forEach((material) => { (material as THREE.MeshStandardMaterial).map?.dispose(); material.dispose(); });
      });
      renderer.dispose();
    };
  // The view lives for one look at the clock; where it came from is fixed for that look.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="clock-view" ref={stage} role="dialog" aria-modal="true" aria-label="Hassan’s clock" data-theme-night={night || undefined} onClick={() => closing.current()}>
      <div className="clock-view-backdrop" aria-hidden="true" />
      <div className="clock-view-clock" ref={canvasBox}>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <p className="clock-view-caption" aria-live="off">
        <span className="clock-view-time">{time}</span>
        <span className="clock-view-where">in Riyadh, where Hassan is</span>
      </p>
      <button ref={closeButton} className="clock-view-close" type="button" aria-label="Put the clock back on the wall" data-press="hi75-soft" onClick={(event) => { event.stopPropagation(); closing.current(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
