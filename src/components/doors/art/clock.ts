import * as THREE from 'three';

/**
 * Hassan's wall clock: an old schoolhouse regulator. An octagonal walnut head round a brass bezel and
 * an aged enamel dial with Roman numerals and blackened spade hands, and below it a drop case with a
 * little glass window, behind which the brass pendulum swings once a second.
 *
 * Built at the origin, facing +z, the dial's centre at (0, 0). Used on the hall's side wall and, larger,
 * when the clock is taken down to look at.
 */

const riyadh = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
export function riyadhTime(date = new Date()) {
  const parts = riyadh.formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { h: get('hour') % 12, m: get('minute'), s: get('second') };
}

const R = 0.6; // the dial's radius
/** The clock's extent in its own units (the hanging ring included), for whoever needs to frame it. */
export const CLOCK_BOUNDS = { top: R * 1.66, bottom: -R * 2.55, halfWidth: R * 1.36 };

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
  // Fine grain: many thin wavy lines that drift together, like a real plank. The waves are long, so a
  // point every 32 px is plenty; lines of one tone are batched into a few strokes (far fewer draw calls).
  const tones = [
    ...[0.1, 0.17, 0.24, 0.3].map((a) => ({ style: `rgba(30,12,4,${a})`, width: 0.6 })),
    ...[0.06, 0.11, 0.16].map((a) => ({ style: `rgba(150,92,48,${a})`, width: 1.1 })),
  ];
  for (let pass = 0; pass < 2; pass++) for (const tone of tones) {
    g.strokeStyle = tone.style;
    g.lineWidth = tone.width * (pass ? 1.8 : 1);
    g.beginPath();
    for (let i = 0; i < 37; i++) {
      const x0 = random() * w, phase = random() * 6;
      g.moveTo(x0 + Math.sin(x0 * 0.02) * 9, 0);
      for (let y = 32; y <= h; y += 32) g.lineTo(x0 + Math.sin(y * 0.006 + x0 * 0.02) * 9 + Math.sin(y * 0.031 + phase) * 1.2, y);
    }
    g.stroke();
  }
  // Pores: tiny dark flecks along the grain, in four tones (one fill each).
  for (const alpha of [0.16, 0.22, 0.28, 0.36]) {
    g.fillStyle = `rgba(25,10,3,${alpha})`;
    g.beginPath();
    for (let i = 0; i < 650; i++) g.rect(random() * w, random() * h, 0.8, 2 + random() * 4);
    g.fill();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.6, 0.9);
  texture.anisotropy = 8;
  texture.userData.shared = true; // used by the hall's clock and by the closer look: never disposed by either
  woodCache = texture;
  return texture;
}

/**
 * A soft contact shadow: the shape, filled dark and blurred, as a texture for a plane laid flat on the
 * wall just behind whatever hangs there. The blur is done by drawing it small and scaling it up twice
 * (smooth in every browser, no canvas filters needed).
 */
export function contactShadowTexture(draw: (g: CanvasRenderingContext2D, size: number) => void, softness = 0.12) {
  const size = 256, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const small = document.createElement('canvas');
  const s = Math.max(8, Math.round(size * softness));
  small.width = small.height = s;
  const sg = small.getContext('2d')!;
  // The silhouette, inset so the blur has room to spread inside the canvas.
  const shape = document.createElement('canvas');
  shape.width = shape.height = size;
  const shapeG = shape.getContext('2d')!;
  shapeG.fillStyle = '#000';
  shapeG.translate(size * 0.15, size * 0.15); shapeG.scale(0.7, 0.7);
  draw(shapeG, size);
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(shape, 0, 0, s, s);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, size, size);
  // A second, tighter pass: dark right at the edge where the thing touches the wall.
  g.globalAlpha = 0.55;
  const mid = document.createElement('canvas');
  mid.width = mid.height = s * 3;
  const mg = mid.getContext('2d')!;
  mg.imageSmoothingQuality = 'high';
  mg.drawImage(shape, 0, 0, s * 3, s * 3);
  g.drawImage(mid, 0, 0, size, size);
  const texture = new THREE.CanvasTexture(c);
  return texture;
}

// (Aref Ruqaa, cut down to what stands on the dial: scripts/fonts.py. Another word needs its letters added there.)
const ARABIC = '"Hall Clock", "Noto Naskh Arabic", "Geeza Pro", "Times New Roman", serif';

/** An aged enamel dial: cream, a little foxed, Arabic hours, a minute track, and where it keeps time. */
let dialCache: THREE.CanvasTexture | null = null;
function dialTexture() {
  if (dialCache) return dialCache;
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  drawDial(c);
  // The numerals are in Aref Ruqaa; if it was not loaded yet, paint them again once it is.
  if (typeof document !== 'undefined' && document.fonts && !(document.fonts.check(`700 112px ${ARABIC}`, '١٢') && document.fonts.check(`400 44px ${ARABIC}`, 'الرياض'))) {
    void Promise.all([document.fonts.load(`700 112px ${ARABIC}`, '١٢'), document.fonts.load(`400 44px ${ARABIC}`, 'الرياض'), document.fonts.load('600 18px "Cormorant Garamond"')]).then(() => {
      drawDial(c); texture.needsUpdate = true;
    }).catch(() => undefined);
  }
  texture.userData.shared = true;
  dialCache = texture;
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
  for (const alpha of [0.02, 0.045, 0.07]) {
    g.fillStyle = `rgba(120,90,40,${alpha})`;
    g.beginPath();
    for (let i = 0; i < 530; i++) g.rect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
    g.fill();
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
  // Arabic numerals (١ to ١٢) in Aref Ruqaa, upright, as on the old clocks in Saudi homes and mosques.
  const numerals = ['١٢', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١'];
  g.fillStyle = ink;
  g.font = `700 112px ${ARABIC}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  numerals.forEach((numeral, i) => {
    const a = (i / 12) * Math.PI * 2;
    g.fillText(numeral, Math.sin(a) * r * 0.68, -Math.cos(a) * r * 0.68 + 6);
  });
  g.font = `400 44px ${ARABIC}`;
  g.fillStyle = '#4a3519';
  g.fillText('الرياض', 0, r * 0.3);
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

/**
 * `wall`: as it hangs in the hall, a hundred-odd pixels tall, so it is built lighter (plain standard
 * materials, fewer segments) for the hall's frame budget. `close`: the closer look, where the lacquer
 * and the glass catch the light.
 */
export function buildClock(detail: 'wall' | 'close' = 'wall') {
  const close = detail === 'close';
  const seg = (n: number) => (close ? n : Math.max(8, Math.round(n / 2)));
  const group = new THREE.Group();
  const wood = close
    ? new THREE.MeshPhysicalMaterial({ map: woodTexture(), color: '#ffffff', roughness: 0.42, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.28 })
    : new THREE.MeshStandardMaterial({ map: woodTexture(), color: '#ffffff', roughness: 0.36, metalness: 0 });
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
  const frameGeometry = new THREE.ExtrudeGeometry(head, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: close ? 3 : 2, curveSegments: seg(48) });
  frameGeometry.translate(0, 0, -0.08);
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
  const dropGeometry = new THREE.ExtrudeGeometry(drop, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: close ? 3 : 2, curveSegments: seg(24) });
  dropGeometry.translate(0, 0, -0.08);
  const dropCase = new THREE.Mesh(dropGeometry, wood);
  // Inside the case: its back, darker.
  const backShape = new THREE.Shape();
  backShape.moveTo(-R * 0.8, top); backShape.lineTo(R * 0.8, top); backShape.lineTo(R * 0.6, bottom + 0.02); backShape.lineTo(-R * 0.6, bottom + 0.02); backShape.closePath();
  const caseBack = new THREE.Mesh(new THREE.ShapeGeometry(backShape), woodDark);
  caseBack.position.z = -0.12;
  // A gilt bead round the window, and the glass in it.
  const paneShape = new THREE.Shape(pane.getPoints(32));
  // The bead's path, point by point: up the right side, over the arch, down the left, along the bottom.
  const beadPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) beadPoints.push(new THREE.Vector3(windowHalf, windowBottom + (windowTop - windowBottom) * (i / 6), 0.008));
  for (let i = 1; i < 24; i++) { const a = (i / 24) * Math.PI; beadPoints.push(new THREE.Vector3(Math.cos(a) * windowHalf, windowTop + Math.sin(a) * windowHalf, 0.008)); }
  for (let i = 0; i <= 6; i++) beadPoints.push(new THREE.Vector3(-windowHalf, windowTop - (windowTop - windowBottom) * (i / 6), 0.008));
  for (let i = 1; i < 6; i++) beadPoints.push(new THREE.Vector3(-windowHalf + 2 * windowHalf * (i / 6), windowBottom, 0.008));
  const bead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beadPoints, true, 'catmullrom', 0.1), seg(120), 0.012, close ? 8 : 5, true), brass);
  const glassMaterial = close
    ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, envMapIntensity: 2.2, depthWrite: false });
  const windowGlass = new THREE.Mesh(new THREE.ShapeGeometry(paneShape), glassMaterial);
  windowGlass.position.z = -0.02;

  // The pendulum: a brass rod and a big polished bob, hung from behind the dial.
  const pendulum = new THREE.Group();
  // (On the wall it is seen from the side: close behind the glass, and a touch over, or it would hang behind
  // the window's edge. Its rod is thicker there too: a truer one is thinner than a pixel.)
  pendulum.position.set(close ? 0 : -0.045, -R * 0.75, -0.046);
  const rodLength = R * 1.0;
  const rod = new THREE.Mesh(new THREE.BoxGeometry(close ? 0.02 : 0.03, rodLength, 0.008), brass);
  rod.position.y = -rodLength / 2;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.17, R * 0.17, 0.025, 40), new THREE.MeshStandardMaterial({ color: '#d9ad55', metalness: 1, roughness: 0.18, envMapIntensity: 2 }));
  bob.rotation.x = Math.PI / 2; bob.position.y = -rodLength;
  const bobBoss = new THREE.Mesh(new THREE.SphereGeometry(R * 0.06, 16, 8), brass);
  bobBoss.scale.z = 0.4; bobBoss.position.set(0, -rodLength, 0.014);
  pendulum.add(rod, bob, bobBoss);

  // The bezel: a rolled brass ring, the dial, and convex glass over it.
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(R * 1.0, 0.045, seg(20), seg(96)), brass);
  bezel.position.z = 0.02;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(R * 0.98, seg(96)), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.5, metalness: 0 }));
  dial.position.z = -0.02;
  const dialBack = new THREE.Mesh(new THREE.CircleGeometry(R * 1.06, 48), woodDark);
  dialBack.position.z = -0.1;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(R * 2.4, seg(48), close ? 12 : 4, 0, Math.PI * 2, 0, Math.asin(0.99 / 2.4)),
    close
      ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, envMapIntensity: 2.6, depthWrite: false }),
  );
  dome.rotation.x = Math.PI / 2; dome.position.z = -R * 2.4 * Math.cos(Math.asin(0.99 / 2.4)) + 0.05;

  const hour = new THREE.Mesh(spadeHand(R * 0.52, 0.11, 0.07, 0.055), black);
  const minute = new THREE.Mesh(spadeHand(R * 0.8, 0.085, 0.09, 0.04), black);
  const secondShape = new THREE.Shape();
  secondShape.moveTo(-0.006, -0.16); secondShape.lineTo(0.006, -0.16); secondShape.lineTo(0.003, R * 0.84); secondShape.lineTo(-0.003, R * 0.84); secondShape.closePath();
  const second = new THREE.Mesh(new THREE.ExtrudeGeometry(secondShape, { depth: 0.006, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#8c2a1c', metalness: 0.3, roughness: 0.4 }));
  hour.position.z = -0.016; minute.position.z = -0.005; second.position.z = 0.006;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 8), brass);
  cap.scale.z = 0.6; cap.position.z = 0.016;

  // Two little brass winding holes, low on the dial, and the ring it hangs by.
  const winders = [-1, 1].map((side) => {
    const winder = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 20), brass);
    winder.position.set(side * R * 0.3, -R * 0.36, -0.018);
    return winder;
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 10, 32), brass);
  ring.position.set(0, corner + 0.06, -0.08);

  // Where it touches the wall: a soft dark shadow of the whole outline, a little below (light comes
  // from above), so the clock sits on the plaster instead of floating in front of it.
  const reach = R * 1.5, low = -R * 2.6, high = R * 1.45; // the shadow plane's extent in clock units
  const shadowTexture = contactShadowTexture((g, size) => {
    const toX = (x: number) => ((x + reach) / (reach * 2)) * size;
    const toY = (y: number) => ((high - y) / (high - low)) * size;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
      const x = toX(Math.cos(a) * corner), y = toY(Math.sin(a) * corner);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(toX(-R * 0.86), toY(top)); g.lineTo(toX(R * 0.86), toY(top)); g.lineTo(toX(R * 0.6), toY(bottom)); g.lineTo(toX(-R * 0.6), toY(bottom));
    g.closePath(); g.fill();
  }, 0.09);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(reach * 2 / 0.7, (high - low) / 0.7),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.7, depthWrite: false, color: '#1a0a02' }),
  );
  contact.position.set(0.05, (high + low) / 2 - 0.07, -0.13);
  contact.renderOrder = -1;
  group.add(contact);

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
    group, contact,
    /** What everything that moves is inside of: the head with its hands, and the window with the pendulum. */
    moving: [frame, bead] as THREE.Object3D[],
    hands: [hour, minute, second],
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
