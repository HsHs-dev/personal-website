// The flat layers of the hall when it is taken apart (/apart): what the page itself draws around the 3D, by day and by night.
// Taken from the real home page, 1440 x 810, with everything but that one layer out of sight.
// Run after changing anything on the hall's page that isn't 3D, with the site running locally:
//   npm run dev -- --port 5180      then      node scripts/apart-pictures.mjs
// Writes public/hall/apart-*.webp and src/site/apart/pictures.json (a fingerprint, so browsers fetch new ones).
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const url = process.env.HALL_URL ?? 'http://127.0.0.1:5180/', hash = createHash('sha256');
const bare = 'html, body { background: transparent !important; } canvas, .hall-picture, .hall-picture *, .house-corner, .house-corner * { visibility: hidden !important; } ';
/** Each layer, and what to put out of sight for it. */
const LAYERS = {
  floor: '#root * { visibility: hidden !important; } #root .home-floor { visibility: visible !important; }',
  sun: '#root * { visibility: hidden !important; } #root .home-floor-light, #root .home-floor-light * { visibility: visible !important; }',
  words: '.home-floor, .home-floor-light, .home-floor-light *, .hall-dress, .hall-dress * { visibility: hidden !important; }',
};
const browser = await chromium.launch({ channel: process.env.HALL_CHANNEL ?? 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const mood of ['day', 'night']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1.6, colorScheme: mood === 'night' ? 'dark' : 'light' });
  await context.addInitScript((theme) => { try { localStorage.setItem('theme', theme); } catch { /* private */ } }, mood === 'night' ? 'dark' : 'light');
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForSelector('.home-room[data-live]', { timeout: 180_000 });
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: bare });
  await page.evaluate(() => { for (let e = document.querySelector('.home-room'); e; e = e.parentElement) e.style.setProperty('background', 'none', 'important'); });
  for (const [layer, css] of Object.entries(LAYERS)) {
    const style = await page.addStyleTag({ content: css });
    await page.waitForTimeout(300);
    const file = await sharp(await page.screenshot({ omitBackground: true })).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
    await style.evaluate((element) => element.remove());
    hash.update(file);
    await writeFile(`public/hall/apart-${layer}-${mood}.webp`, file);
    console.log(`apart-${layer}-${mood}.webp`, Math.round(file.length / 1024) + ' KB');
  }
  await context.close();
}
await writeFile('src/site/apart/pictures.json', JSON.stringify({ v: hash.digest('hex').slice(0, 8) }) + '\n');
await browser.close();
