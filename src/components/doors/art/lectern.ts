import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createTextureTools } from './textures';

/**
 * The guest book's lectern, standing in the hall right of the Garden door: a turned walnut post on a
 * stepped plinth, a slanted desk with a lip, and on it the book lying open, worn brown leather with
 * gilt edges and a red ribbon. An arm off the post holds the inkpot and its quill.
 *
 * About 1.75 tall to the top of the book (the doors' handles are at 1.65), 0.92 wide, 0.62 deep;
 * its origin is on the floor under the middle of the post. The right-hand page carries the names of
 * the last few guests (setNames), in ink, and a loose page lifts when the lectern is hovered.
 */
export interface Lectern {
  group: THREE.Group;
  /** The right-hand page's newest signatures. */
  setNames(names: string[]): void;
  hover(on: boolean): void;
  /** Advances the lifting page; true while it moves. */
  tick(dt: number): boolean;
}

const tools = createTextureTools(4127);
const walnut = new THREE.MeshStandardMaterial({ map: tools.paintedWood('#5e4532', '#3c2b1d', 0.14), roughness: 0.62 });
const walnutDark = new THREE.MeshStandardMaterial({ map: tools.paintedWood('#4a3526', '#2e2016', 0.12), roughness: 0.66 });
const leather = new THREE.MeshStandardMaterial({ color: '#6b3f24', roughness: 0.72 });
const gilt = new THREE.MeshStandardMaterial({ color: '#d2ad5a', roughness: 0.3, metalness: 0.9 });
const brass = new THREE.MeshStandardMaterial({ color: '#c2a560', roughness: 0.32, metalness: 0.85 });
const pageEdge = new THREE.MeshStandardMaterial({ color: '#e6dbbf', roughness: 0.9 });
const ribbon = new THREE.MeshStandardMaterial({ color: '#9e2b25', roughness: 0.55, side: THREE.DoubleSide });
const ink = new THREE.MeshStandardMaterial({ color: '#1c2430', roughness: 0.12, metalness: 0.1 });
const feather = new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.85, side: THREE.DoubleSide });

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const block = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, r = 0.012) =>
  add(parent, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), material, x, y, z);

/** Old paper, with ruled lines, a heading and (on the right) the newest guests' names. */
function pageTexture(side: 'left' | 'right', names: string[] = []) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 680;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(side === 'left' ? 512 : 0, 0, side === 'left' ? 0 : 512, 0);
  g.addColorStop(0, '#d9cba6'); g.addColorStop(0.12, '#f1e7cd'); g.addColorStop(1, '#f6eedb');
  c.fillStyle = g; c.fillRect(0, 0, 512, 680);
  for (let i = 0; i < 2600; i++) { c.globalAlpha = Math.random() * 0.05; c.fillStyle = i % 2 ? '#7a5c38' : '#fffdf4'; c.fillRect(Math.random() * 512, Math.random() * 680, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  c.globalAlpha = 0.35; c.strokeStyle = '#9fb0bf'; c.lineWidth = 2;
  for (let y = 150; y < 650; y += 56) { c.beginPath(); c.moveTo(40, y); c.lineTo(472, y); c.stroke(); }
  c.globalAlpha = 1;
  if (side === 'left') {
    c.fillStyle = '#7a5a2a'; c.textAlign = 'center';
    c.font = 'italic 600 66px "Cormorant Garamond", Georgia, serif'; c.fillText('Guests', 256, 98);
    c.font = '34px HDSCaveat, cursive'; c.fillStyle = '#4a3a2c';
    c.fillText('Sign, draw, paste,', 256, 196); c.fillText('leave a little mark.', 256, 252);
    c.fillText('Pens on the right →', 256, 420);
  } else {
    c.fillStyle = '#2c3440'; c.textAlign = 'left';
    const list = names.length ? names.slice(0, 7) : ['Be the first…'];
    list.forEach((name, i) => {
      c.save();
      c.translate(56 + (i % 2) * 24, 140 + i * 72);
      c.rotate((i % 3 - 1) * 0.03);
      c.font = `${38 - Math.min(12, Math.max(0, name.length - 14))}px HDSCaveat, cursive`;
      c.fillText(names.length ? `${name} was here` : name, 0, 0, 400);
      c.restore();
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * A block of pages that arches up from the spine and rolls down to its outer edge, the way an open
 * book's pages do (a box whose top is bent; side = -1 for the left half, 1 for the right).
 */
function pageBlock(side: number) {
  const geometry = new THREE.BoxGeometry(0.41, 0.032, 0.535, 16, 1, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    // 0 at the spine, 1 at the outer edge.
    const u = (x * side + 0.205) / 0.41;
    const lift = 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) * (1 - u * 0.35);
    position.setY(i, y + (y > 0 ? lift : lift * 0.85));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A turned post: a lathe profile of bead, vase and collar, the way a wood turner would cut it. */
function post() {
  const profile: [number, number][] = [
    [0.001, 0], [0.13, 0], [0.13, 0.04], [0.09, 0.07], [0.1, 0.1], [0.08, 0.15], [0.072, 0.3], [0.1, 0.42], [0.125, 0.55],
    [0.118, 0.66], [0.085, 0.76], [0.072, 0.92], [0.09, 0.98], [0.07, 1.02], [0.066, 1.12], [0.08, 1.16], [0.1, 1.19], [0.001, 1.2],
  ];
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
}

/** A quill: a curved shaft with a feathered vane either side, cut from two bent planes. */
function quill(parent: THREE.Object3D) {
  const q = new THREE.Group();
  parent.add(q);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.22, 0), new THREE.Vector3(0.09, 0.46, 0.01));
  add(q, new THREE.TubeGeometry(curve, 16, 0.006, 5, false), pageEdge);
  for (const sideSign of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.1);
    shape.bezierCurveTo(0.05 * sideSign, 0.18, 0.06 * sideSign, 0.34, 0.012 * sideSign, 0.47);
    shape.lineTo(0, 0.46);
    const vane = add(q, new THREE.ShapeGeometry(shape, 12), feather);
    vane.rotation.y = sideSign * 0.35;
    vane.position.x = 0.012 * (sideSign + 1);
  }
  return q;
}

export function createLectern(): Lectern {
  const group = new THREE.Group();
  group.name = 'lectern';

  // Plinth, two steps.
  block(group, 0.78, 0.07, 0.58, 0, 0.035, 0, walnutDark, 0.02);
  block(group, 0.6, 0.06, 0.44, 0, 0.1, 0, walnut, 0.02);
  // The turned post, and a square capital to carry the desk.
  add(group, post(), walnut, 0, 0.13, 0);
  block(group, 0.34, 0.06, 0.3, 0, 1.36, 0, walnutDark, 0.015);

  // The desk, tipped towards the visitor, with a lip that holds the book.
  const desk = new THREE.Group();
  desk.position.set(0, 1.42, 0.02);
  desk.rotation.x = 0.46;
  group.add(desk);
  block(desk, 0.92, 0.045, 0.62, 0, 0, 0, walnut, 0.015);
  block(desk, 0.92, 0.07, 0.035, 0, 0.035, 0.3, walnutDark, 0.012);
  // Brackets under the desk.
  for (const x of [-0.12, 0.12]) { const b = block(desk, 0.035, 0.12, 0.36, x, -0.07, -0.02, walnutDark, 0.01); b.rotation.x = -0.25; }

  // The book, open: covers, page blocks curving up from the spine, gilt edges, the ribbon.
  const book = new THREE.Group();
  book.position.set(0, 0.03, 0.0);
  desk.add(book);
  const left = pageTexture('left');
  let right = pageTexture('right');
  const pageMaterial = (map: THREE.Texture) => [pageEdge, pageEdge, new THREE.MeshStandardMaterial({ map, roughness: 0.92 }), pageEdge, pageEdge, pageEdge];
  const rightMaterials = pageMaterial(right);
  for (const s of [-1, 1]) {
    const half = new THREE.Group();
    half.position.x = s * 0.006;
    half.rotation.z = -s * 0.1;
    book.add(half);
    block(half, 0.44, 0.018, 0.57, s * 0.22, 0, 0, leather, 0.008);
    // Gilt rule along the cover's edge, where it shows past the pages.
    block(half, 0.44, 0.02, 0.008, s * 0.22, 0.001, 0.284, gilt, 0.003);
    block(half, 0.006, 0.02, 0.57, s * 0.438, 0.001, 0, gilt, 0.003);
    const pages = add(half, pageBlock(s), s < 0 ? pageMaterial(left) : rightMaterials, s * 0.21, 0.025, 0);
    pages.castShadow = true;
  }
  // The spine's hump between the pages.
  const spine = add(book, new THREE.CylinderGeometry(0.018, 0.018, 0.57, 10, 1, false, 0, Math.PI), leather, 0, 0.02, 0);
  spine.rotation.x = Math.PI / 2;
  // A loose page on the right that lifts when someone comes near.
  const leafPivot = new THREE.Group();
  leafPivot.position.set(0.004, 0.044, 0);
  book.add(leafPivot);
  const leaf = add(leafPivot, new THREE.PlaneGeometry(0.4, 0.53, 6, 1), new THREE.MeshStandardMaterial({ color: '#f3ead3', roughness: 0.95, side: THREE.DoubleSide }), 0.205, 0, 0);
  leaf.rotation.x = -Math.PI / 2;
  // Ribbon bookmark, from the spine over the lip and down.
  const ribbonCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.01, 0.05, -0.1), new THREE.Vector3(0.03, 0.05, 0.25), new THREE.Vector3(0.04, 0.0, 0.33), new THREE.Vector3(0.045, -0.2, 0.36), new THREE.Vector3(0.05, -0.34, 0.33)]);
  add(desk, new THREE.TubeGeometry(ribbonCurve, 24, 0.009, 4, false), ribbon);

  // An arm off the post with a small round tray: the inkpot, and the quill standing in it.
  const arm = block(group, 0.34, 0.03, 0.05, 0.2, 1.02, 0.02, walnutDark, 0.01);
  arm.rotation.z = 0.06;
  add(group, new THREE.CylinderGeometry(0.11, 0.1, 0.025, 24), walnut, 0.4, 1.04, 0.02);
  add(group, new THREE.CylinderGeometry(0.06, 0.07, 0.1, 20), ink, 0.4, 1.1, 0.02);
  add(group, new THREE.CylinderGeometry(0.032, 0.04, 0.03, 16), brass, 0.4, 1.165, 0.02);
  const q = quill(group);
  q.position.set(0.39, 1.12, 0.02);
  q.rotation.set(0.1, 0.4, -0.38);

  // The lifting page: a small spring, so it rises, settles and drops back naturally.
  let target = 0, angle = 0, speed = 0, names: string[] = [];
  return {
    group,
    setNames(next) {
      if (next.join('\n') === names.join('\n')) return;
      names = next;
      const fresh = pageTexture('right', names);
      (rightMaterials[2] as THREE.MeshStandardMaterial).map = fresh;
      (rightMaterials[2] as THREE.MeshStandardMaterial).needsUpdate = true;
      right.dispose();
      right = fresh;
    },
    hover(on) { target = on ? 0.55 : 0; },
    tick(dt) {
      const step = Math.min(dt, 0.05);
      speed += ((target - angle) * 60 - speed * 9) * step;
      angle += speed * step;
      leafPivot.rotation.z = angle;
      // The page curls as it lifts: its far edge bends a little further.
      leaf.rotation.y = -angle * 0.25;
      return Math.abs(target - angle) > 0.001 || Math.abs(speed) > 0.001;
    },
  };
}
