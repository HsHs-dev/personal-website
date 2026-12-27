// npm run weight (after a build): opens the hall as a first visitor does, and adds up what it downloads. It
// fails above the limit, so that the hall never grows heavy without anybody noticing. The limit is a little
// above what the hall weighs: raise it when something new is worth its weight, and lower it after a diet.
import { chromium } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { preview } from 'vite';

const LIMIT = 800; // KB, compressed (gzip; Cloudflare's own compression is often a little better)

const server = await preview({ preview: { port: 4199, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const files = [], reading = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  // Somebody who has touched nothing yet. (Playwright's own looks at the page count as a touch, and the sounds would come.)
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: undefined }));
  page.on('response', (response) => reading.push((async () => {
    const path = new URL(response.url()).pathname, body = await response.body().catch(() => Buffer.alloc(0));
    const text = /javascript|css|html|json|svg/.test(response.headers()['content-type'] ?? '');
    files.push({ path, kind: /\.(js|css|woff2|webp|svg)$/.exec(path)?.[1] ?? 'page', size: (text ? gzipSync(body, { level: 9 }).length : body.length) / 1000 });
  })()));
  await page.goto('http://127.0.0.1:4199/');
  // Until the 3D doors stand and nothing new has been asked for in five seconds.
  await page.waitForFunction(() => document.querySelector('canvas'), undefined, { timeout: 60_000 });
  for (let seen = -1, still = 0; still < 5;) { await page.waitForTimeout(1000); still = reading.length === seen ? still + 1 : 0; seen = reading.length; }
  await Promise.all(reading);
} finally {
  await browser.close();
  await server.close();
}

const sum = (list) => list.reduce((all, file) => all + file.size, 0), total = Math.round(sum(files));
const NAMES = { js: 'code', css: 'styles', woff2: 'fonts', webp: 'pictures', svg: 'drawings', page: 'the page' };
for (const [kind, name] of Object.entries(NAMES)) console.log(name.padEnd(10), String(Math.round(sum(files.filter((file) => file.kind === kind)))).padStart(4), 'KB');
console.log('The heaviest: ' + files.sort((a, b) => b.size - a.size).slice(0, 5).map((file) => `${file.path} (${Math.round(file.size)})`).join(', '));
console.log(`A first visit to the hall: ${total} KB. The limit is ${LIMIT} KB.`);
if (total > LIMIT) { console.log(`::error::The hall now weighs ${total} KB, over the limit of ${LIMIT}. Make something lighter, or raise LIMIT in scripts/hall-weight.mjs if it is worth it.`); process.exitCode = 1; }
