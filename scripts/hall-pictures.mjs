// The hall's finished pictures: what the home page shows at once, before its 3D scene exists. Taken from
// the real scene (so they match it), by day and by night, for the row of doors and for phones; the back
// wall and the right-hand wall apart, since how far apart they stand depends on the window.
// Run after changing anything you can see in the hall, with the site running locally:
//   npm run dev -- --port 5180      then      node scripts/hall-pictures.mjs
// (HALL_URL and HALL_CHANNEL can point it elsewhere.) Writes public/hall/*.webp and src/site/home/hall-pictures.json.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const url = process.env.HALL_URL ?? 'http://127.0.0.1:5180/';
// What each picture covers, in the hall's own units from the middle of the back wall and the floor line.
const shapes = {
  row: { viewport: { width: 2420, height: 852 }, left: 12, up: 9.2, down: 2.6, beyond: 3.25, unit: 80 },
  phone: { viewport: { width: 390, height: 844 }, left: 4, up: 19.5, down: 2.6, beyond: 1.8, unit: 88 },
};
const browser = await chromium.launch({ channel: process.env.HALL_CHANNEL ?? 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir('public/hall', { recursive: true });
const out = { v: '', shapes: {}, lectern: {}, nuke: {} };
const hash = createHash('sha256');
for (const [name, shape] of Object.entries(shapes)) for (const mood of ['day', 'night']) {
  const context = await browser.newContext({ viewport: shape.viewport, deviceScaleFactor: name === 'phone' ? 2 : 1, colorScheme: mood === 'night' ? 'dark' : 'light' });
  await context.addInitScript((theme) => { try { localStorage.setItem('theme', theme); } catch { /* private */ } }, mood === 'night' ? 'dark' : 'light');
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__hall, null, { timeout: 180_000 });
  await page.waitForTimeout(4000);
  // The guest book's lectern and the red button on their own, for the floor of the phones' hall.
  if (name === 'phone') for (const thing of ['lectern', 'nuke']) {
    const picture = Buffer.from((await page.evaluate((what) => window.__hall.pictureOf(what), thing)).split(',')[1], 'base64');
    const file = await sharp(picture).webp({ quality: 82, alphaQuality: 85, effort: 6 }).toBuffer({ resolveWithObject: true });
    hash.update(file.data);
    out[thing] = { width: file.info.width, height: file.info.height };
    await writeFile(`public/hall/${thing}-${mood}.webp`, file.data);
    console.log(`${thing}-${mood}.webp`, file.info.width + 'x' + file.info.height, Math.round(file.data.length / 1024) + ' KB');
  }
  const shot = await page.evaluate((s) => {
    const { renderer, camera, occlusion, hallParts, scene, drawLit, plan } = window.__hall;
    renderer.setAnimationLoop(null);
    // The clock's hands, the fireflies and what is on the screen are the 3D's own: a picture of them would be wrong in a second.
    for (const hand of hallParts.side.clock.hands) hand.visible = false;
    scene.traverse((o) => { if (o.isPoints || hallParts.television.live.includes(o)) o.visible = false; });
    // The dark of the corner is drawn only as high as that window was: it would end in mid-air here.
    scene.getObjectByName('corner').visible = false;
    hallParts.gobo.update(0);
    const corner = plan.centre / plan.unit; // the back wall's end, units right of its middle
    camera.updateMatrixWorld();
    const at = camera.position.clone().set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
    camera.left = at.x - s.left; camera.right = at.x + corner + s.beyond;
    camera.bottom = at.y - s.down; camera.top = at.y + s.up;
    camera.updateProjectionMatrix();
    const w = Math.round((camera.right - camera.left) * s.unit), h = Math.round((s.up + s.down) * s.unit);
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); occlusion.setSize(w, h);
    renderer.shadowMap.needsUpdate = true;
    drawLit();
    return { data: renderer.domElement.toDataURL('image/png'), corner, dark: document.documentElement.dataset.theme };
  }, shape);
  if ((shot.dark === 'dark') !== (mood === 'night')) throw new Error('The hall is not in the mood asked for');
  const png = Buffer.from(shot.data.split(',')[1], 'base64');
  const cut = Math.round((shape.left + shot.corner) * shape.unit), { width, height } = await sharp(png).metadata();
  for (const [part, left, wide] of [['back', 0, cut], ['side', cut, width - cut]]) {
    const file = await sharp(png).extract({ left, top: 0, width: wide, height }).webp({ quality: 78, alphaQuality: 80, effort: 6, smartSubsample: true }).toBuffer();
    hash.update(file);
    await writeFile(`public/hall/${name}-${part}-${mood}.webp`, file);
    console.log(`${name}-${part}-${mood}.webp`, wide + 'x' + height, Math.round(file.length / 1024) + ' KB');
  }
  out.shapes[name] = { left: shape.left, up: shape.up, tall: shape.up + shape.down, back: cut / shape.unit, side: (width - cut) / shape.unit };
  await context.close();
}
out.v = hash.digest('hex').slice(0, 8);
await writeFile('src/site/home/hall-pictures.json', JSON.stringify(out, null, 2) + '\n');
await browser.close();
