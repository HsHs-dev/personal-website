import * as THREE from 'three';
import { plasterTexture } from './light';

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

function riyadhTime() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { h: get('hour') % 12, m: get('minute'), s: get('second') };
}

/** An enamel dial: cream, slightly aged, a minute track, serif numerals and the town's name. */
function dialTexture() {
  const size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = size / 2;
  const face = g.createRadialGradient(r * 0.8, r * 0.7, r * 0.1, r, r, r);
  face.addColorStop(0, '#fffaf0'); face.addColorStop(0.75, '#f3e8d0'); face.addColorStop(1, '#dccaa4');
  g.fillStyle = face; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  // A little age: faint speckle.
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,90,40,${Math.random() * 0.05})`; g.fillRect(Math.random() * size, Math.random() * size, 2, 2); }
  g.translate(r, r);
  g.strokeStyle = '#2a2015';
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.9, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * 0.83, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) {
    g.save(); g.rotate((i / 60) * Math.PI * 2);
    g.fillStyle = '#2a2015';
    if (i % 5) g.fillRect(-1.5, -r * 0.9, 3, r * 0.07); else g.fillRect(-4, -r * 0.9, 8, r * 0.11);
    g.restore();
  }
  g.fillStyle = '#231a10';
  g.font = '600 52px "Cormorant Garamond", Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    g.fillText(String(n), Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66 + 3);
  }
  g.font = '700 19px "Bricolage Grotesque Variable", system-ui, sans-serif';
  g.fillStyle = '#7a5a20';
  g.fillText('R I Y A D H', 0, r * 0.32);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A soft round glow, for the lamp's light on the wall and around the shade at night. */
function glowTexture() {
  const size = 128, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,214,150,1)'); gradient.addColorStop(0.35, 'rgba(255,176,96,0.45)'); gradient.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = gradient; g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const brass = () => new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 1, roughness: 0.32, envMapIntensity: 1.6 });
const darkBrass = () => new THREE.MeshStandardMaterial({ color: '#8a6527', metalness: 1, roughness: 0.45, envMapIntensity: 1.2 });

function buildClock() {
  const group = new THREE.Group();
  const R = 0.6;
  // Case: a deep brass drum, a rolled bezel, the enamel dial, domed glass, blued steel hands.
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.06, 0.16, 64, 1, true), darkBrass());
  drum.rotation.x = Math.PI / 2; drum.position.z = -0.08;
  const back = new THREE.Mesh(new THREE.CircleGeometry(R * 1.06, 48), darkBrass());
  back.position.z = -0.16; back.rotation.y = Math.PI;
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.065, 20, 96), brass());
  const inner = new THREE.Mesh(new THREE.TorusGeometry(R * 0.95, 0.018, 12, 96), brass());
  inner.position.z = 0.01;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 64), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.55, metalness: 0 }));
  dial.position.z = -0.03;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R * 2.2, 48, 12, 0, Math.PI * 2, 0, Math.asin(0.97 / 2.2)),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false }),
  );
  glass.rotation.x = Math.PI / 2; glass.position.z = -R * 2.2 * Math.cos(Math.asin(0.97 / 2.2)) + 0.05;
  const steel = new THREE.MeshStandardMaterial({ color: '#182235', metalness: 0.7, roughness: 0.3 });
  const hand = (length: number, width: number, tail: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, -tail); shape.lineTo(width / 2, -tail); shape.lineTo(width * 0.32, length * 0.86); shape.lineTo(0, length); shape.lineTo(-width * 0.32, length * 0.86); shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
  };
  const hour = new THREE.Mesh(hand(R * 0.5, 0.07, 0.08), steel);
  const minute = new THREE.Mesh(hand(R * 0.78, 0.05, 0.1), steel);
  const second = new THREE.Mesh(hand(R * 0.84, 0.016, 0.18), new THREE.MeshStandardMaterial({ color: '#b2402a', metalness: 0.3, roughness: 0.4 }));
  hour.position.z = -0.012; minute.position.z = 0.004; second.position.z = 0.02;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 8), brass());
  cap.position.z = 0.03;
  // A ring on top, and its nail.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 10, 32), brass());
  ring.position.set(0, R * 1.08 + 0.08, -0.06);
  for (const part of [drum, back, bezel, inner, dial, ring]) { part.castShadow = true; part.receiveShadow = true; }
  group.add(drum, back, bezel, inner, dial, hour, minute, second, cap, glass, ring);
  let shown = -1;
  return {
    group,
    /** Returns true when the hands moved (once a second). */
    tick() {
      const now = Math.floor(Date.now() / 1000);
      if (now === shown) return false;
      shown = now;
      const { h, m, s } = riyadhTime();
      hour.rotation.z = -((h + m / 60) / 12) * Math.PI * 2;
      minute.rotation.z = -((m + s / 60) / 60) * Math.PI * 2;
      second.rotation.z = -(s / 60) * Math.PI * 2;
      return true;
    },
  };
}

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
  // A few more beads above, hidden up in the fitter: a pull draws them out, as on a real switch.
  const HIDDEN = 5;
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 10, 6), metal, BEADS + HIDDEN);
  const m = new THREE.Matrix4();
  for (let i = -HIDDEN; i < BEADS; i++) beads.setMatrixAt(i + HIDDEN, m.makeTranslation(0, -i * step, 0));
  const pullPoints = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.02, -0.02), new THREE.Vector2(0.034, -0.07), new THREE.Vector2(0.03, -0.11), new THREE.Vector2(0.012, -0.135), new THREE.Vector2(0.001, -0.14)];
  const pull = new THREE.Mesh(new THREE.LatheGeometry(pullPoints, 24), metal);
  pull.position.y = -BEADS * step;
  chain.add(beads, pull);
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
    /** Chain length in local units (for the page's button over it). */
    chainLength: BEADS * step + 0.14,
    /** A quick tug (a click, or the keyboard): down and back up, with a swing. */
    pull() { held = false; moving = true; downSpeed = 9; swingSpeed = 2.2; },
    /** Held in the hand: pulled down by `amount` (0 to 1), drawn sideways by `side` (-1 to 1). */
    hold(amount: number, side: number) { held = true; moving = true; down = amount; swing = side * 0.32; downSpeed = swingSpeed = 0; place(); },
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
      (glow.material as THREE.SpriteMaterial).opacity = 0.85 * value;
    },
  };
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
  const wallGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(wall, skirt, clock.group, lamp.group, wallGlow);
  const lampLight = new THREE.PointLight('#ffad5a', 0, 0, 2);
  lampLight.castShadow = false;
  scene.add(lampLight);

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
      surface(wall.geometry, l, skirtHeight, l.foot + l.height, (u, v) => (0.72 + 0.28 * ease(u * 2.5)) * (0.92 + 0.08 * ease(v * 8)));
      surface(skirt.geometry, l, 0, skirtHeight, (u) => 0.75 + 0.25 * ease(u * 2.5));
      const unitAt = (scale: number) => l.unit * scale;
      // The clock high on the wall, a little way in; the lamp further out towards us, at head height.
      const clockAt = onWall(l, 0.26, l.unit * (l.upper ? l.upper + 3.6 : 4.7));
      const lampAt = onWall(l, 0.8, l.unit * (l.upper ? 3.4 : 2.75));
      const fit = l.upper ? 0.62 : 1;
      const clockScale = (unitAt(clockAt.s) / l.unit) * 0.92 * fit;
      const lampScale = (unitAt(lampAt.s) / l.unit) * 1.15 * fit;
      clock.group.position.copy(l.toWorld(clockAt.x, clockAt.y, WALL_Z + 0.4));
      // The dial faces out of the wall: turned towards us a little more than the wall itself, so it reads.
      clock.group.rotation.set(0, FACING + Math.PI / 2 + 0.38, 0);
      clock.group.scale.setScalar(clockScale);
      lamp.group.position.copy(l.toWorld(lampAt.x, lampAt.y, WALL_Z + 0.45));
      lamp.group.rotation.set(0, FACING, 0);
      lamp.group.scale.setScalar(lampScale);
      lamp.group.updateMatrixWorld(true);
      const shadeWorld = lamp.shade.getWorldPosition(new THREE.Vector3());
      lampLight.position.copy(shadeWorld).add(new THREE.Vector3(0, -0.4 * lampScale, 0.6));
      // The lamp's light on the wall around it, at night.
      const glowAt = l.toWorld(lampAt.x, lampAt.y + 0.25 * l.unit * lampAt.s, WALL_Z + 0.02);
      wallGlow.position.copy(glowAt);
      wallGlow.scale.set(3.4 * lampScale * 0.55, 3.4 * lampScale, 1);
      // Where the page should put its controls: the clock (its spoken time) and the lamp with its chain (a button).
      lamp.chain.updateMatrixWorld(true);
      return {
        clock: { x: clockAt.x, y: clockAt.y, size: 1.3 * l.unit * clockAt.s * fit },
        lampTop: shadeWorld,
        chainEnd: lamp.chain.localToWorld(new THREE.Vector3(0, -lamp.chainLength, 0)),
      };
    },
    setNight(value: number) {
      lamp.setNight(value);
      (wallGlow.material as THREE.MeshBasicMaterial).opacity = 0.55 * value;
    },
    wallMaterial,
  };
}
