// The link preview of /apart: a photograph of the hall coming apart, at the preview's own size, 1200 x 630, with its title and
// my address beside it. The build cannot draw WebGL, so this is made here and kept in the repository:
//
//   npm run dev -- --port 5180      then      node scripts/apart-card.mjs
//
// (HALL_URL and HALL_CHANNEL can point it elsewhere.) Run it again whenever the hall changes. Writes public/brand/apart-card.jpg,
// and its fingerprint for src/content/share.ts.
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const url = (process.env.HALL_URL ?? 'http://127.0.0.1:5180/') + 'apart', out = 'public/brand/apart-card.jpg';
const browser = await chromium.launch({ channel: process.env.HALL_CHANNEL ?? 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await page.goto(url);
await page.waitForSelector('.apart[data-state="ready"]', { timeout: 180_000 });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `
  /* What stands round the hall is put just over the edge, not away: the hall fills what they leave. */
  .apart-names, nav { visibility: hidden !important; } .apart-names * { visibility: hidden !important; }
  .apart-head { top: auto !important; bottom: calc(100% - 4px); } .apart-bench { top: 100%; bottom: auto !important; }
  .apart-stage canvas { transform: translateX(124px); }
  .card-sign { position: fixed; bottom: 40px; left: 48px; z-index: 5; }
  .card-sign h2 { margin: 0; font: 400 68px/1.02 'Sriracha', cursive; color: #f3e6c8; text-shadow: 0 3px 16px rgb(10 16 14 / .8); }
  .card-sign p { margin: 12px 0 0; font: 650 22px/1 'Bricolage Grotesque Variable', sans-serif; color: #ffd88a; }` });
await page.evaluate(() => {
  const sign = document.createElement('div');
  sign.className = 'card-sign';
  sign.innerHTML = '<h2>The house,<br>taken apart</h2><p>hshsdev.pages.dev/apart</p>';
  document.body.append(sign);
  // (The page measures what is free again, then the hall is put apart at once.)
  window.dispatchEvent(new Event('resize'));
  window.__apart.jump(1);
});
await page.waitForTimeout(4000);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
const v = createHash('sha256').update(await readFile(out)).digest('hex').slice(0, 10);
await writeFile('src/content/apart-card.json', JSON.stringify({ v }) + '\n');
console.log('Wrote', out, v);
await browser.close();
