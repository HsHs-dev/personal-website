import * as THREE from 'three';
import { plasterTexture } from './light';
import { buildClock, CLOCK_BOUNDS, contactShadowTexture } from './clock';

/**
 * The hall's right-hand wall, its wall clock and its antique pull-chain lamp.
 *
 * The hall is seen through an orthographic camera, so a real side wall would be edge-on and invisible.
 * Instead the wall is drawn as it would look in one-point perspective: every line that runs into the
 * room (its foot, the top of its skirting board) heads for one vanishing point in the middle of the back
 * wall at eye height, and it starts exactly where the back wall's floor line and skirting end. The clock
 * and the lamp are modelled in 3D (brass, enamel, glass) and turned to face out from that wall, so the
 * room's own light (afternoon sun, moon, the lamp itself) falls on them like everything else.
 */

/** Screen coordinates (px, from the stage's top left) to the world, on the plane z = depth. */
export type ToWorld = (x: number, y: number, depth: number) => THREE.Vector3;

export interface SideWallLayout {
  /** Stage size, px. */
  width: number;
  height: number;
  /** Where the back wall ends (the corner), px from the left. */
  corner: number;
  /** At the corner: the foot of the wall, and the top of the skirting board, px from the top. */
  foot: number;
  skirtTop: number;
  /** The vanishing point. */
  vx: number;
  vy: number;
  /** Pixels per world unit at the back wall. */
  unit: number;
  toWorld: ToWorld;
  /** Doors stacked two by two (phones): the upper row's floor, in world units, and smaller fittings. */
  upper: number | null;
}

// Facing out of the wall into the room, as the camera sees it: mostly left, a little towards us.
const OUT = new THREE.Vector3(-0.86, 0, 0.5).normalize();
// A local frame for things fixed to the wall: +x out of the wall, +y up, +z along the wall into the room.
const FACING = Math.atan2(-OUT.z, OUT.x); // rotation about y that turns +x into OUT
const WALL_Z = 1.6;

/** A soft round glow, for the halo around the shade at night. */
function glowTexture() {
  const size = 128, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // A gaussian falloff (many stops), so the halo has no visible edge.
  for (let i = 0; i <= 12; i++) {
    const r = i / 12, a = Math.exp(-r * r * 6) * (1 - r);
    gradient.addColorStop(r, `rgba(255,${Math.round(170 + 50 * a)},${Math.round(100 + 60 * a)},${a.toFixed(3)})`);
  }
  g.fillStyle = gradient; g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The lamp's light as it lands on the wall: no disc, but a wash. Most of it falls out of the open
 * bottom of the shade (a broad, soft fan downwards), a little leaks up past the fitter, and it all
 * fades the way light does, fast near the lamp and then a long, gentle tail.
 */
function wallWashTexture() {
  // A soft wash with no detail: 128 by 192 is plenty (the GPU smooths it as it scales it up).
  const w = 128, h = 192, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const image = g.createImageData(w, h);
  const cx = w / 2, cy = h * 0.34; // where the shade is
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2);
    // Below the shade the light spreads wider the further it falls; above, it is a narrower, dimmer
    // glow. The two blend smoothly into each other (t), so there is no seam at the shade.
    const t0 = Math.min(1, Math.max(0, (dy + 0.25) / 0.45)), t = t0 * t0 * (3 - 2 * t0);
    const spread = 0.62 + t * (Math.max(0, dy) * 0.9 - 0.07);
    const r = Math.hypot(dx / spread, dy / (0.7 + 0.45 * t));
    let k = Math.exp(-r * r * 2.2) * 0.8 + Math.exp(-r * 3.2) * 0.35;
    k *= 0.55 + 0.45 * t; // less light goes up than comes out the bottom
    const edge = Math.min(1, Math.min(x, w - x) / (w * 0.18), Math.min(y, h - y) / (h * 0.14)); // never a hard border
    k *= edge * edge * (3 - 2 * edge);
    const i = (y * w + x) * 4;
    image.data[i] = 255; image.data[i + 1] = 170 + 60 * Math.min(1, k); image.data[i + 2] = 92 + 70 * Math.min(1, k);
    image.data[i + 3] = Math.round(255 * Math.min(1, k));
  }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const brass = () => new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 1, roughness: 0.32, envMapIntensity: 1.6 });
const darkBrass = () => new THREE.MeshStandardMaterial({ color: '#8a6527', metalness: 1, roughness: 0.45, envMapIntensity: 1.2 });

/** A tulip shade: a lathe profile, gently fluted. */
function tulipGeometry() {
  const points: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; // 0 at the top (fitter), 1 at the rim
    const radius = 0.11 + 0.26 * Math.sin(t * Math.PI * 0.62) + 0.06 * t * t;
    points.push(new THREE.Vector2(radius, -t * 0.5));
  }
  const geometry = new THREE.LatheGeometry(points, 72);
  // Flutes: twelve soft ridges, and a scalloped rim.
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const angle = Math.atan2(v.z, v.x);
    const depth = -v.y / 0.5;
    const flute = 1 + 0.035 * Math.cos(angle * 12) * depth;
    v.x *= flute; v.z *= flute;
    v.y -= depth > 0.97 ? 0.02 * Math.max(0, Math.cos(angle * 12)) : 0;
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildLamp() {
  // Built in the wall's frame: +x out into the room, +y up, the wall at x = 0.
  const group = new THREE.Group();
  const metal = brass(), metalDark = darkBrass();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 40), metal);
  plate.rotation.z = Math.PI / 2; plate.scale.set(1.7, 1, 1); plate.position.x = 0.025;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12), metal);
  knob.position.set(0.07, 0, 0);
  // The arm: a swan neck out of the plate, curling over and down to the fitter.
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0.3, 0.12, 0), new THREE.Vector3(0.62, 0.22, 0),
    new THREE.Vector3(0.86, 0.14, 0), new THREE.Vector3(0.92, -0.02, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.026, 12), metal);
  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 24, Math.PI * 1.4), metalDark);
  scroll.position.set(0.32, 0.04, 0); scroll.rotation.z = Math.PI * 0.2;
  const fitter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.09, 24), metal);
  fitter.position.set(0.92, -0.07, 0);
  const shadeMaterial = new THREE.MeshPhysicalMaterial({
    color: '#efc27e', roughness: 0.38, metalness: 0, transmission: 0, transparent: true, opacity: 0.93, side: THREE.DoubleSide,
    sheen: 0.4, sheenColor: new THREE.Color('#fff0d0'), clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: new THREE.Color('#ffb85a'), emissiveIntensity: 0,
  });
  const shade = new THREE.Mesh(tulipGeometry(), shadeMaterial);
  shade.position.set(0.92, -0.1, 0);
  const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 0, roughness: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), bulbMaterial);
  bulb.position.set(0.92, -0.46, 0);
  // The pull chain: brass beads, and a brass pull at the end. It hangs from the fitter's side.
  const chain = new THREE.Group();
  chain.position.set(0.99, -0.14, 0.07);
  const BEADS = 22, step = 0.045;
  // The chain starts inside the shade, so even pulled all the way its top never shows.
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 10, 6), metal, BEADS);
  const m = new THREE.Matrix4();
  for (let i = 0; i < BEADS; i++) beads.setMatrixAt(i, m.makeTranslation(0, -i * step, 0));
  const pullPoints = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.02, -0.02), new THREE.Vector2(0.034, -0.07), new THREE.Vector2(0.03, -0.11), new THREE.Vector2(0.012, -0.135), new THREE.Vector2(0.001, -0.14)];
  const pull = new THREE.Mesh(new THREE.LatheGeometry(pullPoints, 24), metal);
  pull.position.y = -BEADS * step;
  chain.add(beads, pull);
  // Where the back plate meets the wall: a soft dark ring of shadow, so it is fixed to the plaster.
  const plateShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.72),
    new THREE.MeshBasicMaterial({ color: '#1a0a02', transparent: true, opacity: 0.6, depthWrite: false, map: contactShadowTexture((g, size) => { g.beginPath(); g.ellipse(size / 2, size / 2, size * 0.3, size * 0.44, 0, 0, Math.PI * 2); g.fill(); }, 0.1) }),
  );
  plateShadow.rotation.y = Math.PI / 2; // lying on the wall (its normal along +x, out of the wall)
  plateShadow.position.set(0.004, -0.035, -0.01);
  plateShadow.renderOrder = -1;
  group.add(plateShadow);
  for (const part of [plate, knob, arm, scroll, fitter, shade, pull]) { part.castShadow = true; part.receiveShadow = true; }
  group.add(plate, knob, arm, scroll, fitter, shade, bulb, chain);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0.92, -0.32, 0);
  glow.scale.set(1.9, 1.9, 1);
  group.add(glow);
  // The chain's own motion, as two springs: how far it is pulled down, and how far it swings. Held, it
  // follows the hand; let go, it springs back up and swings until it settles.
  const REST = -0.14, REACH = 0.13;
  let down = 0, downSpeed = 0, swing = 0, swingSpeed = 0, held = false, moving = false;
  const place = () => { chain.position.y = REST - REACH * down; chain.rotation.z = swing; };
  return {
    group, shade, chain, glow, shadeMaterial, bulbMaterial,
    /** Whether the chain is anywhere but hanging still. */
    get displaced() { return moving || held; },
    /** Chain length in local units (for the page's button over it). */
    chainLength: BEADS * step + 0.14,
    /** A quick tug (a click, or the keyboard): down and back up, with a swing. */
    pull() { held = false; moving = true; downSpeed = 9; swingSpeed = 2.2; },
    /** Held in the hand: pulled down by `amount` (0 to 1), drawn sideways by `side` (-1 to 1). */
    // The lamp hangs on the side wall, turned to face the room: turning the chain one way about its own z
    // swings its end the other way on screen, so the hand's direction is flipped here.
    hold(amount: number, side: number) { held = true; moving = true; down = amount; swing = -side * 0.32; downSpeed = swingSpeed = 0; place(); },
    /** Let go: it flies back up and swings, harder the further it was drawn aside. */
    release() { held = false; moving = true; swingSpeed += -swing * 2 + (down > 0.2 ? 1.4 : 0); },
    /** Returns true while the chain is still moving. */
    tick(dt: number) {
      if (!moving || held) return false;
      const step = Math.min(dt, 1 / 30);
      downSpeed += (-170 * down - 13 * downSpeed) * step;
      down = Math.max(-0.08, down + downSpeed * step);
      swingSpeed += (-38 * swing - 1.6 * swingSpeed) * step;
      swing += swingSpeed * step;
      place();
      if (Math.abs(down) < 0.001 && Math.abs(downSpeed) < 0.01 && Math.abs(swing) < 0.002 && Math.abs(swingSpeed) < 0.01) {
        down = downSpeed = swing = swingSpeed = 0; place(); moving = false;
      }
      return true;
    },
    setNight(value: number) {
      shadeMaterial.emissiveIntensity = 1.35 * value;
      bulbMaterial.emissiveIntensity = 3 * value;
      (glow.material as THREE.SpriteMaterial).opacity = 0.6 * value;
    },
  };
}

/**
 * Where surfaces meet, less light reaches: along the foot of each wall, and into the corner between
 * them. A real renderer finds this with ambient occlusion; the hall's walls and floor are painted in
 * perspective (and the floor is the page's, behind the scene), so the occlusion is painted too, as soft
 * bands laid exactly along those seams on screen. Each band is darkest at its seam and fades away from
 * it the way occlusion does: fast near the seam, then a long, faint tail.
 */
const BACK_Z = -1.19; // just in front of the back wall's skirting, behind every door
const OCCLUSION = '#2a0d02';
function occlusionBand(geometry: THREE.BufferGeometry, l: SideWallLayout, line: { x: number; y: number }[], reach: (i: number) => { dx: number; dy: number }, strength: (i: number) => number, depth: (i: number) => number) {
  const rows = 8;
  const positions: number[] = [], colors: number[] = [], index: number[] = [];
  line.forEach((p, i) => {
    const { dx, dy } = reach(i);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const w = l.toWorld(p.x + dx * t, p.y + dy * t, depth(i));
      positions.push(w.x, w.y, w.z);
      // Occlusion's falloff: steep at the seam, then a long faint tail.
      const a = strength(i) * (0.72 * Math.pow(1 - t, 3) + 0.28 * Math.pow(1 - t, 1.2));
      colors.push(1, 1, 1, a);
    }
  });
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
}

export function createSideWall(scene: THREE.Scene) {
  const wallMaterial = new THREE.MeshStandardMaterial({ color: '#d6a377', roughness: 1, bumpMap: plasterTexture(), bumpScale: 0.6, vertexColors: true });
  const wall = new THREE.Mesh(new THREE.BufferGeometry(), wallMaterial);
  wall.receiveShadow = true;
  const skirtMaterial = new THREE.MeshStandardMaterial({ color: '#7d3f1f', roughness: 0.7, vertexColors: true });
  const skirt = new THREE.Mesh(new THREE.BufferGeometry(), skirtMaterial);
  skirt.receiveShadow = true;
  const clock = buildClock();
  const lamp = buildLamp();
  const wallGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: wallWashTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(wall, skirt, clock.group, lamp.group, wallGlow);
  // The wall and skirting are lit as if they turned towards the room (their normals say so) but really
  // face the camera, painted in perspective. Ambient occlusion reads normals and depth, so it would see
  // them leaning into themselves and shade them all over: it gets stand-ins that face the way they truly
  // do, and never sees the painted ones.
  const occlusionStandIns = [wall, skirt].map((part) => {
    part.userData.noOcclusion = true;
    const twin = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    twin.visible = false;
    part.geometry.userData.twin = twin.geometry;
    scene.add(twin);
    return twin;
  });
  // The occlusion along the seams (see occlusionBand): the floor along the back wall, the floor along
  // this wall, and the corner where the two walls meet.
  const occlusionMaterial = new THREE.MeshBasicMaterial({ color: OCCLUSION, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const seams = ['backFloor', 'sideFloor', 'corner'].map((name) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), occlusionMaterial);
    mesh.name = name; mesh.renderOrder = -1; mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const lampLight = new THREE.PointLight('#ffad5a', 0, 0, 2);
  lampLight.castShadow = false;
  // Light bounces: a weak, wide second source further out in the room, so the warmth reaches the
  // floor and the corner softly instead of stopping at the edge of the pool.
  const bounce = new THREE.PointLight('#ff9e57', 0, 0, 1);
  scene.add(lampLight, bounce);

  /**
   * The wall as a grid of points, each placed where one-point perspective puts it. Rows run from the
   * foot up (h, px at the corner's scale); columns from the corner out to past the screen's edge.
   */
  function surface(geometry: THREE.BufferGeometry, l: SideWallLayout, from: number, to: number, shade: (u: number, v: number) => number) {
    const cols = 14, rows = 10, right = l.width + 40;
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [], index: number[] = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const x = l.corner + (right - l.corner) * u;
      const s = (x - l.vx) / (l.corner - l.vx); // how much nearer than the corner this column is
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const h = from + (to - from) * v;
        const y = l.vy + (l.foot - h - l.vy) * s;
        const p = l.toWorld(x, y, WALL_Z);
        positions.push(p.x, p.y, p.z);
        normals.push(OUT.x, OUT.y, OUT.z);
        uvs.push(u * s * 2.2, (h / l.unit) * 0.4);
        const k = shade(u, v);
        colors.push(k, k, k);
      }
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j, b = a + rows + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    // Its stand-in for the AO: the same points, facing the way the surface really faces (the camera).
    const twin = geometry.userData.twin as THREE.BufferGeometry | undefined;
    if (twin) {
      twin.setAttribute('position', geometry.getAttribute('position'));
      twin.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, k) => (k % 3 === 2 ? 1 : 0)), 3));
      twin.setIndex(geometry.index);
      twin.computeBoundingSphere();
    }
  }

  /** Where a point on the wall falls on screen: depth u (0 corner, 1 screen edge), height h px above the foot at the corner's scale. */
  function onWall(l: SideWallLayout, u: number, h: number) {
    const x = l.corner + (l.width - l.corner) * u;
    const s = (x - l.vx) / (l.corner - l.vx);
    return { x, y: l.vy + (l.foot - h - l.vy) * s, s };
  }

  return {
    clock, lamp, lampLight,
    layout(l: SideWallLayout) {
      // Darker into the corner (where two walls meet less light reaches) and just above the skirting.
      const skirtHeight = l.foot - l.skirtTop;
      const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
      surface(wall.geometry, l, skirtHeight, l.foot + l.height, (u, v) => (0.6 + 0.4 * ease(u * 3)) * (0.86 + 0.14 * ease(v * 7)));
      surface(skirt.geometry, l, 0, skirtHeight, (u) => 0.66 + 0.34 * ease(u * 3));
      // The seams' occlusion. Reaches are in px at the back wall's scale (l.unit px a world unit), and
      // shrink with distance along the side wall as everything else there does.
      const along = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
      const back = along(-40, l.corner, 24).map((x) => ({ x, y: l.foot }));
      // On the floor in front of the back wall's skirting, all the way along; deepest towards the corner.
      occlusionBand(seams[0].geometry, l, back, () => ({ dx: 0, dy: 1.15 * l.unit }), (i) => 0.4 + 0.2 * ease((back[i].x - (l.corner - 2.2 * l.unit)) / (2.2 * l.unit)), () => BACK_Z);
      // On the floor along this wall's foot, coming towards us.
      const side = along(0, 1.04, 24).map((u) => onWall(l, u, 0));
      occlusionBand(seams[1].geometry, l, side, (i) => ({ dx: 0, dy: 1.15 * l.unit * side[i].s }), (i) => 0.6 * (0.75 + 0.25 * (1 - i / 24)), () => WALL_Z + 0.01);
      // Into the corner, on the back wall and its skirting, from the floor up.
      const up = along(l.foot, -20, 16).map((y) => ({ x: l.corner, y }));
      occlusionBand(seams[2].geometry, l, up, () => ({ dx: -1.5 * l.unit, dy: 0 }), (i) => 0.36 * (0.65 + 0.35 * (1 - i / 16)), () => BACK_Z);
      const unitAt = (scale: number) => l.unit * scale;
      // The clock high on the wall, a little way in; the lamp further out towards us, at head height.
      const clockAt = onWall(l, 0.26, l.unit * (l.upper ? l.upper + 3.75 : 4.78));
      const lampAt = onWall(l, 0.8, l.unit * (l.upper ? 3.4 : 2.55));
      const fit = l.upper ? 0.62 : 1;
      let clockScale = (unitAt(clockAt.s) / l.unit) * 1.05 * fit;
      const lampScale = (unitAt(lampAt.s) / l.unit) * 1.15 * fit;
      // On a short screen the clock must still hang whole between the ceiling and the lamp's arm:
      // lower it if its ring would be cut off, and make it smaller if it then meets the lamp.
      const pxPerUnit = 1 / l.toWorld(clockAt.x + 1, clockAt.y, WALL_Z).distanceTo(l.toWorld(clockAt.x, clockAt.y, WALL_Z));
      const ceiling = 14, floorOfClock = lampAt.y - 0.3 * lampScale * pxPerUnit - 12;
      const extent = CLOCK_BOUNDS.top + 0.02 - CLOCK_BOUNDS.bottom;
      const room = floorOfClock - ceiling;
      if (extent * clockScale * pxPerUnit > room) clockScale = room / (extent * pxPerUnit);
      const k = clockScale * pxPerUnit;
      clockAt.y = Math.min(Math.max(clockAt.y, ceiling + (CLOCK_BOUNDS.top + 0.02) * k), floorOfClock + CLOCK_BOUNDS.bottom * k);
      // Its depth: far enough out that, turned to lie along the wall, no part of it goes into the wall.
      clock.group.position.copy(l.toWorld(clockAt.x, clockAt.y, WALL_Z + 0.15 + CLOCK_BOUNDS.halfWidth * clockScale));
      // Flat against the wall, as a clock hangs (turned just a touch our way, so the dial still reads).
      clock.group.rotation.set(0, FACING + Math.PI / 2 + 0.2, 0);
      clock.group.scale.setScalar(clockScale);
      lamp.group.position.copy(l.toWorld(lampAt.x, lampAt.y, WALL_Z + 0.45));
      lamp.group.rotation.set(0, FACING, 0);
      lamp.group.scale.setScalar(lampScale);
      lamp.group.updateMatrixWorld(true);
      const shadeWorld = lamp.shade.getWorldPosition(new THREE.Vector3());
      lampLight.position.copy(shadeWorld).add(new THREE.Vector3(0, -0.5 * lampScale, 1.4));
      bounce.position.copy(shadeWorld).add(new THREE.Vector3(-2.2 * lampScale, -2.6 * lampScale, 3.5));
      // The lamp's light washing the wall around it, at night.
      const glowAt = l.toWorld(lampAt.x, lampAt.y + 0.55 * l.unit * lampAt.s, WALL_Z + 0.02);
      wallGlow.position.copy(glowAt);
      wallGlow.scale.set(4.2 * lampScale, 6.3 * lampScale, 1);
      // Where the page should put its controls: the clock (its spoken time) and the lamp with its chain (a button).
      lamp.chain.updateMatrixWorld(true);
      // The clock's outline on screen (px).
      return {
        clock: {
          x: clockAt.x, y: clockAt.y, size: 2 * 0.6 * k,
          rect: { left: clockAt.x - CLOCK_BOUNDS.halfWidth * k * 0.65, top: clockAt.y - CLOCK_BOUNDS.top * k, width: CLOCK_BOUNDS.halfWidth * k * 1.3, height: (CLOCK_BOUNDS.top - CLOCK_BOUNDS.bottom) * k },
        },
        lampTop: shadeWorld,
        chainEnd: lamp.chain.localToWorld(new THREE.Vector3(0, -lamp.chainLength, 0)),
      };
    },
    setNight(value: number) {
      lamp.setNight(value);
      (wallGlow.material as THREE.MeshBasicMaterial).opacity = 0.42 * value;
      bounce.intensity = 2.2 * value;
    },
    wallMaterial,
    occlusionMaterial,
    occlusionStandIns,
  };
}
