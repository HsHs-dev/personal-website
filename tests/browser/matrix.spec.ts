import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

// The screenshot matrix (only with MATRIX=1, on GitHub): key pages at nine screen sizes, by day and by
// night, in each engine. Every shot is also checked: nothing wider than the screen, no errors.
test.skip(!process.env.MATRIX, 'the matrix runs on GitHub (MATRIX=1)');

const sizes: [string, number, number, number][] = [
  ['se', 375, 667, 2], ['iphone12', 390, 844, 3], ['pixel', 412, 915, 2.6], ['ipad', 768, 1024, 2], ['ipad-land', 1024, 768, 2],
  ['laptop', 1280, 800, 1], ['desktop', 1440, 900, 1], ['fhd', 1920, 1080, 1], ['ultrawide', 2560, 1080, 1],
];
const pages: [string, string][] = [
  ['hall', '/'], ['about', '/about'], ['work', '/work'], ['project', '/work/gitlet'], ['library', '/library'], ['book', '/library/deep-work'],
  ['garden', '/garden'], ['note', '/garden/about-this-garden'], ['guestbook', '/guestbook'], ['sign', '/guestbook/sign'], ['contact', '/contact'], ['colophon', '/colophon'],
];

for (const theme of ['light', 'dark'] as const) {
  for (const [size, width, height, scale] of sizes) {
    test(`matrix ${theme} ${size}`, async ({ browser, browserName }, info) => {
      test.setTimeout(900_000);
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: browserName === 'firefox' ? 1 : Math.min(scale, 2) });
      await context.addInitScript((t) => { try { localStorage.setItem('hds-theme', t); localStorage.setItem('hds-muted', '1'); } catch { /* fine */ } }, theme);
      const dir = `test-results-ci/shots/${browserName}`;
      mkdirSync(dir, { recursive: true });
      const problems: string[] = [];
      for (const [name, path] of pages) {
        const page = await context.newPage();
        page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
        page.on('console', (m) => { if (m.type() === 'error' && !/api\/guestbook|Failed to load resource/.test(m.text())) problems.push(`${name}: ${m.text().slice(0, 200)}`); });
        await page.goto(path);
        if (name === 'hall') await page.waitForFunction(() => !document.querySelector('.chalk-loader'), null, { timeout: 120_000 }).catch(() => problems.push('hall: never finished loading'));
        await page.waitForTimeout(name === 'hall' ? 2500 : 900);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (wide > 1) problems.push(`${name}: ${wide}px wider than the screen`);
        await page.screenshot({ path: `${dir}/${theme}-${size}-${name}.png` });
        await page.close();
      }
      await context.close();
      info.annotations.push({ type: 'problems', description: problems.join(' | ') });
      expect(problems, problems.join('\n')).toEqual([]);
    });
  }
}
