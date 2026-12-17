import * as THREE from 'three';

/**
 * Hassan's wall clock: an old schoolhouse regulator. An octagonal walnut head round a brass bezel and
 * an aged enamel dial with Roman numerals and blackened spade hands, and below it a drop case with a
 * little glass window, behind which the brass pendulum swings once a second.
 *
 * Built at the origin, facing +z, the dial's centre at (0, 0). Used on the hall's side wall and, larger,
 * when the clock is taken down to look at.
 */

export function riyadhTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { h: get('hour') % 12, m: get('minute'), s: get('second') };
}

const R = 0.6; // the dial's radius
/** The clock's extent in its own units, for whoever needs to frame it. */
export const CLOCK_BOUNDS = { top: R * 1.36, bottom: -R * 2.55, halfWidth: R * 1.36 };

let woodCache: THREE.CanvasTexture | null = null;
/** Walnut: dark, warm, with long wavy grain and a few darker streaks. */
function woodTexture() {
  if (woodCache) return woodCache;
  const w = 512, h = 1024, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  // Base: broad bands of lighter and darker walnut across the board.
  const base = g.createLinearGradient(0, 0, w, 0);
  ['#4f2a14', '#5e3419', '#4a2712', '#603619', '#522d15', '#5b3218', '#4d2913'].forEach((color, i, all) => base.addColorStop(i / (all.length - 1), color));
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Fine grain: many thin wavy lines that drift together, like a real plank.
  for (let i = 0; i < 520; i++) {
    const x0 = random() * w, dark = random() < 0.6;
    g.strokeStyle = dark ? `rgba(30,12,4,${0.08 + random() * 0.22})` : `rgba(150,92,48,${0.05 + random() * 0.12})`;
    g.lineWidth = 0.4 + random() * 1.4;
    g.beginPath();
    for (let y = 0; y <= h; y += 6) g.lineTo(x0 + Math.sin(y * 0.006 + x0 * 0.02) * 9 + Math.sin(y * 0.031 + i) * 1.2, y);
    g.stroke();
  }
  // Pores: tiny dark flecks along the grain.
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(25,10,3,${0.15 + random() * 0.25})`;
    g.fillRect(random() * w, random() * h, 0.8, 2 + random() * 4);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.6, 0.9);
  texture.anisotropy = 8;
  woodCache = texture;
  return texture;
}

/** An aged enamel dial: cream, a little foxed, Roman hours, a minute track, and where it keeps time. */
function dialTexture() {
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  drawDial(c);
  // The numerals are in Cormorant Garamond; if it was not loaded yet, paint them again once it is.
  if (typeof document !== 'undefined' && document.fonts && !document.fonts.check('600 92px "Cormorant Garamond"')) {
    void document.fonts.load('600 92px "Cormorant Garamond"').then(() => document.fonts.load('italic 600 34px "Cormorant Garamond"')).then(() => {
      drawDial(c); texture.needsUpdate = true;
    }).catch(() => undefined);
  }
  return texture;
}

function drawDial(c: HTMLCanvasElement) {
  const size = c.width;
  const g = c.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size, size);
  const r = size / 2;
  const face = g.createRadialGradient(r * 0.85, r * 0.7, r * 0.05, r, r, r);
  face.addColorStop(0, '#fdf6e6'); face.addColorStop(0.7, '#f1e3c4'); face.addColorStop(1, '#d9c294');
  g.fillStyle = face; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  // Age: faint speckle and foxing.
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(120,90,40,${random() * 0.08})`;
    g.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  for (let i = 0; i < 7; i++) {
    const x = random() * size, y = random() * size, s = 20 + random() * 60;
    const spot = g.createRadialGradient(x, y, 0, x, y, s);
    spot.addColorStop(0, 'rgba(150,110,50,0.09)'); spot.addColorStop(1, 'rgba(150,110,50,0)');
    g.fillStyle = spot; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.translate(r, r);
  const ink = '#1d150d';
  // The minute track: two fine rings, a tick each minute, a bolder one each five.
  g.strokeStyle = ink;
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.92, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.85, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) {
    g.save(); g.rotate((i / 60) * Math.PI * 2);
    g.fillStyle = ink;
    if (i % 5) g.fillRect(-2, -r * 0.92, 4, r * 0.07);
    else { g.beginPath(); g.arc(0, -r * 0.885, 7, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  // Roman numerals, each turned to the centre, as on old dials (IIII, not IV).
  const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = ink;
  g.font = '600 92px "Cormorant Garamond", "Times New Roman", Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  romans.forEach((numeral, i) => {
    g.save(); g.rotate((i / 12) * Math.PI * 2);
    g.translate(0, -r * 0.7);
    g.scale(0.78, 1);
    g.fillText(numeral, 0, 4);
    g.restore();
  });
  g.font = 'italic 600 34px "Cormorant Garamond", "Times New Roman", Georgia, serif';
  g.fillStyle = '#4a3519';
  g.fillText('Riyadh', 0, r * 0.3);
  g.font = '600 18px "Cormorant Garamond", "Times New Roman", Georgia, serif';
  g.fillText('H · S · M', 0, -r * 0.32);
}

/** A blackened steel hand with a spade near its tip and a counterweight tail. */
function spadeHand(length: number, width: number, tail: number, spade: number) {
  const s = new THREE.Shape();
  const shaft = width * 0.28, at = length * 0.72;
  s.moveTo(-shaft, -tail);
  s.lineTo(-shaft, at - spade * 0.9);
  // The spade: a pointed heart.
  s.bezierCurveTo(-spade * 0.9, at - spade * 0.6, -spade * 1.1, at + spade * 0.5, -shaft * 0.6, at + spade * 0.9);
  s.lineTo(-shaft * 0.45, length * 0.97);
  s.lineTo(0, length);
  s.lineTo(shaft * 0.45, length * 0.97);
  s.lineTo(shaft * 0.6, at + spade * 0.9);
  s.bezierCurveTo(spade * 1.1, at + spade * 0.5, spade * 0.9, at - spade * 0.6, shaft, at - spade * 0.9);
  s.lineTo(shaft, -tail);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 10 });
}

export function buildClock() {
  const group = new THREE.Group();
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(), color: '#ffffff', roughness: 0.42, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.28 });
  const woodDark = new THREE.MeshStandardMaterial({ map: woodTexture(), color: '#6d5040', roughness: 0.7 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 1, roughness: 0.3, envMapIntensity: 1.6 });
  const black = new THREE.MeshStandardMaterial({ color: '#141010', metalness: 0.6, roughness: 0.35 });

  // The head: an octagon of walnut with a round opening for the dial, its edges eased.
  const head = new THREE.Shape();
  const corner = R * 1.36;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * corner, y = Math.sin(a) * corner;
    if (i) head.lineTo(x, y); else head.moveTo(x, y);
  }
  head.closePath();
  const opening = new THREE.Path(); opening.absarc(0, 0, R * 1.04, 0, Math.PI * 2, true);
  head.holes.push(opening);
  const frameGeometry = new THREE.ExtrudeGeometry(head, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 48 });
  frameGeometry.translate(0, 0, -0.1);
  const frame = new THREE.Mesh(frameGeometry, wood);

  // The drop case below: a tapering box with an arched window onto the pendulum.
  const drop = new THREE.Shape();
  const top = -R * 1.05, bottom = -R * 2.35;
  drop.moveTo(-R * 0.86, top); drop.lineTo(R * 0.86, top);
  drop.lineTo(R * 0.62, bottom + R * 0.16); drop.quadraticCurveTo(R * 0.6, bottom, R * 0.42, bottom);
  drop.lineTo(-R * 0.42, bottom); drop.quadraticCurveTo(-R * 0.6, bottom, -R * 0.62, bottom + R * 0.16);
  drop.closePath();
  const windowTop = -R * 1.38, windowBottom = -R * 2.08, windowHalf = R * 0.3;
  const pane = new THREE.Path();
  pane.moveTo(-windowHalf, windowBottom); pane.lineTo(windowHalf, windowBottom); pane.lineTo(windowHalf, windowTop);
  pane.absarc(0, windowTop, windowHalf, 0, Math.PI, false);
  pane.lineTo(-windowHalf, windowBottom);
  drop.holes.push(pane);
  const dropGeometry = new THREE.ExtrudeGeometry(drop, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 24 });
  dropGeometry.translate(0, 0, -0.1);
  const dropCase = new THREE.Mesh(dropGeometry, wood);
  // Inside the case: its back, darker.
  const backShape = new THREE.Shape();
  backShape.moveTo(-R * 0.8, top); backShape.lineTo(R * 0.8, top); backShape.lineTo(R * 0.6, bottom + 0.02); backShape.lineTo(-R * 0.6, bottom + 0.02); backShape.closePath();
  const caseBack = new THREE.Mesh(new THREE.ShapeGeometry(backShape), woodDark);
  caseBack.position.z = -0.12;
  // A gilt bead round the window, and the glass in it.
  const paneShape = new THREE.Shape(pane.getPoints(32));
  const bead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(paneShape.getPoints(40).map((p) => new THREE.Vector3(p.x, p.y, 0.012)), true), 80, 0.012, 8, true), brass);
  const glassMaterial = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, depthWrite: false });
  const windowGlass = new THREE.Mesh(new THREE.ShapeGeometry(paneShape), glassMaterial);
  windowGlass.position.z = -0.01;

  // The pendulum: a brass rod and a big polished bob, hung from behind the dial.
  const pendulum = new THREE.Group();
  pendulum.position.set(0, -R * 0.75, -0.08);
  const rodLength = R * 1.0;
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.018, rodLength, 0.006), brass);
  rod.position.y = -rodLength / 2;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.17, R * 0.17, 0.025, 40), new THREE.MeshStandardMaterial({ color: '#d9ad55', metalness: 1, roughness: 0.18, envMapIntensity: 2 }));
  bob.rotation.x = Math.PI / 2; bob.position.y = -rodLength;
  const bobBoss = new THREE.Mesh(new THREE.SphereGeometry(R * 0.06, 16, 8), brass);
  bobBoss.scale.z = 0.4; bobBoss.position.set(0, -rodLength, 0.014);
  pendulum.add(rod, bob, bobBoss);

  // The bezel: a rolled brass ring, the dial, and convex glass over it.
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(R * 1.0, 0.045, 20, 96), brass);
  bezel.position.z = 0.01;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(R * 0.98, 96), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.5, metalness: 0 }));
  dial.position.z = -0.05;
  const dialBack = new THREE.Mesh(new THREE.CircleGeometry(R * 1.06, 48), woodDark);
  dialBack.position.z = -0.1;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(R * 2.4, 48, 12, 0, Math.PI * 2, 0, Math.asin(0.99 / 2.4)),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, depthWrite: false }),
  );
  dome.rotation.x = Math.PI / 2; dome.position.z = -R * 2.4 * Math.cos(Math.asin(0.99 / 2.4)) + 0.02;

  const hour = new THREE.Mesh(spadeHand(R * 0.52, 0.11, 0.07, 0.055), black);
  const minute = new THREE.Mesh(spadeHand(R * 0.8, 0.085, 0.09, 0.04), black);
  const secondShape = new THREE.Shape();
  secondShape.moveTo(-0.006, -0.16); secondShape.lineTo(0.006, -0.16); secondShape.lineTo(0.003, R * 0.84); secondShape.lineTo(-0.003, R * 0.84); secondShape.closePath();
  const second = new THREE.Mesh(new THREE.ExtrudeGeometry(secondShape, { depth: 0.006, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#8c2a1c', metalness: 0.3, roughness: 0.4 }));
  hour.position.z = -0.045; minute.position.z = -0.033; second.position.z = -0.022;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 8), brass);
  cap.scale.z = 0.6; cap.position.z = -0.012;

  // Two little brass winding holes, low on the dial, and the ring it hangs by.
  const winders = [-1, 1].map((side) => {
    const winder = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 20), brass);
    winder.position.set(side * R * 0.3, -R * 0.36, -0.045);
    return winder;
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 10, 32), brass);
  ring.position.set(0, corner + 0.06, -0.08);

  for (const part of [frame, dropCase, bezel, ring]) { part.castShadow = true; part.receiveShadow = true; }
  for (const part of [dial, caseBack, dialBack]) part.receiveShadow = true;
  group.add(frame, dropCase, caseBack, bead, windowGlass, pendulum, dialBack, bezel, dial, hour, minute, second, cap, dome, ring, ...winders);

  let shown = -1;
  const setHands = (date: Date) => {
    const { h, m, s } = riyadhTime(date);
    hour.rotation.z = -((h + m / 60) / 12) * Math.PI * 2;
    minute.rotation.z = -((m + s / 60) / 60) * Math.PI * 2;
    second.rotation.z = -(s / 60) * Math.PI * 2;
  };
  return {
    group,
    /** Returns true when the hands moved (once a second). */
    tick() {
      const now = Math.floor(Date.now() / 1000);
      if (now === shown) return false;
      shown = now;
      setHands(new Date(now * 1000));
      return true;
    },
    /** The pendulum: one beat a second, at the end of each swing as the second hand moves. */
    swing(still = false) {
      const t = Date.now() / 1000;
      pendulum.rotation.z = still ? 0 : 0.1 * Math.cos(Math.PI * t);
    },
  };
}

export type Clock = ReturnType<typeof buildClock>;
