// The home page's link preview: a photograph of the real hall (the 3D scene, afternoon light) at the
// preview's own size, 1200 x 630, with the page's controls cleared away and my name, line and address
// laid on the floor. The build cannot draw WebGL, so this is made here and kept in the repository:
//
//   npm run dev                       (the site at http://localhost:5173, or set HALL_URL)
//   node scripts/hall-card.mjs        (writes public/brand/hall-card.jpg, and its fingerprint)
//
// Run it again whenever the hall changes. src/content/share.ts picks the picture up (its address
// carries a fingerprint of the file, so apps fetch the new one).
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const url = process.env.HALL_URL ?? 'http://localhost:5173/';
const out = fileURLToPath(new URL('../public/brand/hall-card.jpg', import.meta.url));
const stamp = fileURLToPath(new URL('../src/content/hall-card.json', import.meta.url));
const line = 'The things I make, the books I read, and the ideas I’m still thinking through.';

// Your own Chrome (or HALL_CHANNEL=msedge, say).
const browser = await chromium.launch({ channel: process.env.HALL_CHANNEL ?? 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => { try { localStorage.setItem('hds-theme', 'light'); localStorage.setItem('hds-muted', '1'); } catch { /* fine */ } });
  await page.goto(url);
  // The hall is up once the chalk door has gone and the scene has drawn its doors.
  await page.waitForFunction(() => !document.querySelector('.chalk-loader') && document.querySelector('.hall-guestbook'), null, { timeout: 120_000 });
  await page.waitForTimeout(3000);
  await page.evaluate(({ line }) => {
    const style = document.createElement('style');
    style.textContent = `
      .hall-sign, .home-plaque-floor, .home-plaque, .home-contact, .home-rug-egg, .sound-toggle, .house-corner, .hall-guestbook-label { visibility: hidden !important; }
      .card-sign { position: fixed; left: 0; right: 0; bottom: 34px; z-index: 50; display: flex; justify-content: center; align-items: center; gap: 20px; pointer-events: none; }
      .card-sign img { width: 86px; height: 86px; filter: drop-shadow(0 6px 8px rgb(60 20 5 / 0.35)); }
      .card-sign h2 { margin: 0; font: 700 44px/1 'Bricolage Grotesque Variable', system-ui, sans-serif; letter-spacing: -0.01em; color: #fff3df; text-shadow: 0 2px 0 rgb(90 35 10 / 0.35), 0 6px 18px rgb(60 20 5 / 0.35); }
      .card-sign h2 span { color: #ffd88a; }
      .card-sign p { margin: 8px 0 0; font: 500 19px/1.3 'Bricolage Grotesque Variable', system-ui, sans-serif; color: rgb(255 240 220 / 0.92); text-shadow: 0 1px 6px rgb(60 20 5 / 0.45); }
      .card-sign small { display: block; margin-top: 6px; font: 600 16px/1 'Bricolage Grotesque Variable', system-ui, sans-serif; letter-spacing: 0.04em; color: #ffd88a; }
    `;
    document.head.append(style);
    const sign = document.createElement('div');
    sign.className = 'card-sign';
    sign.innerHTML = `<img src="/brand/hall-face-256.webp" alt=""><div><h2>Hassan’s <span>Digital Space</span></h2><p></p><small>hshsdev.pages.dev</small></div>`;
    sign.querySelector('p').textContent = line;
    document.body.append(sign);
  }, { line });
  await page.waitForTimeout(800);
  await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
  const v = createHash('sha256').update(await readFile(out)).digest('hex').slice(0, 10);
  await writeFile(stamp, JSON.stringify({ v }) + '\n');
  console.log('Wrote', out, v);
} finally {
  await browser.close();
}
