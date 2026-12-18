import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildClock, CLOCK_BOUNDS } from '../../components/doors/art/clock';
import type { Clock } from '../../components/doors/art/clock';

/**
 * The closer look's 3D: its own renderer, studio light, the clock and a camera. Built once, the first
 * time it is wanted (or as soon as the pointer heads for the clock), compiled in the background, then
 * kept for the visit, so every later look opens at once.
 */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
/** Timings of each step, readable in the browser's performance panel. */
const step = (name: string, from: number) => { try { performance.measure(`clock:${name}`, { start: from }); } catch { /* old browsers */ } };

function buildEngine() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#ffd2a0', 2.6);
  const fill = new THREE.HemisphereLight('#fff1dc', '#5a3218', 0.9);
  scene.add(key, fill);
  const turntable = new THREE.Group();
  scene.add(turntable);
  const camera = new THREE.PerspectiveCamera(22, 0.66, 0.1, 50);
  camera.position.z = 8;
  let clock: Clock | null = null;
  const shiny: { material: THREE.MeshStandardMaterial; base: number }[] = [];
  const syncShine = () => { for (const { material, base } of shiny) material.envMapIntensity = base * scene.environmentIntensity; };
  // Built in small steps, each its own task, so getting it ready never holds the page up.
  const ready = (async () => {
    await breathe();
    let mark = performance.now();
    clock = buildClock('close');
    clock.contact.visible = false; // its shadow on the wall stays on the wall
    clock.group.position.y = -(CLOCK_BOUNDS.top + CLOCK_BOUNDS.bottom) / 2;
    turntable.add(clock.group);
    step('build', mark);
    await breathe();
    mark = performance.now();
    // A small studio environment is all the brass and the glass need to catch the light (128 px cube).
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 128 }).texture;
    pmrem.dispose();
    // The brass and the glass ask for more of it than the wood (their envMapIntensity), and that only
    // counts for a material's own envMap: they get one, scaled with the room's light in light().
    clock.group.traverse((object) => {
      const material = (object as THREE.Mesh).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) {
        if (!(m instanceof THREE.MeshStandardMaterial) || m.envMap || (m.metalness < 0.5 && !(m.transparent && m.roughness < 0.2))) continue;
        m.envMap = scene.environment;
        shiny.push({ material: m, base: m.envMapIntensity });
      }
    });
    syncShine();
    step('environment', mark);
    await breathe();
    mark = performance.now();
    await renderer.compileAsync(scene, camera).catch(() => undefined);
    step('compile', mark);
    await breathe();
    mark = performance.now();
    // One small render so the textures and geometry are on the GPU too before the first real frame.
    renderer.setSize(8, 12, false);
    renderer.render(scene, camera);
    step('warm-frame', mark);
    return clock;
  })();
  return {
    canvas, renderer, scene, turntable, camera, ready,
    /** The room's light on it: warm low sun from the left by day, the lamp's glow from below right at night. */
    light(night: boolean) {
      renderer.toneMappingExposure = night ? 0.95 : 1.05;
      scene.environmentIntensity = night ? 0.35 : 0.55;
      syncShine();
      key.color.set(night ? '#ffb46a' : '#ffd2a0'); key.intensity = night ? 2.2 : 2.6;
      key.position.set(night ? 2 : -2.5, night ? -0.6 : 1.8, 3);
      fill.color.set(night ? '#7f9cff' : '#fff1dc'); fill.intensity = night ? 0.7 : 0.9;
    },
  };
}
type Engine = ReturnType<typeof buildEngine>;
// undefined: not built yet; null: this browser cannot draw it (no WebGL), so there is no closer look.
let engine: Engine | null | undefined;
/** Get the closer look ready ahead of time (on the way to a click). Safe to call any number of times. */
export function prepareClock() {
  if (engine === undefined) {
    try { engine = buildEngine(); } catch { engine = null; }
  }
  return engine;
}
