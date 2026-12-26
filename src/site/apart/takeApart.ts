import * as THREE from 'three';
import { createDoorScene } from '../../components/doors/scene';
import { planHall } from '../../components/doors/layout';
import type { LayerId } from '../../content/hallModel';
import kept from '../home/hall-pictures.json';
import { HALL, picture, pictureParts } from '../home/placeHall';
import { theTelevision } from '../tv/television';
import { backstage } from './backstage';
import mine from './pictures.json';
import { STAGE } from './stage';

/**
 * The hall, taken apart. The real one is built (components/doors/scene.ts) and handed over; its doors and its walls are then moved
 * apart in space, and what the page and the light add to it stands between them as sheets: pictures of the page's own layers, the
 * shade as it is worked out, the window's little picture, the photograph that is there first, and the wires behind it all.
 *
 * Every sheet faces the hall's own camera, and is only ever moved along the way that camera looks. The camera sees near and far
 * at the same size, so with the lever down all of it falls together into the hall exactly as it is on the home page.
 */

/** From the front to the back: how far each layer stands from the doors, in the hall's own units, together and apart. */
const DEPTH: Record<LayerId, [together: number, apart: number]> = { words: [3.2, 10.5], shade: [2.6, 5.2], doors: [0, 0], window: [0, 0], wall: [0, -4.2], floor: [-3, -7.6], photo: [-3.4, -11.6], behind: [-3.8, -16] };
/** Where a chosen layer is drawn to, out of the pile: along the hall, up, and towards us. */
const DRAWN: Record<LayerId, [number, number, number]> = { words: [1.5, 0, 1.5], shade: [0, 0, 1.2], doors: [0, 0, 1.4], window: [0, 0, 0], wall: [0, 0, 1], floor: [0, -3.4, 0], photo: [-8, 0, 0], behind: [-11.5, 0, 0] };
/** At which corner of its sheet a layer's name stands (from the top left, clockwise; 4 is where the back wall ends), over or under it: where no other layer is in the way. */
const NAMED: Record<LayerId, [corner: number, side: 'over' | 'under']> = { behind: [0, 'over'], photo: [0, 'over'], wall: [4, 'over'], doors: [1, 'over'], floor: [3, 'under'], shade: [3, 'under'], words: [3, 'under'], window: [0, 'under'] };
/** From a thing in the hall to a box behind the wall, both in the stage's pixels: the lectern, the bell, the way to the letterbox. */
const WIRES: { from: [LayerId, number, number]; to: [number, number]; colour: string }[] = [
  { from: ['doors', 1131, 345], to: [940, 235], colour: '#ffd27a' },
  { from: ['words', 334, 773], to: [940, 285], colour: '#ffd27a' },
  { from: ['words', 700, 765], to: [940, 535], colour: '#9fe3c4' },
];
const ALL = Object.keys(DEPTH) as LayerId[], { width: W, height: H } = STAGE, CHALK = '#f3e6c8', DOORS = ['about', 'work', 'library', 'garden'] as const;
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** What is to be seen: the layer whose card is open, those taken out, the only one shown; how much light comes in; the doors. */
export type Look = { chosen: LayerId | null; out: ReadonlySet<LayerId>; only: LayerId | null; sun: number; ajar: boolean; night: boolean };
/** The part of the window that is free for it, px. `floating`: the names stand on the layers (else the page sets them out itself). */
export type Room = { left: number; top: number; right: number; bottom: number; floating: boolean };
export type Taken = { pull: (lever: number) => void; look: (next: Look) => void; room: (next: Room) => void; sign: () => void; dispose: () => void };

interface Options {
  canvas: HTMLCanvasElement;
  /** Takes the hands: a drag turns the hall, a wheel pulls the lever, a tap touches a layer. */ stage: HTMLElement;
  /** An empty box of STAGE's size, for the hall to lay itself out in. */ holder: HTMLDivElement;
  names: ReadonlyMap<LayerId, HTMLElement>;
  look: Look; calm: boolean;
  onTouch: (id: LayerId | null) => void; onPull: (lever: number) => void; onSigned: (step: 'there' | 'back') => void; onError: (error: Error) => void;
  abandoned: () => boolean;
}

/** A picture file on a canvas, so that it can be drawn on, and asked what is where. */
const drawn = (src: string) => new Promise<HTMLCanvasElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => { const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0); resolve(canvas); };
  image.onerror = () => reject(new Error('This picture did not come: ' + src));
  image.src = src;
});
const plan = planHall(W, H, DOORS.length, HALL);
/** The pictures of a mood: what the page draws, and the photograph that hangs there first, laid out as the home page does it. */
async function picturesOf(night: boolean) {
  const mood = night ? 'night' : 'day', layer = (name: string) => drawn(`/hall/apart-${name}-${mood}.webp?v=${mine.v}`);
  const [words, floor, sun, back, side] = await Promise.all([layer('words'), layer('floor'), layer('sun'), drawn(picture('row-back-' + mood)), drawn(picture('row-side-' + mood))]);
  const photo = document.createElement('canvas'), c = photo.getContext('2d', { willReadFrequently: true })!;
  photo.width = W; photo.height = H;
  for (const { file, left, right, from, whole, top, tall } of pictureParts(plan, W, kept.shapes.row)) {
    c.save(); c.beginPath(); c.rect(left, 0, Math.max(0, right - left), H); c.clip();
    c.drawImage(file === 'side' ? side : back, from, top, whole, tall); c.restore();
  }
  // Under the skirting board the page's own wall shows through.
  const f = floor.getContext('2d')!; f.globalCompositeOperation = 'destination-over'; f.fillStyle = night ? '#17121a' : '#8f4f2b';
  f.fillRect(0, (plan.floor / H) * floor.height - 26, floor.width, 30);
  return { words, floor, sun, photo };
}

export async function takeApart(options: Options): Promise<Taken> {
  const { canvas, stage, names, calm } = options, tv = theTelevision();
  let look = options.look, night = look.night;
  const [engine, first] = await Promise.all([
    createDoorScene({ canvas, container: options.holder, labels: new Map(), ids: DOORS, veil: document.createElement('div'), mood: night ? 'night' : 'afternoon', reducedMotion: calm, maxPixelRatio: 1.5, hall: HALL, television: tv, onSelect() {}, onHover() {}, onError: options.onError, abandoned: options.abandoned }),
    picturesOf(night),
  ]);
  const { scene, renderer, camera, hallParts, occlusion, models, middle } = engine.handOver();
  camera.updateMatrixWorld();
  /** The hall's own camera, as it stands on the home page. Everything is moved along `out`, towards it. */
  const rest = camera.clone(), out = new THREE.Vector3(0, 0, 1).applyQuaternion(rest.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(rest.quaternion), right = new THREE.Vector3(1, 0, 0);
  const { unit } = plan, wide = W / unit, tall = H / unit;
  /** A place on the stage (px) as a point in space, level with the doors. */
  const spot = (x: number, y: number) => middle.clone().addScaledVector(right, (x - W / 2) / unit).addScaledVector(up, (H / 2 - y) / unit);
  const corners = [spot(0, 0), spot(W, 0), spot(W, H), spot(0, H), spot(plan.centre * 2, 0)];

  // --- Whose is what -------------------------------------------------------------------------------------------
  const { side, television, lectern, nuke, light, contacts } = hallParts, wall = hallParts.wall;
  const doors: THREE.Object3D[] = [...models.map(({ model }) => model.root), lectern.group, nuke.group, side.clock.group, side.lamp.group, ...(television ? [television.group] : [])];
  const walls: THREE.Mesh[] = [wall], seams: THREE.Object3D[] = [...contacts];
  for (const child of scene.children) {
    if (!(child instanceof THREE.Mesh) || child === wall || seams.includes(child)) continue;
    const material = child.material as THREE.MeshStandardMaterial;
    if (child.material === side.occlusionMaterial) seams.push(child);
    else if ((child.visible && material.isMeshStandardMaterial) || material.blending === THREE.AdditiveBlending) walls.push(child);
  }
  // The walls run on past the edge of the window: here they end where it does.
  const start = -plan.centre / unit, end = plan.centre / unit, high = (plan.floor / unit - 1.32 * out.y) / out.z, plaster = new THREE.PlaneGeometry(end - start, high), uv = plaster.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (end - start)) / 160, (uv.getY(i) * high) / 60);
  wall.geometry.dispose(); wall.geometry = plaster; wall.position.set((start + end) / 2, high / 2, wall.position.z);
  renderer.localClippingEnabled = true;
  const edges = [[right.clone().negate(), spot(W, 0)], [up.clone().negate(), spot(0, 0)], [up, spot(0, H)]].map(([normal, point]) => new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point));
  for (const part of walls) {
    if (part === wall) continue;
    if (part.geometry instanceof THREE.BoxGeometry) { const { height, depth } = part.geometry.parameters; part.geometry.dispose(); part.geometry = new THREE.BoxGeometry(end - start, height, depth); part.position.x = (start + end) / 2; continue; }
    const material = part.material as THREE.Material; material.clippingPlanes = edges; material.needsUpdate = true;
  }
  const home = new Map([...doors, ...walls].map((part) => [part, part.position.clone()]));
  for (const seam of seams) seam.visible = false;

  // --- Sheets --------------------------------------------------------------------------------------------------
  type Sheet = { group: THREE.Group; line: THREE.LineBasicMaterial; face?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; ink?: HTMLCanvasElement };
  const sheets = new Map<LayerId, Sheet>(), square = (w: number, h: number) => new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3((x * w) / 2, (y * h) / 2, 0)));
  const flat = (order: number, look: THREE.MeshBasicMaterialParameters) => { const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...look })); face.renderOrder = order; return face; };
  const texture = (ink: HTMLCanvasElement) => { const map = new THREE.CanvasTexture(ink); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map; };
  const sheet = (id: LayerId, order: number, ink?: HTMLCanvasElement) => {
    const group = new THREE.Group(), line = new THREE.LineBasicMaterial({ color: CHALK, transparent: true, opacity: 0, toneMapped: false }), rim = new THREE.LineLoop(square(wide, tall), line);
    rim.renderOrder = order + 0.2; group.quaternion.copy(rest.quaternion); group.add(rim); scene.add(group);
    const made: Sheet = { group, line, ink, face: ink && flat(order, { map: texture(ink) }) };
    if (made.face) group.add(made.face);
    sheets.set(id, made);
    return made;
  };
  sheet('behind', -14, backstage()); sheet('photo', -12, first.photo); sheet('wall', -8);
  const sunlit = flat(-9, { map: texture(first.sun) }); sunlit.position.z = 0.02;
  sheet('floor', -10, first.floor).group.add(sunlit);
  const shadeInk = document.createElement('canvas'); shadeInk.width = W; shadeInk.height = H; shadeInk.getContext('2d', { willReadFrequently: true });
  // Alone, the shade is hard to see against the dark: it gets a sheet of paper behind it.
  const paper = flat(4.8, { color: '#f1e2bd' }); paper.position.z = -0.02;
  sheet('shade', 5, shadeInk).group.add(paper);
  sheet('words', 7, first.words);
  const reink = (id: LayerId, ink: HTMLCanvasElement) => { const made = sheets.get(id)!; made.ink = ink; made.face!.material.map!.dispose(); made.face!.material.map = texture(ink); };

  // --- The window: the lamp's little picture of one, and the light that comes through it ------------------------
  const from = light.position.clone(), aim = light.target.position.clone(), size = 2 * Math.tan(light.angle) * from.distanceTo(aim) * 0.58, slide = new THREE.Group();
  const eye = new THREE.PerspectiveCamera(); eye.position.copy(from); eye.lookAt(aim);
  slide.position.copy(aim).lerp(from, 0.42); slide.quaternion.copy(eye.quaternion); scene.add(slide);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: light.map }, seen: { value: 0 }, tint: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float seen; uniform vec3 tint; varying vec2 vUv; void main() { float l = pow(texture2D(map, vUv).g, 0.45); gl_FragColor = vec4(mix(vec3(0.05, 0.035, 0.025), tint, l), mix(0.72, 1.0, l) * seen); }',
  })); glass.renderOrder = 4;
  const rim = new THREE.LineLoop(square(size, size), new THREE.LineBasicMaterial({ color: CHALK, transparent: true, toneMapped: false })); rim.renderOrder = 4.1;
  slide.add(glass, rim); slide.updateMatrixWorld(true);
  const panes = [[0.29, 0.17], [0.71, 0.17], [0.71, 0.83], [0.29, 0.83]].map(([u, v]) => new THREE.Vector3((u - 0.5) * size, (0.5 - v) * size, 0).applyMatrix4(slide.matrixWorld));
  const beamShape = new THREE.BufferGeometry(), points = new THREE.BufferAttribute(new Float32Array(72), 3), fading = new THREE.BufferAttribute(new Float32Array(96), 4);
  beamShape.setAttribute('position', points); beamShape.setAttribute('color', fading);
  const beam = new THREE.Mesh(beamShape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.renderOrder = 3; beam.frustumCulled = false; scene.add(beam);
  function layBeam(wallAt: number) {
    const ends = panes.map((pane) => { const way = pane.clone().sub(from).normalize(); return pane.clone().addScaledVector(way, Math.min(40, (wallAt - 1.3 - pane.z) / way.z)); });
    let n = 0;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [at, alpha] of [[panes[i], 1], [panes[j], 1], [ends[j], 0.25], [panes[i], 1], [ends[j], 0.25], [ends[i], 0.25]] as const) { points.setXYZ(n, at.x, at.y, at.z); fading.setXYZW(n++, 1, 1, 1, alpha); } }
    points.needsUpdate = fading.needsUpdate = true;
  }

  // --- Wires ---------------------------------------------------------------------------------------------------
  const wires = WIRES.map((wire) => {
    const line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: wire.colour, transparent: true, toneMapped: false, depthWrite: false, depthTest: false }));
    line.renderOrder = 8; line.frustumCulled = false; scene.add(line);
    return { ...wire, line, path: null as THREE.CatmullRomCurve3 | null };
  });
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: '#fffbe9', toneMapped: false, transparent: true, depthTest: false }));
  spark.renderOrder = 9; spark.visible = false; scene.add(spark);
  /** How far the signature has come: there by 1, back by 2; at rest below 0. */ let run = -1;
  let laid = NaN;
  function layWires(at: (id: LayerId, x: number, y: number) => THREE.Vector3, now: number) {
    if (Math.abs(now - laid) < 0.004) return;
    laid = now;
    wires.forEach((wire, i) => {
      const a = at(...wire.from), b = at('behind', ...wire.to), sag = 1.1 + i * 0.5;
      wire.path = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.3).addScaledVector(up, -sag), a.clone().lerp(b, 0.72).addScaledVector(up, -sag * 0.8), b]);
      wire.line.geometry.dispose(); wire.line.geometry = new THREE.TubeGeometry(wire.path, 48, 0.035, 6);
    });
  }

  // --- The shade, worked out afresh from whatever is standing now -------------------------------------------------
  const show = (list: readonly THREE.Object3D[], yes: boolean) => { for (const object of list) object.visible = yes; };
  let shadeOld = true;
  function workOutShade() {
    shadeOld = false;
    const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), hidden: THREE.Object3D[] = [], muted: THREE.Material[] = [];
    const hide = (object: THREE.Object3D) => { if (object.visible) { object.visible = false; hidden.push(object); } };
    for (const [part, place] of home) part.position.copy(place);
    show(doors, !look.out.has('doors')); show(walls, !look.out.has('wall'));
    for (const { group } of sheets.values()) hide(group);
    [slide, beam, spark, ...wires.map(({ line }) => line)].forEach(hide);
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); occlusion.setSize(W, H);
    camera.copy(rest); camera.updateMatrixWorld(true);
    // First the painted shade along the seams, cut out by what stands before it: that leaves its depth, but no colour.
    const glassy: THREE.Object3D[] = [];
    scene.traverse((object) => {
      const own = (object as THREE.Mesh).material;
      if (!own || seams.includes(object)) return;
      const all = [own].flat();
      if (all.every((material) => material.transparent)) { if (object.visible) { object.visible = false; glassy.push(object); } } else for (const material of all) if (material.colorWrite) { material.colorWrite = false; muted.push(material); }
    });
    for (const seam of seams) seam.visible = !look.out.has((contacts as THREE.Object3D[]).includes(seam) ? 'doors' : 'wall');
    renderer.setRenderTarget(null); renderer.render(scene, camera);
    for (const material of muted) material.colorWrite = true;
    show(glassy, true); show(seams, false);
    // Then what is worked out from the depth of things, over it.
    occlusion.uniforms.strength.value = 0.9; occlusion.invalidate(); occlusion.render();
    const c = shadeInk.getContext('2d')!; c.clearRect(0, 0, W, H); c.drawImage(renderer.domElement, 0, 0, W, H);
    sheets.get('shade')!.face!.material.map!.needsUpdate = true;
    show(hidden, true);
    renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false);
    renderer.shadowMap.needsUpdate = true;
  }

  // --- Where everything stands -------------------------------------------------------------------------------------
  let vw = 1, vh = 1, room: Room = { left: 0, top: 0, right: 0, bottom: 0, floating: true }, dirty = true, full = 0;
  const free = { left: 0, top: 0, right: 0, bottom: 0 };
  /** The lever: where the hall is, how fast it moves, where it is going. And the hand's own turning of it. */
  let at = 0, speed = 0, goal = 0;
  const turn = { x: 0, y: 0, toX: 0, toY: 0 }, pulled = Object.fromEntries(ALL.map((id) => [id, 0])) as Record<LayerId, number>, offset = {} as Record<LayerId, number>;
  const probe = new THREE.Vector3(), way = new THREE.Vector3(), shown = (id: LayerId) => (look.only ? look.only === id : !look.out.has(id));
  const resize = () => {
    vw = Math.max(1, stage.clientWidth); vh = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6)); renderer.setSize(vw, vh, false); dirty = true;
  };
  const watch = new ResizeObserver(resize); watch.observe(stage); resize();
  let sunBase = light.intensity;
  function tint() {
    (glass.material.uniforms.tint.value as THREE.Color).set(night ? '#a9c4ff' : '#ffd99a').convertLinearToSRGB();
    beam.material.color.set(night ? '#6f8fe0' : '#ffad52');
  }
  tint();

  function place() {
    const e = smooth(at), apart = smooth((at - 0.06) / 0.5), portrait = vw < vh;
    const point = (id: LayerId, base: THREE.Vector3) => base.clone().addScaledVector(out, offset[id]).addScaledVector(right, DRAWN[id][0] * pulled[id] * e).addScaledVector(up, DRAWN[id][1] * pulled[id] * e);
    for (const id of ALL) offset[id] = DEPTH[id][0] + (DEPTH[id][1] - DEPTH[id][0]) * e + DRAWN[id][2] * pulled[id] * e;
    for (const part of doors) part.position.copy(home.get(part)!).addScaledVector(out, offset.doors);
    for (const part of walls) part.position.copy(home.get(part)!).addScaledVector(out, offset.wall);
    // Together, the photograph and the wires are out of sight, as they are on the home page.
    const hides = (id: LayerId) => ((id === 'photo' || id === 'behind') && look.only !== id ? apart : 1);
    for (const [id, { group, line, face }] of sheets) {
      group.position.copy(point(id, middle)); if (id === 'wall') group.position.addScaledVector(out, -1.3);
      line.opacity = apart * (look.chosen === id ? 0.95 : 0.34);
      if (face) face.material.opacity = hides(id);
      group.visible = shown(id) && (face ? hides(id) : apart) > 0.01;
    }
    paper.visible = look.only === 'shade';
    show(doors, shown('doors')); show(walls, shown('wall'));
    // The floor's own patch of sun goes with the window. (A layer shown by itself is lit as it always is.)
    const sun = look.only ? (look.only === 'floor' ? 1 : look.sun) : look.out.has('window') ? 0 : look.sun;
    light.intensity = sunBase * sun; sunlit.material.opacity = sun;
    slide.visible = beam.visible = shown('window') && apart > 0.01;
    glass.material.uniforms.seen.value = apart; rim.material.opacity = apart * (look.chosen === 'window' ? 1 : 0.6); beam.material.opacity = apart * 0.2 * look.sun;
    layBeam(offset.wall);
    layWires((id, x, y) => point(id, spot(x, y)), at + (pulled.behind + pulled.words * 2 + pulled.doors * 3) * 0.2);
    for (const { line } of wires) { line.visible = shown('behind') && apart > 0.01; line.material.opacity = apart * (look.chosen === 'behind' ? 1 : 0.62); }

    // The camera walks round to the window's side, and stands back until everything is in the free part of the window.
    const yaw = (portrait ? -0.42 : -0.66) * e + turn.x, pitch = 0.0882 + (portrait ? 0.62 : 0.3) * e + turn.y;
    camera.position.copy(middle).addScaledVector(way.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), 70);
    camera.near = 1; camera.far = 160; camera.zoom = 1; camera.lookAt(middle); camera.updateMatrixWorld(true);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const id of ['words', 'floor', 'photo', 'behind'] as const) for (let i = 0; i < 4; i++) {
      probe.copy(point(id, corners[i])).applyMatrix4(camera.matrixWorldInverse);
      x0 = Math.min(x0, probe.x); x1 = Math.max(x1, probe.x); y0 = Math.min(y0, probe.y); y1 = Math.max(y1, probe.y);
    }
    // (Their names stand outside the pile.)
    const margin = room.floating ? 30 * e : 0, w = Math.max(80, vw - free.left - free.right), h = Math.max(80, vh - free.top - free.bottom - margin * 2), px = Math.max((x1 - x0) / w, (y1 - y0) / h);
    const cx = (x0 + x1) / 2 - (free.left + w / 2 - vw / 2) * px, cy = (y0 + y1) / 2 + (free.top + margin + h / 2 - vh / 2) * px;
    camera.left = cx - (vw / 2) * px; camera.right = cx + (vw / 2) * px; camera.top = cy + (vh / 2) * px; camera.bottom = cy - (vh / 2) * px;
    camera.updateProjectionMatrix(); scene.updateMatrixWorld(true);

    if (room.floating) for (const [id, name] of names) {
      probe.copy(id === 'window' ? slide.localToWorld(new THREE.Vector3(size / 2, -size / 2, 0)) : point(id, corners[NAMED[id][0]])).project(camera);
      name.style.transform = `translate(${((probe.x * 0.5 + 0.5) * vw).toFixed(1)}px, ${((-probe.y * 0.5 + 0.5) * vh).toFixed(1)}px)`;
      name.style.opacity = String(apart * (shown(id) ? 1 : 0.55)); name.style.visibility = apart > 0.05 ? 'visible' : 'hidden';
    }
  }
  for (const [id, name] of names) name.dataset.side = NAMED[id][1];

  // --- Each frame -----------------------------------------------------------------------------------------------------
  let last = performance.now(), swayed = 0, pause = 33, spent = 0, seen = 0;
  function frame(now: number) {
    const passed = now - last, dt = Math.min(0.05, passed / 1000); last = now;
    if (document.hidden) return;
    // A computer that can't keep up gets a softer picture and slower leaves.
    if (passed < 400) { spent += passed; if (++seen === 50) { if (spent / seen > 30 && pause < 100) { pause += 34; renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.3)); renderer.setSize(vw, vh, false); } spent = seen = 0; } }
    /** Brings something nearer to where it should be; at once for whoever asked for less motion. */
    const near = (is: number, to: number, pace: number, least = 0.001) => { if (is === to) return is; dirty = true; return calm || Math.abs(to - is) < least ? to : is + (to - is) * Math.min(1, dt * pace); };
    // The hall follows the lever like something heavy: a spring that never overshoots.
    if (calm || (Math.abs(goal - at) < 0.0004 && Math.abs(speed) < 0.0004)) { if (at !== goal) { at = goal; dirty = true; } speed = 0; }
    else { speed += (81 * (goal - at) - 18 * speed) * dt; at += speed * dt; dirty = true; }
    turn.x = near(turn.x, turn.toX, 14); turn.y = near(turn.y, turn.toY, 14);
    for (const edge of ['left', 'top', 'right', 'bottom'] as const) free[edge] = near(free[edge], room[edge], 10, 0.5);
    for (const id of ALL) pulled[id] = near(pulled[id], look.chosen === id ? 1 : 0, 9, 0.002);
    let moved = false;
    for (const { model } of models) moved = model.update(dt, now / 1000, calm) || moved;
    if (moved) { dirty = true; renderer.shadowMap.needsUpdate = true; shadeOld ||= models.every(({ model }) => Math.abs(model.angle - model.target) < 0.01); }
    if (run >= 0) {
      const before = run; run += dt / (calm ? 0.4 : 1.5); dirty = true;
      if (before < 1 && run >= 1) options.onSigned('there');
      if (run >= 2) { run = -1; options.onSigned('back'); }
      spark.visible = run >= 0 && !calm;
      if (spark.visible) spark.position.copy(wires[0].path!.getPoint(smooth(run < 1 ? run : 2 - run)));
    }
    if (side.clock.tick()) dirty = true;
    if (now - swayed > pause && !calm) { swayed = now; hallParts.gobo.update(now / 1000); side.clock.swing(); for (const { model } of models) model.ambient(now / 1000); dirty = true; }
    if (television && tv.tick(now, calm)) { television.show(now, calm); dirty = true; }
    // (A display of 120 Hz or more gets every other frame.)
    if (!dirty || now - full < 9) return;
    dirty = false; full = now;
    if (shadeOld) workOutShade();
    place(); renderer.render(scene, camera);
  }

  // --- Hands ------------------------------------------------------------------------------------------------------------
  const hands = new AbortController(), { signal } = hands, ray = new THREE.Raycaster();
  /** Whether there is anything on a sheet under the ray. */
  const marked = (id: LayerId, least = 40) => {
    const { face, ink, group } = sheets.get(id)!, hit = face && group.visible ? ray.intersectObject(face)[0]?.uv : undefined;
    if (!hit || !ink) return false;
    const { data } = ink.getContext('2d')!.getImageData(Math.max(0, Math.floor(hit.x * ink.width) - 4), Math.max(0, Math.floor((1 - hit.y) * ink.height) - 4), 8, 8);
    for (let i = 3; i < data.length; i += 4) if (data[i] > least) return true;
    return false;
  };
  function under(event: PointerEvent): LayerId | null {
    const box = stage.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / vw) * 2 - 1, 1 - ((event.clientY - box.top) / vh) * 2), camera);
    if (marked('words')) return 'words';
    if (slide.visible && ray.intersectObject(glass).length) return 'window';
    if (shown('doors') && ray.intersectObjects(doors, true).length) return 'doors';
    if (marked('shade', 60)) return 'shade';
    if (shown('wall') && ray.intersectObjects(walls).length) return 'wall';
    return (['floor', 'photo', 'behind'] as const).find((id) => marked(id)) ?? null;
  }
  const within = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));
  let hold: { x: number; y: number; toX: number; toY: number; far: boolean } | null = null, looked = 0;
  stage.addEventListener('pointerdown', (event) => { if (event.button) return; hold = { x: event.clientX, y: event.clientY, toX: turn.toX, toY: turn.toY, far: false }; stage.setPointerCapture(event.pointerId); }, { signal });
  stage.addEventListener('pointermove', (event) => {
    if (!hold) { if (event.timeStamp - looked > 60) { looked = event.timeStamp; stage.style.cursor = goal > 0.5 ? (under(event) ? 'pointer' : 'grab') : ''; } return; }
    const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
    if (Math.hypot(dx, dy) > 8) hold.far = true;
    if (hold.far && goal > 0.3) { turn.toX = within(hold.toX - dx * 0.004, -0.5, 1.15); turn.toY = within(hold.toY + dy * 0.003, -0.35, 0.5); stage.style.cursor = 'grabbing'; dirty = true; }
  }, { signal });
  const letGo = (event: PointerEvent) => { if (hold && !hold.far && event.type === 'pointerup' && goal > 0.5) options.onTouch(under(event)); hold = null; };
  stage.addEventListener('pointerup', letGo, { signal }); stage.addEventListener('pointercancel', letGo, { signal });
  stage.addEventListener('wheel', (event) => { if (event.ctrlKey) return; event.preventDefault(); options.onPull(within(goal + event.deltaY * (event.deltaMode ? 0.04 : 0.0012), 0, 1)); }, { signal, passive: false });

  /** The lamp was pulled: another light, and the page's layers as they are by it. */
  async function goNight(next: boolean) {
    night = next;
    const pictures = await picturesOf(next).catch(() => null);
    if (!pictures || signal.aborted || night !== next) return;
    engine.setMood(next ? 'night' : 'afternoon'); sunBase = light.intensity; tint();
    reink('words', pictures.words); reink('photo', pictures.photo); reink('floor', pictures.floor);
    sunlit.material.map!.dispose(); sunlit.material.map = texture(pictures.sun);
    shadeOld = dirty = true;
  }

  side.clock.tick(); if (tv.tick(performance.now(), true)) television?.show(performance.now(), true);
  renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) Object.assign(window, { __apart: { /** Puts it there at once, for a picture of it. */ jump: (lever: number) => { goal = at = lever; speed = 0; for (const id of ALL) pulled[id] = look.chosen === id ? 1 : 0; Object.assign(free, { left: room.left, top: room.top, right: room.right, bottom: room.bottom }); dirty = true; } } });
  return {
    pull(lever) { goal = lever; if (lever < 0.02) turn.toX = turn.toY = 0; dirty = true; },
    look(next) {
      const was = look; look = next; dirty = true;
      if (['doors', 'wall'].some((id) => was.out.has(id as LayerId) !== next.out.has(id as LayerId))) shadeOld = true;
      if (was.out !== next.out || was.only !== next.only) renderer.shadowMap.needsUpdate = true;
      if (was.ajar !== next.ajar) for (const { model } of models) model.target = next.ajar ? 1.1 : 0;
      if (night !== next.night) void goNight(next.night);
    },
    room(next) {
      const begun = room.right || room.bottom; room = next;
      if (!next.floating) for (const name of names.values()) name.removeAttribute('style');
      if (!begun) Object.assign(free, { left: next.left, top: next.top, right: next.right, bottom: next.bottom });
      dirty = true;
    },
    sign() { if (run < 0) run = 0; },
    dispose() { hands.abort(); watch.disconnect(); engine.dispose(); },
  };
}
