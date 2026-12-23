import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { contactShadowTexture } from './clock';

/**
 * The big red button on the wall left of the first door, for when the hall is all too much: a sloping
 * box in hazard stripes, a steel plate screwed to it, and a mushroom of a button with the sign on it.
 *
 * 0.85 wide and 0.8 tall; its origin is its middle, on the wall.
 */
const WIDE = 0.85;

function stripes() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e9b61f'; c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#1c1a18';
  for (let x = -256; x < 512; x += 128) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 256, 0); c.lineTo(x + 320, 0); c.lineTo(x + 64, 256); c.fill(); }
  // A few years of elbows: the paint is rubbed and freckled.
  for (let i = 0; i < 700; i++) { c.globalAlpha = Math.random() * 0.12; c.fillStyle = i % 2 ? '#fff2c0' : '#3a2408'; c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3.2, 3.2);
  texture.anisotropy = 4;
  return texture;
}
/** The top of the button: a ring, and the three blades that say what it does. */
function sign() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#cf1212'; c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.strokeStyle = '#fff6ea'; c.lineWidth = 11; c.beginPath(); c.arc(0, 0, 196, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffd95c';
  for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; c.beginPath(); c.arc(0, 0, 164, a - Math.PI / 6, a + Math.PI / 6); c.arc(0, 0, 52, a + Math.PI / 6, a - Math.PI / 6, true); c.fill(); }
  c.beginPath(); c.arc(0, 0, 32, 0, Math.PI * 2); c.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createNuke() {
  const group = new THREE.Group();
  group.name = 'nuke';
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const steel = new THREE.MeshStandardMaterial({ color: '#d6d9dc', roughness: 0.38, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#55595d', roughness: 0.45, metalness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: '#c01010', roughness: 0.24, emissive: '#ff1a0a', emissiveIntensity: 0 });
  const paint = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.6 });

  // The box, from its side: flat on the wall, its face sloping back so that you look down on the button.
  const side = new THREE.Shape();
  side.moveTo(0, -0.4); side.lineTo(0.46, -0.4); side.lineTo(0.46, -0.24); side.lineTo(0.06, 0.38); side.lineTo(0, 0.38); side.closePath();
  const box = new THREE.ExtrudeGeometry(side, { depth: WIDE - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
  box.translate(0, 0, -(WIDE - 0.04) / 2);
  box.rotateY(-Math.PI / 2);
  add(group, box, paint);

  // Everything on the slope: here y is straight out of it, and -z is up along it.
  const slope = new THREE.Group(), rise = 0.62, run = 0.4;
  slope.position.set(0, 0.07, 0.26);
  slope.rotation.x = Math.atan2(rise, run);
  group.add(slope);
  add(slope, new RoundedBoxGeometry(0.75, 0.035, 0.64, 3, 0.016), steel, 0, 0.035, 0);
  for (const [x, z] of [[-0.31, -0.255], [0.31, -0.255], [-0.31, 0.255], [0.31, 0.255]]) {
    const screw = add(slope, new THREE.CylinderGeometry(0.034, 0.034, 0.016, 16), dark, x, 0.058, z);
    add(screw, new THREE.BoxGeometry(0.046, 0.006, 0.009), new THREE.MeshStandardMaterial({ color: '#26282a', roughness: 0.8 }), 0, 0.007, 0).rotation.y = x * z * 9;
  }
  const turn = (points: [number, number][], parts = 48) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), parts);
  add(slope, turn([[0.27, 0.05], [0.285, 0.066], [0.27, 0.098], [0.232, 0.112], [0.205, 0.1], [0.2, 0.05]]), steel);

  // The button. It goes in along the slope's y.
  const cap = new THREE.Group();
  slope.add(cap);
  add(cap, turn([[0.185, 0.02], [0.185, 0.17], [0.001, 0.17]]), red);
  const top = turn([[0.17, 0.15], [0.262, 0.158], [0.278, 0.176], [0.276, 0.198], [0.25, 0.22], [0.19, 0.238], [0.1, 0.248], [0.001, 0.251]], 64);
  const at = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 + at.getX(i) / 0.6, 0.5 - at.getZ(i) / 0.6);
  add(cap, top, new THREE.MeshStandardMaterial({ map: sign(), roughness: 0.2, emissive: '#ff1a0a', emissiveIntensity: 0 }));
  const lit = [red, (cap.children[1] as THREE.Mesh).material as THREE.MeshStandardMaterial];

  // The shade it throws where it touches the wall, a little to the right, away from the window.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), new THREE.MeshBasicMaterial({ map: contactShadowTexture((g, size) => g.fillRect(size * 0.1, size * 0.1, size * 0.8, size * 0.8), 0.1), transparent: true, opacity: 0.62, depthWrite: false, color: '#2a0d02' }));
  shade.position.set(0.07, -0.07, 0.004);
  shade.name = 'nuke-wall-shade';
  group.add(shade);

  let near = false, armed = false, speed = 0, clock = 0;
  return {
    group,
    hover(on: boolean) { near = on; },
    /** Held in, and glowing, while it counts down. */
    arm(on: boolean) { armed = on; clock = 0; },
    /** Whether it is anywhere but at rest. */
    get displaced() { return armed || cap.position.y !== 0; },
    /** Moves the button on; true while there is something new to draw. */
    tick(dt: number, still: boolean) {
      const to = armed ? -0.075 : near ? -0.014 : 0;
      if (!armed && cap.position.y === to && !speed) return false;
      if (still) { cap.position.y = to; speed = 0; } else {
        // A stiff spring, in small steps so that a slow frame never throws it.
        for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { speed += ((to - cap.position.y) * 900 - speed * 38) * 0.008; cap.position.y += speed * 0.008; }
        if (Math.abs(cap.position.y - to) < 0.0004 && Math.abs(speed) < 0.01) { cap.position.y = to; speed = 0; }
      }
      clock += dt;
      // (One slow breath a second. Nothing here blinks.)
      const glow = armed ? (still ? 0.3 : 0.12 + 0.3 * (0.5 - 0.5 * Math.cos(clock * Math.PI * 2))) : 0;
      for (const material of lit) material.emissiveIntensity = glow;
      return true;
    },
  };
}
