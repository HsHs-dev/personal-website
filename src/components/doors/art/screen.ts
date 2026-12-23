import * as THREE from 'three';
import { crtFragment } from '../../../site/tv/crt';
import type { HallTelevision } from '../types';

/**
 * A square picture tube let into the wall over the guest book: nothing but bulging glass and the dark rim
 * that holds it. What is on comes from the page (HallTelevision); here it is put behind the glass
 * (crt.ts), and what it shows also lights the wall around it.
 *
 * It is 1.36 square with its rim; its origin is its middle, on the wall.
 */
export function createWallScreen(source: HallTelevision) {
  const group = new THREE.Group();
  group.name = 'wall-screen';
  const square = (path: THREE.Path, half: number, r: number) => {
    path.moveTo(-half + r, -half); path.lineTo(half - r, -half); path.quadraticCurveTo(half, -half, half, -half + r); path.lineTo(half, half - r); path.quadraticCurveTo(half, half, half - r, half);
    path.lineTo(-half + r, half); path.quadraticCurveTo(-half, half, -half, half - r); path.lineTo(-half, -half + r); path.quadraticCurveTo(-half, -half, -half + r, -half);
    return path;
  };
  const front = square(new THREE.Shape(), 0.66, 0.13) as THREE.Shape;
  front.holes.push(square(new THREE.Path(), 0.61, 0.14));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(front, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 4, curveSegments: 12 }), new THREE.MeshStandardMaterial({ color: '#241d1b', roughness: 0.42 }));
  rim.castShadow = rim.receiveShadow = true;
  // The glass bulges towards you, but no further than its rim at the edges.
  const glass = new THREE.PlaneGeometry(1.23, 1.23, 20, 20), at = glass.attributes.position;
  for (let i = 0; i < at.count; i++) { const x = at.getX(i) / 0.615, y = at.getY(i) / 0.615; at.setZ(i, 0.05 * (1 - x * x) * (1 - y * y)); }
  glass.computeVertexNormals();
  // Off, it is dark glass (this is what the kept picture of the hall has).
  const dark = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({ color: '#151a19', roughness: 0.22, metalness: 0.1 }));
  dark.position.z = 0.012;
  const picture = new THREE.CanvasTexture(source.canvas);
  picture.generateMipmaps = false;
  picture.minFilter = picture.magFilter = THREE.LinearFilter;
  const uniforms = { picture: { value: picture }, time: { value: 0 }, snow: { value: 1 }, dots: { value: new THREE.Vector2(120, 120) } };
  const screen = new THREE.Mesh(glass, new THREE.ShaderMaterial({
    uniforms, fragmentShader: crtFragment,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  }));
  screen.position.z = 0.016;

  // Where the rim meets the plaster: a tight dark line all round, and a softer, wider one below it and to
  // the right, away from the window.
  const shade = document.createElement('canvas');
  shade.width = shade.height = 256;
  const d = shade.getContext('2d')!, side = 256 * (1.36 / 1.9), from = (256 - side) / 2;
  for (const [blur, x, y, alpha] of [[5, 0, 1, 0.55], [16, 5, 9, 0.5]]) {
    d.save();
    // (The shape itself is drawn off the picture: only its shadow lands.)
    d.shadowColor = `rgba(255,255,255,${alpha})`; d.shadowBlur = blur; d.shadowOffsetX = 600 + x; d.shadowOffsetY = y;
    d.beginPath(); d.roundRect(from - 600, from, side, side, 20); d.fill();
    d.restore();
  }
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), color: '#2a0d02', transparent: true, depthWrite: false }));
  contact.position.z = 0.003;

  // The light it throws on the wall around it, drawn live with the picture.
  const soft = document.createElement('canvas');
  soft.width = soft.height = 64;
  const s = soft.getContext('2d')!, fade = s.createRadialGradient(32, 32, 4, 32, 32, 32);
  for (let i = 0; i <= 8; i++) { const v = i / 8; fade.addColorStop(v, `rgba(255,255,255,${((1 - v * v * (3 - 2 * v)) ** 1.4).toFixed(3)})`); }
  s.fillStyle = fade; s.fillRect(0, 0, 64, 64);
  const light = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9), light);
  shine.position.z = 0.004;
  group.add(contact, rim, dark, screen, shine);

  let night = 0;
  return {
    group, screen,
    /** What is drawn live over the kept hall. */
    live: [shine, screen] as THREE.Object3D[],
    /** (What is drawn live is drawn by itself, whether or not the rest of it is there.) */
    setShown(shown: boolean) { group.visible = screen.visible = shine.visible = shown; },
    setNight(value: number) { night = value; },
    /** How large the glass is, in real pixels. */
    setDots(side: number) { uniforms.dots.value.set(side, side); },
    /** Puts what is on now behind the glass. */
    show(now: number, still: boolean) {
      picture.needsUpdate = true;
      uniforms.time.value = still ? 0.4 : (now / 1000) % 100;
      uniforms.snow.value = source.snow;
      const strength = 0.1 + 0.34 * night;
      const [r, g, b] = source.glow.map((v) => (v * (1 - source.snow) + source.snow * 0.45) * strength);
      light.color.setRGB(r, g, b);
    },
  };
}
