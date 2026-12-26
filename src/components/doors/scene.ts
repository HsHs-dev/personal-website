import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDoorModel } from './art/models';
import { WINDOW_PANES, contactShadowTexture, createWindowGobo, plasterTexture } from './art/light';
import { createSideWall } from './art/sidewall';
import { createOcclusion } from './art/occlusion';
import { createLectern } from './art/lectern';
import { createNuke } from './art/nuke';
import { createWallScreen } from './art/screen';
import { bookBeside, BUTTON_LEFT, nameHalf, planHall, UPPER, type HallSpace } from './layout';
import { createPlates } from './plates';
import { DOOR_IDS, PAUSED } from './catalog';
import { entryFrame, ENTER_DURATION, REDUCED_ENTER_DURATION } from './transition';
import type { DoorId, DoorMood, HallReport, HallTelevision } from './types';

interface SceneOptions {
  canvas: HTMLCanvasElement;
  container: HTMLDivElement;
  labels: Map<DoorId, HTMLElement>;
  ids: readonly DoorId[];
  veil: HTMLDivElement;
  mood: DoorMood;
  reducedMotion: boolean;
  maxPixelRatio: number;
  /** Frame the doors inside a room: a wall behind them and the floor line at this fraction of the height. */
  hall?: HallSpace | null;
  /** In the hall: where the floor line falls (px from the top), how tall the floor is, the arrangement, the side wall's width,
   *  and where its clock and lamp are on screen (for the page's own controls over them). */
  onHallLayout?: (layout: HallReport) => void;
  /** During a doorway move: how far the camera has travelled into the door (0 out in the hall, 1 in the doorway). */
  onTravel?: (travel: number) => void;
  /** In the hall: where the window's light falls on the floor in front of the doors, in stage pixels. */
  onFloorLight?: (panes: [number, number][][]) => void;
  television?: HallTelevision;
  onSelect: (id: DoorId) => void;
  onHover: (id: DoorId | null) => void;
  onError: (error: Error) => void;
  /** Whether nobody waits for this hall any more. */
  abandoned: () => boolean;
}

/** The colour each room's doorway fills the view with, going in and coming out. */
const VEIL: Record<DoorId, string> = { about: '#f4ecdd', work: '#e4e5da', library: '#49392f', garden: '#172f30' };
const NIGHT_VEIL: Record<DoorId, string> = { about: '#0e1120', work: '#18110d', library: '#1c100e', garden: '#0c1a1a' };
const EXIT_DURATION = 0.9;

/**
 * Yield to the browser so loading animations keep moving while the hall is built, but only once the
 * build has held the page for most of a frame. (A timer waits at least 4 ms each time, which over the
 * hall's seventy-odd textures was a third of a second of doing nothing; a message does not wait.)
 */
let heldSince = 0;
const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel();
const waiting: (() => void)[] = [];
if (channel) channel.port1.onmessage = () => waiting.shift()?.();
const breathe = () => {
  if (performance.now() - heldSince < 10) return Promise.resolve();
  return new Promise<void>(resolve => {
    const go = () => { heldSince = performance.now(); resolve(); };
    // (Two halls may be on their way at once, each waiting for its own turn.)
    if (channel) { waiting.push(go); channel.port2.postMessage(0); } else setTimeout(go, 0);
  });
};

/**
 * Builds the scene in small steps (one door at a time) and compiles its shaders in parallel
 * before the first frame, so building it never freezes the page.
 */
export async function createDoorScene(options: SceneOptions) {
  const { canvas, container, labels, ids, veil } = options;
  const hall = options.hall ?? null;
  // Timings of each step of the build, readable in the browser's performance panel (and by us, to
  // check how long each step takes on real devices).
  const step = (name: string, from: number) => { try { performance.measure(`hall:${name}`, { start: from }); } catch { /* old browsers */ } return performance.now(); };
  let mark = performance.now();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // A hall nobody waits for any more is put away at its next step: two would draw over each other.
  let putAway = () => renderer.dispose();
  const takeTurn = async () => {
    await breathe();
    if (!options.abandoned()) return;
    putAway();
    throw new DOMException('Door scene abandoned', 'AbortError');
  };
  renderer.setClearColor(0x000000, 0);
  // Asking whether each shader compiled well makes the page wait for it: only while developing.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  // Development only: lets the browser tests read frame statistics.
  if (import.meta.env.DEV) Object.assign(window, { __hdsRenderer: renderer });
  let pixelRatio = Math.max(1, Math.min(window.devicePixelRatio, options.maxPixelRatio, container.clientWidth <= 760 ? 1.5 : 2));
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  // In the hall, a neutral tone map keeps the afternoon orange honest.
  // PCF soft shadows: no light leaking where parts overlap (variance maps leaked on the sunlit door), and cheaper.
  renderer.shadowMap.type = THREE.PCFShadowMap; // with a radius below: soft edges, no light leaking
  renderer.toneMapping = hall ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = hall ? 1.04 : 1.02;
  const scene = new THREE.Scene();
  // A soft studio environment gives brass, glass and varnish something real to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = environment;
  // In the hall the studio environment is kept low: it is neutral, and too much of it turns shade grey.
  scene.environmentIntensity = hall ? 0.18 : 0.4;
  const backdrop = new THREE.Color();
  scene.background = backdrop;
  const camera = new THREE.OrthographicCamera(-8, 8, 4, -4, .1, 60);
  const sun = new THREE.DirectionalLight('#fff1d8', 3.2);
  sun.position.set(-4, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); // its shadows are soft anyway: a quarter of the pixels
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 12, bottom: -10, near: .5, far: 35 });
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.0001;
  sun.shadow.radius = 4;
  sun.shadow.intensity = .35;
  const hemisphere = new THREE.HemisphereLight('#fff6e5', '#b7a68b', 2.1);
  const fill = new THREE.DirectionalLight('#d9e7dc', .7);
  fill.position.set(6, 4, 4);
  scene.add(sun, hemisphere, fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#85724d', opacity: .17 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.012;
  floor.receiveShadow = true;
  scene.add(floor);

  // The hall: a plaster wall just behind the doors, and afternoon sun through a window the visitor never sees.
  // The window is a spotlight carrying a window-shaped texture, so its light lands on the wall and the
  // doors as four panes, and the doors cut real soft shadows out of it.
  const hallParts = hall ? await (async () => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.MeshStandardMaterial({ color: '#d6a377', roughness: 1, bumpMap: plasterTexture(), bumpScale: 0.6 }));
    wall.position.set(0, 30, -1.32);
    wall.receiveShadow = true;
    const light = new THREE.SpotLight('#ffa63f', 0, 0, 0.2, 0.05, 0);
    const gobo = createWindowGobo();
    light.map = gobo.texture;
    light.castShadow = true;
    light.shadow.mapSize.set(1536, 1536);
    light.shadow.radius = 3;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.03;
    light.shadow.camera.near = 8;
    light.shadow.camera.far = 70;
    const contact = contactShadowTexture();
    const contactMaterial = new THREE.MeshBasicMaterial({ map: contact, color: '#2a0d02', transparent: true, opacity: 0.6, depthWrite: false });
    const contacts = ids.map(() => {
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.9), contactMaterial);
      quad.renderOrder = -1;
      scene.add(quad);
      return quad;
    });
    // A skirting board where wall meets floor, and (when the doors stack) a landing for the top row.
    const timber = new THREE.MeshStandardMaterial({ color: '#7d3f1f', roughness: 0.7 });
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(160, 0.32, 0.1), timber);
    skirting.position.set(0, 0.16, -1.26);
    const landing = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(160, 0.38, 2.5), new THREE.MeshStandardMaterial({ color: '#9c5a33', roughness: 0.75 }));
    deck.position.set(0, 5.51, -0.05);
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(160, 0.07, 0.06), new THREE.MeshStandardMaterial({ color: '#c07a4a', roughness: 0.6 }));
    nosing.position.set(0, 5.68, 1.21);
    const upperSkirting = skirting.clone();
    upperSkirting.position.y = 5.86;
    landing.add(deck, nosing, upperSkirting);
    for (const part of [skirting, deck, nosing, upperSkirting]) { part.receiveShadow = true; part.castShadow = part === deck; }
    scene.add(wall, skirting, landing, light, light.target);
    // The right-hand wall, its clock and its pull-chain lamp (off by day, a warm pool at night), built in
    // a task of its own.
    await takeTurn();
    const side = createSideWall(scene);
    // The guest book's lectern, right of the Garden door (it brings its own soft shadows).
    const lectern = createLectern();
    scene.add(lectern.group);
    const nuke = createNuke();
    scene.add(nuke.group);
    const television = options.television ? createWallScreen(options.television) : null;
    if (television) scene.add(television.group);
    return { wall, light, contacts, landing, gobo, side, lamp: side.lampLight, lectern, nuke, television };
  })() : null;

  // Ambient occlusion in the hall: the creases where things meet the wall, the floor and each other.
  // Its floor is the hall's own: from the back wall forward, and only as far as the corner (beyond it
  // the side wall is painted in perspective, and a floor there would shade it all).
  const occlusionFloor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  occlusionFloor.rotation.x = -Math.PI / 2;
  occlusionFloor.visible = false;
  if (hall) scene.add(occlusionFloor);
  const occlusion = hall ? createOcclusion(renderer, scene, camera, [occlusionFloor, ...(hallParts?.side.occlusionStandIns ?? [])]) : null;
  const plates = hallParts ? createPlates(renderer, scene, camera, hallParts.light, hallParts.gobo.texture) : null;
  mark = step('build-room', mark);
  // Artwork resources are owned by this scene, never shared across mounts.
  const models: { id: DoorId; model: ReturnType<typeof createDoorModel> }[] = [];
  for (const id of ids) {
    await takeTurn();
    const model = createDoorModel(DOOR_IDS.indexOf(id));
    scene.add(model.root);
    models.push({ id, model });
  }
  let disposed = false;
  let reduced = options.reducedMotion;
  let elapsed = 0;
  let travel = 0;
  let last = performance.now();
  let baseHeight = 6.6;
  const baseTarget = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const offset = new THREE.Vector3(); // reused every frame of an entry, so nothing is allocated mid-move
  // An entry plays the camera into a door; an exit (reverse) plays it back out of one, the door closing behind.
  let entry: { id: DoorId; elapsed: number; duration: number; reduced: boolean; reverse?: boolean; resolve: () => void; reject: (reason: Error) => void } | null = null;
  let locked = false;
  let visible = true;
  // Draw only when something changed: a still hall costs nothing per frame, and shadows (the
  // expensive part) are recomputed only when a door actually moves.
  let dirty = true;
  // Living details (tree, fireflies) run only while this device keeps up. Judged on the typical length of
  // frames that drew the scene, against this display's own pace (60 Hz, 120 Hz, or a power-saving 30),
  // over a couple of seconds, so a single hiccup never switches them off.
  // The display's pace is read from every frame, drawn or idle, as the low tenth of a few seconds of
  // them, never from the single shortest: browsers now and then deliver one short frame (catching up
  // after a long one), and measured against that every ordinary frame looked slow, so over a long visit
  // the hall gave up its shading, its sharpness and at last its fireflies on devices that were fine.
  // While the clock is taken down to look at, the hall behind the blur holds still: nothing to draw.
  let clockAway = false;
  let swayOn = true, beat = false, lastSway = 0, drewLastFrame = false, retryAt = 0, rest = 20000, slowStreak = 0;
  const samples: number[] = [], ticks: number[] = [];
  let pace = 1 / 60;
  function tick(interval: number) {
    if (interval > 0.5) return; // a paused or hidden tab
    ticks.push(interval);
    if (ticks.length < 120) return;
    const low = [...ticks].sort((a, b) => a - b)[12];
    ticks.length = 0;
    // A faster display shows at once; a slower reading is believed only gradually (a busy few seconds
    // must not convince it the screen is slow).
    pace = Math.min(Math.max(low, 1 / 240), pace * 1.02, 1 / 24);
  }
  function pause() { swayOn = false; samples.length = 0; slowStreak = 0; retryAt = performance.now() + rest; rest = Math.min(rest * 2, 120000); }
  function judge(interval: number) {
    if (interval > 0.5) return; // a paused or hidden tab, not a slow device
    // A run of very slow frames needs no further evidence.
    slowStreak = interval > 0.1 ? slowStreak + 1 : 0;
    if (slowStreak >= 8) { pause(); return; }
    samples.push(interval);
    if (samples.length < 90) return;
    const typical = [...samples].sort((a, b) => a - b)[45];
    samples.length = 0;
    // Missing the display's refresh: first a little sharpness, and only when already at 1x
    // let the living details rest. Smoothness comes before resolution.
    if (typical > 0.05 || typical > pace * 1.35) {
      if (pixelRatio > 1.01) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); fit(); }
      // With the hall kept, a frame costs so little that a slow one is nearly always something else on
      // the page or the device: only a real crawl stops the tree and the fireflies.
      else if (typical > 0.05 || (!plates && typical > pace * 1.7)) pause();
    }
  }
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const invalidate = (shadows = false) => { dirty = true; if (shadows) { renderer.shadowMap.needsUpdate = true; occlusion?.invalidate(); } };

  // The hall is lit once and kept (see plates.ts); a change to the room or its light has it lit again.
  // Until things hold still for a moment (a window being resized) it is drawn the long way.
  let relitAt = -Infinity;
  const relight = () => { plates?.drop(); relitAt = performance.now(); invalidate(true); };
  // A change of mood: the hall as it was fades out over the hall as it is now. 1 when done.
  let fade = 1;
  /** The few things that move while the camera stands still: only their part of the screen is drawn anew. */
  const movers: { displaced: () => boolean; kept: boolean; rect: { x: number; y: number; w: number; h: number } | null }[] = [];

  let moodInitialized = false;
  let moodTransition: { elapsed: number; apply: (t: number) => void } | null = null;
  const moodColors = [backdrop, sun.color, hemisphere.color, hemisphere.groundColor, fill.color, floor.material.color, ...(hallParts ? [hallParts.light.color, (hallParts.wall.material as THREE.MeshStandardMaterial).color, hallParts.side.wallMaterial.color, hallParts.side.occlusionMaterial.color] : []), ...(occlusion ? [occlusion.tint] : [])];
  let nightness = 0;
  const moodNumbers = () => [sun.intensity, hemisphere.intensity, fill.intensity, floor.material.opacity, hallParts?.light.intensity ?? 0, hallParts?.lamp.intensity ?? 0, nightness, scene.environmentIntensity];
  // Polished brass and glass need something to reflect. The hall keeps the shared environment low (more of
  // it greys the shade), so these few materials carry their own copy of it, kept in step with the mood
  // (dim at night): a material's envMapIntensity only counts for its own envMap, never the scene's.
  const shiny: { material: THREE.MeshStandardMaterial; base: number }[] = [];
  const SHINE = 3.6; // the hall's day environment (0.18) brings brass to about two thirds of its own
  function syncShine() {
    for (const { material, base } of shiny) material.envMapIntensity = base * scene.environmentIntensity * SHINE;
  }
  function applyNumbers(values: number[]) {
    [sun.intensity, hemisphere.intensity, fill.intensity, floor.material.opacity] = values;
    if (hallParts) {
      [hallParts.light.intensity, hallParts.lamp.intensity, nightness, scene.environmentIntensity] = [values[4], values[5], values[6], values[7]];
      hallParts.side.setNight(nightness);
      hallParts.television?.setNight(nightness);
    }
    syncShine();
  }
  let currentMood: DoorMood | null = null;
  function setMood(mood: DoorMood) {
    // The same mood again is not a change: no relighting, no shadow pass.
    if (mood === currentMood) return;
    currentMood = mood;
    const crossfade = !!plates?.ready && moodInitialized && !reduced && !entry && travel === 0;
    if (crossfade) { drawKept(); plates!.keep(); }
    const before = moodColors.map(color => color.clone());
    const numbersBefore = moodNumbers();
    const night = mood === 'night';
    const afternoon = mood === 'afternoon';
    // Afternoon: low orange sun from an unseen window on the left, the page itself is the wall behind.
    scene.background = afternoon ? null : backdrop;
    backdrop.set(night ? '#122b34' : '#f5f0e2');
    sun.color.set(afternoon ? '#ffb877' : night ? '#d2e6ed' : '#f4ecdd');
    sun.intensity = afternoon ? 3.1 : night ? 1.65 : 2.7;
    sun.position.set(afternoon ? -11 : -4, afternoon ? 6.5 : 9, 7);
    hemisphere.color.set(afternoon ? '#ffe3c2' : night ? '#b4c2c0' : '#eee6d7');
    hemisphere.groundColor.set(afternoon ? '#c99b72' : night ? '#2d3d46' : '#dfd3bf');
    hemisphere.intensity = afternoon ? 1.7 : night ? 1.55 : 1.8;
    fill.color.set(afternoon ? '#ffd2a6' : night ? '#ffce84' : '#d9e2dc');
    fill.intensity = afternoon ? .55 : night ? 1.15 : .7;
    floor.material.color.set(afternoon ? '#6b2f0e' : night ? '#172f30' : '#343b39');
    floor.material.opacity = afternoon ? .3 : night ? .35 : .17;
    if (hallParts) {
      // Direct sun only through the window; the rest of the hall is lit by warm bounce.
      // The window side also lights the whole hall softly: this gives every door its form and a soft
      // shadow on the wall, not just the one in the sunbeam.
      sun.intensity = afternoon ? 1.15 : sun.intensity;
      sun.color.set(afternoon ? '#ffbd8a' : sun.color.getStyle());
      sun.shadow.intensity = afternoon ? 0.6 : 0.35;
      sun.castShadow = true;
      hemisphere.color.set(afternoon ? '#ffcf9e' : hemisphere.color.getStyle());
      hemisphere.groundColor.set(afternoon ? '#7a3a1c' : hemisphere.groundColor.getStyle());
      hemisphere.intensity = afternoon ? 1.35 : hemisphere.intensity;
      fill.intensity = afternoon ? 0.25 : fill.intensity;
      hallParts.light.intensity = afternoon ? 4.2 : night ? 0 : 3;
      floor.visible = false;
      if (night) {
        // A full moon through the same window: cool, pale and low, the tree's shadow still moving in it.
        // Everything else is the blue of a room at night, and the lamp's warm pool on the right.
        scene.background = null;
        hallParts.light.color.set('#8fb2ff');
        hallParts.light.intensity = 5.2;
        sun.color.set('#6f8ad6'); sun.intensity = 0.42; sun.shadow.intensity = 0.55;
        hemisphere.color.set('#3b5bc4'); hemisphere.groundColor.set('#10131f'); hemisphere.intensity = 0.95;
        fill.color.set('#ffb36b'); fill.intensity = 0.06;
        hallParts.lamp.intensity = 11;
        scene.environmentIntensity = 0.05;
        // Under the moon the warm plaster reads cool and grey.
        (hallParts.wall.material as THREE.MeshStandardMaterial).color.set('#ab9c9a');
        hallParts.side.wallMaterial.color.set('#ab9c9a');
        hallParts.side.occlusionMaterial.color.set('#06081a');
        occlusion?.tint.set('#06081a');
        nightness = 1;
      } else {
        hallParts.light.color.set('#ffa63f');
        hallParts.lamp.intensity = 0;
        scene.environmentIntensity = 0.18;
        (hallParts.wall.material as THREE.MeshStandardMaterial).color.set('#d6a377');
        hallParts.side.wallMaterial.color.set('#d6a377');
        hallParts.side.occlusionMaterial.color.set('#2a0d02');
        occlusion?.tint.set('#2a0d02');
        nightness = 0;
      }
    }
    for (const { model } of models) model.root.traverse(object => {
      if (object instanceof THREE.PointLight) {
        object.userData.dayIntensity ??= object.intensity;
        object.intensity = Number(object.userData.dayIntensity) * (night ? (hallParts ? 0.42 : 1.6) : 1);
      }
    });
    const after = moodColors.map(color => color.clone()), numbersAfter = moodNumbers();
    // (Out of sight there is nothing to change slowly: it is lit for good at once.)
    if (moodInitialized && !reduced && !crossfade && visible) {
      const apply = (t: number) => {
        moodColors.forEach((color, i) => color.copy(before[i]).lerp(after[i], t));
        applyNumbers(numbersBefore.map((value, i) => THREE.MathUtils.lerp(value, numbersAfter[i], t)));
      };
      moodTransition = { elapsed: 0, apply }; apply(0);
    } else { moodTransition = null; hallParts?.side.setNight(nightness); hallParts?.television?.setNight(nightness); }
    syncShine();
    moodInitialized = true;
    relight();
    // Nothing else is changing: light the new mood straight away, and fade into it.
    if (crossfade) { relitAt = -Infinity; fade = 0; }
  }

  function positionLabels() {
    const point = new THREE.Vector3();
    for (const { id, model } of models) {
      point.set(model.root.position.x, model.root.position.y - .12, .35).project(camera);
      const label = labels.get(id);
      if (label) { label.style.left = `${(point.x * .5 + .5) * container.clientWidth}px`; label.style.top = `${(-point.y * .5 + .5) * container.clientHeight}px`; }
    }
  }

  /**
   * A picture of the lectern (or the red button) alone, lit as the hall is now, for the page to stand on the floor when the
   * doors are stacked (no room beside them). Only scripts/hall-pictures.mjs asks for it: visitors get the
   * file it wrote, not a second 3D context of their own.
   */
  async function pictureOf(what: 'lectern' | 'nuke'): Promise<string | null> {
    if (!hallParts || disposed) return null;
    const group = hallParts[what].group, parent = group.parent, at = group.position.clone(), shown = group.visible;
    const mini = new THREE.Scene();
    mini.environment = environment;
    mini.environmentIntensity = scene.environmentIntensity;
    const key = new THREE.DirectionalLight(sun.color, sun.intensity * 0.9);
    key.position.set(-5, 7, 6);
    mini.add(hemisphere.clone(), key, fill.clone());
    if (nightness > 0.5) { const glow = new THREE.PointLight('#ffb15c', 9, 5, 2); glow.position.set(0.9, 2.3, 1.2); mini.add(glow); }
    mini.add(group);
    group.position.set(0, 0, 0);
    group.visible = true;
    // On the page's floor there is no wall behind it: no shade on one (taken out, not hidden, so it
    // does not count towards the picture's framing either).
    const shade = group.getObjectByName(what + '-wall-shade');
    if (shade) group.remove(shade);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const tall = size.y * 1.08, wide = Math.max(size.x * 1.12, tall * 0.72);
    const shot = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall / 2, -tall / 2, 0.1, 100);
    shot.position.copy(centre).add(new THREE.Vector3(0, 2.3, 26).normalize().multiplyScalar(30));
    shot.lookAt(centre);
    shot.updateProjectionMatrix();
    const px = 220, ratio = wide / tall;
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    try {
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.setSize(Math.round(px * ratio), px, false);
      r.toneMapping = renderer.toneMapping;
      r.toneMappingExposure = renderer.toneMappingExposure;
      r.outputColorSpace = renderer.outputColorSpace;
      r.setClearColor(0x000000, 0);
      r.render(mini, shot);
      const url = r.domElement.toDataURL('image/webp', 0.92);
      return url;
    } catch {
      return null;
    } finally {
      r.dispose();
      r.forceContextLoss();
      parent?.add(group);
      if (shade) group.add(shade);
      group.position.copy(at);
      group.visible = shown;
      group.updateMatrixWorld(true);
      invalidate(true);
    }
  }

  let report: HallReport | null = null;
  let fitted = '';
  function fit() {
    // A hidden hall (while a room is open) keeps its last layout: no shrinking to nothing and back.
    if (!container.clientWidth || !container.clientHeight) return;
    const width = container.clientWidth, height = container.clientHeight;
    const plan = hall ? planHall(width, height, ids.length, hall) : null;
    const upper = hall ? UPPER : 5.7;
    const grid = plan ? plan.grid : width <= 1000 && ids.length > 2;
    const aspect = width / height;
    const side = plan?.side ?? 0, floorPx = plan?.floor ?? 0, floorFraction = floorPx / height;
    if (plan) baseHeight = height / plan.unit;
    const columns = grid ? 2 : ids.length;
    if (!hall) baseHeight = Math.max(grid ? 10.5 : 6.6, (columns === 2 ? 7.1 : columns * 3.35 + 1.1) / aspect);
    const labelHalfWidth = nameHalf(width, side, grid);
    const unitPx = height / baseHeight;
    // Columns far enough apart that their labels never touch, close enough to stay on screen.
    const gridX = Math.max(1.3, Math.min(Math.max(2.6, (labelHalfWidth + 8) / unitPx), ((width - side) / 2 - labelHalfWidth - 4) / unitPx));
    camera.left = -baseHeight * aspect / 2; camera.right = baseHeight * aspect / 2;
    camera.top = baseHeight / 2; camera.bottom = -baseHeight / 2;
    // Look a little right of the doors, so they stand centred on the back wall left of the side wall.
    baseTarget.set(side / 2 / unitPx, grid ? 4.9 : 1.6, 0);
    if (hall) {
      // Place the floor line (y = 0) at the requested height of the stage.
      const view = new THREE.Vector3();
      baseTarget.y = (floorFraction - 0.5) * baseHeight;
      for (let i = 0; i < 3; i++) {
        camera.left = -baseHeight * aspect / 2; camera.right = baseHeight * aspect / 2; camera.top = baseHeight / 2; camera.bottom = -baseHeight / 2;
        camera.position.copy(baseTarget).add(new THREE.Vector3(0, 2.3, 26)); camera.lookAt(baseTarget); camera.zoom = 1;
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        const at = -view.set(0, 0, 0).project(camera).y * 0.5 + 0.5;
        baseTarget.y += (floorFraction - at) * baseHeight;
      }
    }
    models.forEach(({ model }, i) => { const [x, y] = plan?.doors[i] ?? [grid ? (i % 2 ? gridX : -gridX) : (i - (ids.length - 1) / 2) * 3.35, grid && i < 2 ? upper : 0]; model.root.position.set(x, y, 0); });
    if (!locked) {
      camera.position.copy(baseTarget).add(new THREE.Vector3(0, 2.3, 26));
      camera.lookAt(baseTarget); camera.zoom = 1;
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // Shown again at the size it had (coming back from a room): everything kept still fits.
    const size = `${width} ${height} ${pixelRatio}`;
    if (size !== fitted) {
      fitted = size;
      renderer.setSize(width, height, false);
      occlusion?.setSize(width * pixelRatio, height * pixelRatio);
      plates?.setSize(canvas.width, canvas.height);
      relight();
    }
    invalidate(true);
    positionLabels();
    if (hallParts) {
      const xs = models.map(({ model }) => model.root.position.x);
      const left = Math.min(...xs);
      // A window in a side wall off to the left; a low sun. Its light crosses the floor and climbs the wall
      // over the left doors, and every door throws a long shadow to the right.
      const spacing = xs.length > 1 ? Math.abs(xs[1] - xs[0]) : 3.35;
      const aim = grid ? new THREE.Vector3(left + 0.6, upper + 1.2, -1.32) : new THREE.Vector3(left - 0.2 + spacing * 0, 1.7, -1.32);
      hallParts.light.target.position.copy(aim);
      hallParts.light.position.copy(aim).add(new THREE.Vector3(-22, 7, 15));
      hallParts.light.angle = grid ? 0.19 : 0.2;
      hallParts.light.target.updateMatrixWorld();
      hallParts.landing.visible = grid;
      hallParts.landing.position.y = upper - 5.7;
      // The side wall, from the back wall's own corner: its foot and skirting continue the back wall's.
      // Measured with the camera at rest, even if a doorway move has it elsewhere right now.
      const rest = new THREE.OrthographicCamera(camera.left, camera.right, camera.top, camera.bottom, camera.near, camera.far);
      rest.position.copy(baseTarget).add(new THREE.Vector3(0, 2.3, 26)); rest.lookAt(baseTarget); rest.updateProjectionMatrix(); rest.updateMatrixWorld();
      const toScreen = (point: THREE.Vector3) => { const p = point.clone().project(rest); return { x: (p.x * 0.5 + 0.5) * width, y: (-p.y * 0.5 + 0.5) * height }; };
      const forward = new THREE.Vector3(); rest.getWorldDirection(forward);
      const toWorld = (x: number, y: number, depth: number) => {
        const origin = new THREE.Vector3((x / width) * 2 - 1, -(y / height) * 2 + 1, -1).unproject(rest);
        return origin.addScaledVector(forward, (depth - origin.z) / forward.z);
      };
      const edge = baseTarget.x + (width / 2 - side) / unitPx;
      const corner = width - side;
      // The AO's floor: from far left to the corner, from the back wall to the front of the scene.
      occlusionFloor.scale.set(edge + 80, 6, 1);
      occlusionFloor.position.set((edge - 80) / 2, -0.012, -1.32 + 3);
      const foot = toScreen(new THREE.Vector3(edge, 0, -1.21)).y;
      const skirtTop = toScreen(new THREE.Vector3(edge, 0.32, -1.21)).y;
      // The eye: the middle of the back wall, a little under door-handle height.
      const vy = toScreen(new THREE.Vector3(0, 2.2, -1.21)).y;
      const placed = hallParts.side.layout({ width, height, corner, foot, skirtTop, vx: corner / 2, vy, unit: unitPx, toWorld, upper: grid ? upper : null });
      const lampTop = toScreen(placed.lampTop), chainEnd = toScreen(placed.chainEnd);
      report = {
        floor: floorPx, floorHeight: height - floorPx, grid, side,
        clock: placed.clock,
        lamp: { x: Math.min(lampTop.x, chainEnd.x) - 26, y: lampTop.y - 10, width: Math.abs(chainEnd.x - lampTop.x) + 52, height: chainEnd.y - lampTop.y + 22 },
        lectern: null, television: null, nuke: null,
      };
      // The lectern stands against the back wall right of the last door, in a row only: stacked, the
      // doors fill the wall and the page puts a picture of it on the floor instead.
      const { lectern } = hallParts;
      lectern.group.visible = !grid;
      hallParts.television?.setShown(!grid);
      hallParts.nuke.group.visible = !grid;
      if (!grid) {
        const last = Math.max(...xs);
        lectern.group.position.set(last + bookBeside(plan!), 0, -0.8);
        lectern.setWall(hallParts.wall.position.z);
        lectern.group.updateMatrixWorld(true);
        const around = (box: THREE.Box3) => {
          const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => toScreen(new THREE.Vector3(n & 1 ? box.max.x : box.min.x, n & 2 ? box.max.y : box.min.y, n & 4 ? box.max.z : box.min.z)));
          const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
          return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
        };
        const { nuke } = hallParts;
        nuke.group.position.set(left - BUTTON_LEFT, 1.95, hallParts.wall.position.z);
        const p = nuke.group.position;
        report.nuke = around(new THREE.Box3(new THREE.Vector3(p.x - 0.425, p.y - 0.4, p.z), new THREE.Vector3(p.x + 0.425, p.y + 0.42, p.z + 0.4)));
        // The screen in the wall over it, midway between the Garden door's vine and the corner: smaller
        // where there is less wall.
        const { television } = hallParts;
        if (television) {
          const from = last + 1.4, to = edge - 0.1, scale = Math.min(1, (to - from) / 1.4), half = 0.7 * scale;
          const at = new THREE.Vector3(Math.min(to - half, Math.max(from + half, lectern.group.position.x)), 2.95, hallParts.wall.position.z);
          television.group.position.copy(at);
          television.group.scale.setScalar(scale);
          television.setDots(1.22 * scale * unitPx * pixelRatio);
          const middle = toScreen(at), side = 1.36 * scale * unitPx;
          report.television = { left: middle.x - side / 2, top: middle.y - side / 2, width: side, height: side };
        }
        report.lectern = around(new THREE.Box3().setFromObject(lectern.group));
      }
      models.forEach(({ model }, i) => hallParts.contacts[i].position.set(model.root.position.x + 0.28, model.root.position.y - 0.42, 0.45));
      reportFloorLight(width, height, floorFraction, grid);
      if (report) options.onHallLayout?.(report);
      if (!locked) placeMovers();
    }
    // Tell the page where the doors stand, so its floor and rug line up with the 3D doors.
    const floorAt = (y: number) => ((-new THREE.Vector3(0, y, 0).project(camera).y * .5 + .5) * height).toFixed(1) + 'px';
    container.dataset.layout = grid ? 'grid' : 'row';
    container.style.setProperty('--hds-floor', floorAt(0));
    container.style.setProperty('--hds-floor-top', grid ? floorAt(upper) : floorAt(0));
  }

  /** Where each mover is on screen, in the drawing buffer's pixels from the top left, with room for its shadow. */
  function placeMovers() {
    if (!hallParts) return;
    const W = canvas.width, H = canvas.height, corner = new THREE.Vector3();
    const area = (what: THREE.Object3D | THREE.Object3D[], left: number, right: number, up: number, down: number) => {
      const box = new THREE.Box3();
      for (const object of [what].flat()) { object.updateWorldMatrix(true, true); box.expandByObject(object); }
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let n = 0; n < 8; n++) {
        corner.set(n & 1 ? box.max.x + right : box.min.x - left, n & 2 ? box.max.y + up : box.min.y - down, n & 4 ? box.max.z : box.min.z).project(camera);
        const x = (corner.x * 0.5 + 0.5) * W, y = (-corner.y * 0.5 + 0.5) * H;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
      return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
    };
    const { side, lectern, nuke } = hallParts;
    const rects = [
      ...models.map(({ model }) => area(model.root, 0.1, 1.1, 0.05, 0.3)),
      area(side.clock.moving, 0.02, 0.02, 0.02, 0.02),
      area(side.lamp.chain, 0.45, 0.45, 0.05, 0.2),
      lectern.group.visible ? area(lectern.lifting, 0.35, 0.15, 0.5, 0.05) : null,
      nuke.group.visible ? area(nuke.group, 0, 0, 0, 0) : null,
    ];
    if (!movers.length) {
      models.forEach(({ model }) => movers.push({ displaced: () => model.angle !== 0 || model.hover > 0 || model.target > 0, kept: false, rect: null }));
      // The clock never rests (its pendulum), so its part is always drawn, unless it is down off the wall.
      movers.push({ displaced: () => !clockAway, kept: false, rect: null });
      movers.push({ displaced: () => side.lamp.displaced, kept: false, rect: null });
      movers.push({ displaced: () => lectern.displaced, kept: false, rect: null });
      movers.push({ displaced: () => nuke.displaced, kept: false, rect: null });
    }
    movers.forEach((mover, i) => { mover.rect = rects[i]; });
  }

  /**
   * The shaders the scene's own materials don't bring: the shadow maps', the creases' shade, the kept
   * pictures. Left to the first frame they were compiled one after another inside it, and on a first
   * visit (Windows keeps them after that) froze the page for a second. Compiled for where they will draw,
   * since a shader for the screen and one for a picture differ. Gives back what puts its stand-ins away.
   */
  function compileRest() {
    const off = new THREE.WebGLRenderTarget(1, 1), shape = new THREE.PlaneGeometry(1, 1);
    const depths = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map((side) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side }));
    renderer.setRenderTarget(off);
    const overScene = [occlusion?.shaders.scene, plates?.shaders.scene].filter((m) => !!m);
    const group = new THREE.Group();
    for (const material of [...depths, ...overScene]) group.add(new THREE.Mesh(shape, material));
    for (const material of overScene) group.add(new THREE.InstancedMesh(shape, material, 1));
    renderer.compile(group, camera, scene);
    const fill = (material: THREE.Material) => { renderer.compile(new THREE.Mesh(shape, material), camera); };
    occlusion?.shaders.off.forEach(fill);
    renderer.setRenderTarget(null);
    if (drifting.length) renderer.compile(driftScene, camera);
    [...(occlusion?.shaders.screen ?? []), ...(plates?.shaders.screen ?? [])].forEach(fill);
    return () => { off.dispose(); shape.dispose(); depths.forEach((m) => m.dispose()); };
  }

  // The fireflies, and what is on television, are drawn on their own over the kept hall: a scene of just
  // them, which leaves them where they are (their parents place them).
  const drifting: THREE.Object3D[] = [];
  const driftScene = new THREE.Scene();
  driftScene.matrixWorldAutoUpdate = false;

  /** The whole hall drawn and lit the long way: what the kept pictures are made of. */
  function drawLit() {
    renderer.render(scene, camera);
    occlusion?.render();
  }
  function* bakeSteps(): Generator<void, void> {
    if (!plates) return;
    if (occlusion) occlusion.uniforms.strength.value = 0.9;
    yield* plates.bake(drawLit, drifting);
    for (const mover of movers) mover.kept = mover.displaced();
  }
  const bake = () => { for (const _ of bakeSteps()) void _; };
  /**
   * The first time a shader draws, the graphics driver finishes making it, and each shape is sent to the
   * graphics chip: all in one frame, that froze the page for a second. One shader's things at a time
   * instead (into a single pixel), then the shadows, then the rest, with the page let go in between.
   */
  function* firstFrame(): Generator<void, void> {
    const W = canvas.width, H = canvas.height;
    const kinds = new Map<unknown, Set<THREE.Material>>(), all = new Set<THREE.Material>();
    scene.traverse((object) => {
      const own = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const material of Array.isArray(own) ? own : own ? [own] : []) {
        if (!material.visible) continue;
        const kind = (renderer.properties.get(material) as { currentProgram?: unknown }).currentProgram ?? material.type;
        if (!kinds.has(kind)) kinds.set(kind, new Set());
        kinds.get(kind)!.add(material); all.add(material);
      }
    });
    // Between two steps the page may measure itself (fit), so each one leaves everything as it found it.
    const small = (shown: Set<THREE.Material>, shadows: boolean) => {
      for (const material of all) material.visible = shown.has(material);
      renderer.setViewport(0, 0, 1, 1);
      renderer.shadowMap.needsUpdate = shadows;
      renderer.render(scene, camera);
      renderer.setViewport(0, 0, W / pixelRatio, H / pixelRatio);
      for (const material of all) material.visible = true;
    };
    for (const kind of kinds.values()) { small(kind, false); yield; }
    // (A thing whose material is hidden casts no shadow, so this one shows them all.)
    small(all, true);
    yield;
    yield* bakeSteps();
    if (plates) drawKept(); else drawLit();
  }
  /** The kept hall, and over it only what moves. */
  function drawKept() {
    if (!plates) return;
    plates.draw();
    const autoClear = renderer.autoClear;
    if (drifting.length) {
      // Seen through the garden door's glass, which takes about a third of their light.
      const flies = drifting.filter((object): object is THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> => object instanceof THREE.Points);
      for (const object of flies) object.material.opacity = 0.7;
      renderer.autoClear = false; renderer.render(driftScene, camera); renderer.autoClear = autoClear;
      for (const object of flies) object.material.opacity = 1;
    }
    const W = canvas.width, H = canvas.height;
    for (const { rect, kept, displaced } of movers) {
      if (!rect || (!kept && !displaced())) continue;
      // The same picture the full view would have there, but only that part: everything off it is left out.
      const { x, y, w, h } = rect, flipped = H - y - h;
      camera.setViewOffset(W, H, x, y, w, h);
      renderer.setViewport(x / pixelRatio, flipped / pixelRatio, w / pixelRatio, h / pixelRatio);
      renderer.setScissor(x / pixelRatio, flipped / pixelRatio, w / pixelRatio, h / pixelRatio);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      camera.clearViewOffset();
      renderer.setViewport(0, 0, W / pixelRatio, H / pixelRatio);
      occlusion?.lay();
      renderer.setScissorTest(false);
    }
    if (fade < 1) plates.layKept(fade * fade * (3 - 2 * fade));
  }
  /**
   * The camera on the move: all of it is drawn each frame, smaller as it gets going and scaled up. In a
   * move this fast the eye cannot tell, and it takes half the time.
   */
  function drawMoving() {
    const scale = plates ? 1 - 0.38 * Math.min(1, travel * 6) : 1;
    if (!plates || scale > 0.99) { renderer.render(scene, camera); shadeLeaving(); return; }
    const w = canvas.width / pixelRatio, h = canvas.height / pixelRatio;
    renderer.setViewport(0, 0, w * scale, h * scale);
    renderer.setScissor(0, 0, w * scale, h * scale);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    plates.keep();
    plates.layKept(0, scale);
    shadeLeaving();
  }
  /** The creases' shade belongs to the view it was worked out for: it fades as the camera sets off. */
  function shadeLeaving() {
    const left = 1 - travel / 0.035;
    if (!occlusion || left <= 0) return;
    occlusion.uniforms.strength.value = 0.9 * left;
    occlusion.lay();
    occlusion.uniforms.strength.value = 0.9;
  }

  /**
   * Trace the window's panes through the same projection the spotlight uses, onto the floor (y = 0)
   * in front of the doors, and map that onto the page's floor: x as the camera sees it, depth as
   * distance down the floor. The page paints these shapes, so floor and wall light are one beam.
   */
  function reportFloorLight(width: number, height: number, floorFraction: number, grid: boolean) {
    if (!hallParts || !options.onFloorLight) return;
    const light = hallParts.light;
    const projector = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(light.angle * 2), 1, 0.5, 200);
    projector.position.copy(light.position);
    projector.lookAt(light.target.position);
    projector.updateMatrixWorld(); projector.updateProjectionMatrix();
    const floorTop = floorFraction * height, depthPx = (height - floorTop) / (grid ? 4 : 5.5);
    const point = new THREE.Vector3(), dir = new THREE.Vector3();
    const toFloor = (u: number, v: number) => {
      point.set(u * 2 - 1, (1 - v) * 2 - 1, 0.5).unproject(projector);
      dir.copy(point).sub(light.position).normalize();
      const t = -light.position.y / dir.y;
      return { x: light.position.x + dir.x * t, z: light.position.z + dir.z * t };
    };
    // Keep only the part in front of the doors (z >= 0): clip each pane against that line.
    const clip = (poly: { x: number; z: number }[]) => {
      const out: { x: number; z: number }[] = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if (a.z >= 0) out.push(a);
        if ((a.z >= 0) !== (b.z >= 0)) { const k = a.z / (a.z - b.z); out.push({ x: a.x + (b.x - a.x) * k, z: 0 }); }
      });
      return out;
    };
    const screen = new THREE.Vector3();
    const panes = WINDOW_PANES.map(([u0, v0, u1, v1]) => clip([toFloor(u0, v0), toFloor(u1, v0), toFloor(u1, v1), toFloor(u0, v1)])
      .map(({ x, z }) => [(screen.set(x, 0, 0).project(camera).x * 0.5 + 0.5) * width, floorTop + z * depthPx] as [number, number]))
      .filter(poly => poly.length >= 3);
    options.onFloorLight(panes);
  }

  function hover(id: DoorId | null) {
    if (locked) return;
    let changed = false;
    models.forEach(item => { const next = item.id === id ? 1 : 0; if (item.model.hover !== next) { item.model.hover = next; changed = true; } });
    if (changed) invalidate();
    canvas.style.cursor = id ? 'pointer' : 'default';
  }
  function preview(id: DoorId | null) {
    if (locked) return;
    models.forEach(item => item.model.target = item.id === id ? 1.22 : 0);
    invalidate();
  }
  function reset() {
    if (entry) entry.reject(new DOMException('Door entry cancelled', 'AbortError'));
    entry = null; locked = false;
    veil.style.opacity = '0';
    models.forEach(({ model }) => { model.target = 0; model.angle = 0; model.hover = 0; model.pivot.rotation.y = 0; });
    labels.forEach(label => label.style.opacity = '1');
    travel = 0; options.onTravel?.(0);
    fit();
    invalidate(true);
  }
  function enter(id: DoorId): Promise<void> {
    if (locked || disposed) return Promise.reject(new Error('A doorway transition is already running.'));
    locked = true;
    veil.style.background = (currentMood === 'night' ? NIGHT_VEIL : VEIL)[id];
    models.forEach(item => { item.model.hover = 0; item.model.target = item.id === id ? 1.14 : 0; });
    return new Promise((resolve, reject) => { entry = { id, elapsed: 0, duration: reduced ? REDUCED_ENTER_DURATION : ENTER_DURATION, reduced, resolve, reject }; });
  }

  /**
   * Coming back out of a room: the hall starts where an entry ended (inside the open doorway, the veil
   * in the room's colour) and plays the entry backwards, the door swinging shut as the camera pulls out.
   */
  function exit(id: DoorId): Promise<void> {
    if (disposed) return Promise.resolve();
    if (entry) entry.reject(new DOMException('Door entry cancelled', 'AbortError'));
    locked = true;
    veil.style.background = (currentMood === 'night' ? NIGHT_VEIL : VEIL)[id];
    veil.style.opacity = '1';
    labels.forEach(label => { label.style.opacity = '0'; });
    models.forEach(({ id: other, model }) => { model.hover = 0; model.target = 0; if (other !== id) model.angle = 0; });
    const selected = models.find(item => item.id === id)?.model;
    if (selected) { selected.angle = 1.14; selected.target = 1.14; }
    invalidate(true);
    return new Promise((resolve, reject) => { entry = { id, elapsed: 0, duration: reduced ? REDUCED_ENTER_DURATION : EXIT_DURATION, reduced, reverse: true, resolve, reject }; });
  }

  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), doorBox = new THREE.Box3();
  let down: { x: number; y: number } | null = null;
  function hit(event: PointerEvent): DoorId | null {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    // Each door's box first (next to nothing), and its real shape, triangle by triangle, only when the
    // pointer is inside that box but not plainly on the door.
    for (const { id, model } of models) {
      const { x, y, z } = model.root.position;
      doorBox.min.set(x - 1.5, y - 0.1, z - 1.2); doorBox.max.set(x + 1.5, y + 5.6, z + 0.6);
      if (!raycaster.ray.intersectsBox(doorBox)) continue;
      doorBox.min.set(x - 1.05, y, z - 0.1); doorBox.max.set(x + 1.05, y + 3.9, z + 0.1);
      if (raycaster.ray.intersectsBox(doorBox) || raycaster.intersectObject(model.root, true).length) return id;
    }
    return null;
  }
  const events = new AbortController();
  // Raycast at most once a frame, and only tell the page when the door under the pointer changes.
  let pendingMove: PointerEvent | null = null, lastHit: DoorId | null = null;
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || locked) return;
    if (!pendingMove) requestAnimationFrame(() => {
      const move = pendingMove; pendingMove = null;
      if (!move || locked || disposed) return;
      const id = hit(move);
      if (id !== lastHit) { lastHit = id; hover(id); options.onHover(id); }
    });
    pendingMove = e;
  }, { signal: events.signal });
  canvas.addEventListener('pointerleave', e => {
    pendingMove = null; lastHit = null;
    // Moving from a door down onto its title hands the hover to the title; don't clear it after the title set it.
    if ((e.relatedTarget as Element | null)?.closest?.('.hds-label')) return;
    hover(null); options.onHover(null);
  }, { signal: events.signal });
  canvas.addEventListener('pointerdown', e => { down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; }, { signal: events.signal });
  canvas.addEventListener('pointerup', e => { if (!down || locked) return; const distance = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (distance <= 8) { const id = hit(e); if (id) options.onSelect(id); } }, { signal: events.signal });
  canvas.addEventListener('pointercancel', () => { down = null; }, { signal: events.signal });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const error = new Error(PAUSED); entry?.reject(error); entry = null; options.onError(error); }, { signal: events.signal });
  const resize = new ResizeObserver(fit);
  resize.observe(container);
  const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; });
  visibility.observe(container);
  putAway = dispose;
  if (hall) scene.traverse(object => {
    const material = (object as THREE.Mesh).material;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      if (!(m instanceof THREE.MeshStandardMaterial) || m.envMap || shiny.some(item => item.material === m)) continue;
      const glass = m.transparent && m.roughness < 0.2;
      if (m.metalness < 0.5 && !glass) continue;
      m.envMap = environment;
      shiny.push({ material: m, base: m.envMapIntensity });
    }
  });
  scene.traverse(object => { if (object instanceof THREE.Points || (hallParts?.television?.live as THREE.Object3D[] | undefined)?.includes(object)) { drifting.push(object); driftScene.children.push(object); } });
  setMood(options.mood); fit();
  step('build-doors', mark);
  // Compile every shader up front without blocking (parallel compile where the browser supports it).
  await takeTurn();
  mark = performance.now();
  // (Not with compileAsync: when the browser takes the drawing away and gives it back meanwhile, the
  // renderer starts a new list of shaders, and that would go on asking after the old ones.)
  renderer.compile(scene, camera);
  const tidy = compileRest();
  while (renderer.info.programs?.some(program => !(program as unknown as { isReady: () => boolean }).isReady())) {
    await new Promise(resolve => setTimeout(resolve, 10));
    if (options.abandoned()) break;
  }
  setTimeout(tidy, 5000);
  if (import.meta.env.DEV) Object.assign(window, { __hdsCompiled: renderer.info.programs?.length });
  mark = step('compile', mark);
  // Send the textures to the GPU one at a time, each in its own task, rather than all inside the
  // first frame (a big canvas texture can take tens of milliseconds to upload).
  const textures = new Set<THREE.Texture>();
  scene.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      for (const value of Object.values(m)) if ((value as THREE.Texture)?.isTexture) textures.add(value as THREE.Texture);
    }
  });
  for (const texture of textures) { await takeTurn(); if (disposed) break; renderer.initTexture(texture); }
  step('textures', mark);

  // The first frame, in a task of its own before the render loop starts (it uploads the geometry and
  // compiles the shadow maps' shaders, which compileAsync does not cover).
  await takeTurn();
  mark = performance.now();
  for (const _ of firstFrame()) { void _; heldSince = 0; await takeTurn(); if (disposed) break; }
  step('first-frame', mark);
  dirty = true;
  last = performance.now();

  if (import.meta.env.DEV) (window as unknown as { __hall?: unknown }).__hall = { pictureOf, scene, renderer, camera, hallParts, occlusion, plates, drawLit, drawKept, bake, movers, models, drawMoving: (at: number) => { travel = at; drawMoving(); travel = 0; }, aim: baseTarget, plan: planHall(container.clientWidth, container.clientHeight, ids.length, hall!) };
  renderer.setAnimationLoop(now => {
    // Keep to real time even if frames are slow (up to 100 ms a frame), so an entry never drags.
    const realDt = (now - last) / 1000;
    const dt = Math.min(realDt, .1); last = now;
    tick(realDt);
    if (drewLastFrame && swayOn) judge(realDt);
    drewLastFrame = false;
    // After a rest, give the living details another chance (the device may have been busy elsewhere).
    if (!swayOn && retryAt && now > retryAt) { swayOn = true; retryAt = 0; }
    if (disposed || document.hidden || (!visible && !entry)) return;
    elapsed += dt;
    if (moodTransition) {
      moodTransition.elapsed += dt;
      const t = reduced ? 1 : Math.min(1, moodTransition.elapsed / .6);
      moodTransition.apply(t * t * (3 - 2 * t));
      // Lit for good now: what was kept while the light was still changing is out of date.
      if (t === 1) { moodTransition = null; relight(); }
    }
    let moved = false;
    for (const { model } of models) moved = model.update(dt, elapsed, reduced) || moved;
    // The clock ticks once a second; the lamp's chain swings for a moment after a pull.
    if (hallParts) {
      if (fade < 1) { fade = Math.min(1, fade + dt / 0.5); invalidate(); }
      if (hallParts.side.clock.tick() && !clockAway) invalidate();
      if (hallParts.side.lamp.tick(dt)) invalidate();
      if (hallParts.lectern.tick(dt)) invalidate();
      if (hallParts.nuke.tick(dt, reduced)) invalidate();
      // The television goes at its own pace, slower on a device that cannot keep up.
      const { television } = hallParts;
      if (television?.group.visible && !clockAway) {
        if (options.television!.tick(now, reduced, swayOn ? undefined : 200)) { television.show(now, reduced); invalidate(); }
      }
    }
    // Living details: the tree outside swaying in the sunbeam, the fireflies behind the garden glass.
    // Every frame (up to 60 a second), over the kept hall, and they rest if this device takes too long
    // per frame, so they never cost smoothness. The tree sways slowly: every other frame does for it.
    if (hallParts && swayOn && !reduced && !entry && !clockAway) {
      if (elapsed - lastSway > 1 / 75) {
        lastSway = elapsed;
        if ((beat = !beat)) hallParts.gobo.update(elapsed);
        hallParts.side.clock.swing();
        for (const { model } of models) model.ambient(elapsed);
        invalidate();
      }
    }
    // A moving door moves its shadow too (on itself as well as the wall), so shadows follow it.
    // During an entry the veil covers the hall, so they can wait.
    // Coming back out, shadows catch up only once the camera has nearly cleared the doorway.
    if (moved) invalidate(!entry || (!!entry.reverse && travel < 0.3));
    if (!dirty && !entry && !moodTransition) return;
    dirty = false;
    if (entry) {
      // Doorway moves keep to real time even on a slow device (up to a quarter second a frame), so they end when they should.
      entry.elapsed += Math.min(realDt, 0.25);
      const done = entry.elapsed >= entry.duration;
      const progress = entry.reverse ? Math.max(0, 1 - entry.elapsed / entry.duration) : Math.min(1, entry.elapsed / entry.duration);
      const frame = entryFrame(progress, entry.reduced);
      const selected = models.find(item => item.id === entry!.id)!.model;
      // Coming out, the door swings shut behind the camera as it pulls back.
      if (entry.reverse) selected.target = 1.14 * Math.min(1, Math.max(0, (progress - 0.08) / 0.62));
      aim.set(selected.root.position.x, selected.root.position.y + 1.9, -.55).lerp(baseTarget, 1 - frame.travel);
      camera.position.copy(aim).add(offset.set(0, 2.3 * (1 - frame.travel), 26 - 23 * frame.travel));
      camera.lookAt(aim);
      camera.zoom = THREE.MathUtils.lerp(1, baseHeight / 1.35, frame.travel);
      camera.updateProjectionMatrix();
      travel = frame.travel;
      options.onTravel?.(done && entry.reverse ? 0 : frame.travel);
      veil.style.opacity = String(frame.veil);
      labels.forEach(label => { label.style.opacity = String(frame.labels); });
      if (done) {
        const { resolve, reverse } = entry; entry = null;
        if (reverse) { locked = false; selected.target = 0; veil.style.opacity = '0'; labels.forEach(label => { label.style.opacity = '1'; }); invalidate(true); }
        resolve();
      }
    }
    if (travel > 0) {
      fade = 1;
      drawMoving();
    } else if (!plates) drawLit();
    else {
      // Lit again once whatever was changing has held still for a moment, or once everything that was
      // out of place in the kept hall (a door ajar) is back where it belongs.
      const outOfDate = !plates.ready || movers.some((m, i) => m.kept && i !== models.length && !m.displaced());
      if (outOfDate && !moodTransition && now - relitAt > 140) bake();
      else if (outOfDate) dirty = true;
      if (plates.ready) drawKept(); else drawLit();
    }
    drewLastFrame = true;
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null); events.abort(); resize.disconnect(); visibility.disconnect();
    entry?.reject(new DOMException('Door scene unmounted', 'AbortError')); entry = null;
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
    scene.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          materials.add(material);
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
        }
      }
      if (object instanceof THREE.Light && 'shadow' in object) (object.shadow as THREE.LightShadow | undefined)?.dispose();
    });
    environment.dispose();
    occlusion?.dispose();
    plates?.dispose();
    if (hallParts) hallParts.gobo.texture.dispose();
    textures.forEach(texture => texture.dispose()); materials.forEach(material => material.dispose()); geometries.forEach(geometry => geometry.dispose());
    // Keep the canvas context reusable for prop changes and React Fast Refresh.
    scene.clear(); renderer.dispose();
  }
  /**
   * Gives the finished hall away, to be taken apart (src/site/apart/takeApart.ts). It stops drawing, laying itself out and
   * listening for hands; whoever has it draws it from here on. `setMood` still lights it, at once, and `dispose` still puts it away.
   */
  function handOver() {
    if (!hallParts || !occlusion) throw new Error('Only a hall can be taken apart');
    renderer.setAnimationLoop(null); events.abort(); resize.disconnect(); visibility.disconnect();
    reduced = true;
    return { scene, renderer, camera, hallParts, occlusion, models, middle: baseTarget.clone() };
  }
  return { handOver, hover, preview, enter, exit, reset, setMood, pullChain() { hallParts?.side.lamp.pull(); invalidate(); }, holdChain(amount: number, side: number) { hallParts?.side.lamp.hold(amount, side); invalidate(); }, releaseChain() { hallParts?.side.lamp.release(); invalidate(); }, setClockAway(away: boolean) { clockAway = away; if (hallParts) { hallParts.side.clock.group.visible = !away; relight(); } }, hoverLectern(on: boolean) { if (hallParts && !reduced) { hallParts.lectern.hover(on); invalidate(); } }, hoverNuke(on: boolean) { hallParts?.nuke.hover(on); invalidate(); }, armNuke(on: boolean) { hallParts?.nuke.arm(on); invalidate(); }, setGuests(names: string[]) { if (hallParts) { hallParts.lectern.setNames(names); relight(); } }, setReducedMotion(value: boolean) { reduced = value; if (entry && value) { entry.reduced = true; entry.duration = REDUCED_ENTER_DURATION; entry.elapsed = 0; } }, dispose };
}
export type DoorScene = Awaited<ReturnType<typeof createDoorScene>>;
