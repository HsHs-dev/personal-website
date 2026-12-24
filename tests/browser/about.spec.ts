import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readDraft, shapeAt } from '../../src/content/aboutModel';

// The About room walks one checkpoint per flick, swipe or arrow key, from the first year to the X.
// (The words are the room's own, from its file: it may be changed any day, and these still hold.)
const { draft } = readDraft(readFileSync('content/about.md', 'utf8'));
const names = draft.stops.map(({ year, place }) => (year ? `${year}, ${place}` : place)), last = names.length - 1;

test('arrow keys walk the About path one checkpoint at a time, to the X', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/about');
  await expect(page.locator('.journey[data-ready]')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1, name: draft.greeting })).toBeVisible();
  const stops = page.locator('.journey-stop');
  await expect(stops.first()).toBeHidden();
  const resting = page.locator('.journey:not([data-moving])');
  for (const [i, name] of names.entries()) {
    // A press while a step is still playing hurries it along instead, so wait for each to finish.
    await expect(resting).toBeAttached({ timeout: 10_000 });
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(name);
    // Each step finishes on its own; the story is written in and in view.
    await expect(stops.nth(i)).toHaveCSS('opacity', '1', { timeout: 10_000 });
    await expect(stops.nth(i)).toBeInViewport({ ratio: 0.6 });
  }
  await expect(stops.nth(last)).toBeInViewport();
  // Back up one step, and jump straight to a year from the tabs.
  await expect(resting).toBeAttached({ timeout: 10_000 });
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(names[last - 1]);
  await page.getByRole('button', { name: names[1], exact: true }).click();
  await expect(stops.nth(1)).toBeInViewport({ ratio: 0.6, timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('a swipe on a phone takes one step', async ({ browser }) => {
  // WebKit's Linux build has no Touch constructor (iPhones dispatch real ones); the swipe code is the same.
  test.skip(browser.browserType().name() === 'webkit', 'WebKit on Linux cannot construct Touch events');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/about');
  await expect(page.locator('.journey[data-ready]')).toBeAttached();
  await page.evaluate(() => {
    const at = (y: number) => [new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y })];
    document.body.dispatchEvent(new TouchEvent('touchstart', { touches: at(600), changedTouches: at(600), bubbles: true }));
    document.body.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: at(380), bubbles: true }));
  });
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(names[0]);
  await expect(page.locator('.journey-stop').first()).toBeInViewport({ ratio: 0.6, timeout: 10_000 });
  await context.close();
});

test('with reduced motion, the About path is a finished page to scroll', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/about');
  await expect(page.locator('.journey[data-still][data-ready]')).toBeAttached();
  await expect(page.locator('.journey-stop')).toHaveCount(names.length);
  for (const stop of await page.locator('.journey-stop').all()) await expect(stop).toBeVisible();
  await page.getByRole('button', { name: names[last], exact: true }).click();
  await expect(page.locator('.journey-stop').last()).toBeInViewport({ timeout: 5_000 });
  await context.close();
});

test('zooming the About page is left to the browser: Ctrl and the wheel, two fingers, and moving around once zoomed in', async ({ browser }) => {
  test.skip(browser.browserType().name() !== 'chromium', 'only Chromium lets a test zoom a page as fingers do');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/about');
  await expect(page.locator('.journey[data-ready]')).toBeAttached();
  const here = page.locator('.journey-tabs [aria-current="step"]');
  const start = await here.count() ? await here.getAttribute('aria-label') : null;
  const swipe = (fingers: number) => page.evaluate((n) => {
    const at = (y: number) => Array.from({ length: n }, (_, i) => new Touch({ identifier: i, target: document.body, clientX: 120 + i * 100, clientY: y }));
    const send = (type: string, touches: Touch[], y: number) => { const e = new TouchEvent(type, { touches, changedTouches: at(y), bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; };
    send('touchstart', at(600).slice(0, 1), 600);
    if (n > 1) send('touchstart', at(600), 600);
    const taken = send('touchmove', at(480), 480);
    send('touchend', [], 380);
    return taken;
  }, fingers);
  expect(await page.evaluate(() => { const e = new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; })).toBe(false);
  expect(await swipe(2)).toBe(false);
  await (await context.newCDPSession(page)).send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
  await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.5);
  expect(await swipe(1)).toBe(false);
  await page.waitForTimeout(1200);
  expect(await here.count() ? await here.getAttribute('aria-label') : null).toBe(start);
  await context.close();
});

test('a long life fits too: twenty stops, each with its place on the path and its tab within reach', async ({ browser }) => {
  const stops = Array.from({ length: 20 }, (_, i) => ({ ...(i < 19 && { year: String(2003 + i) }), place: i < 19 ? 'Stop ' + i : 'And on', shape: shapeAt(i, 20), keepsakes: [], story: [{ kind: 'paragraph', lines: [[{ kind: 'text', text: 'What happened then. '.repeat(1 + (i % 4) * 3) }]] }] }));
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.route(/\/content\/about\.md/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'export default ' + JSON.stringify({ greeting: 'Hi.', intro: '', stops }) }));
    await page.goto('/about');
    await expect(page.locator('.journey[data-ready]')).toBeAttached();
    const tabs = page.locator('.journey-tabs button');
    await expect(tabs).toHaveCount(20);
    // Fingertips find each of them, and none lies over another.
    const boxes = await tabs.evaluateAll((all) => all.map((tab) => { const { left, top, width, height } = tab.getBoundingClientRect(); return { left, top, width, height }; }));
    for (const box of boxes) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
    for (const [i, box] of boxes.entries()) if (i) expect(viewport.width > 760 ? box.top - boxes[i - 1].top - boxes[i - 1].height : box.left - boxes[i - 1].left - boxes[i - 1].width).toBeGreaterThanOrEqual(0);
    for (const i of [11, 19]) {
      await expect(page.locator('.journey:not([data-moving])')).toBeAttached({ timeout: 10_000 });
      await page.evaluate((n) => document.querySelectorAll<HTMLElement>('.journey-tabs button')[n].click(), i);
      await expect(page.locator('.journey-stop').nth(i)).toBeInViewport({ ratio: 0.9, timeout: 10_000 });
      await expect(tabs.nth(i)).toBeInViewport({ ratio: 0.8 });
    }
    await context.close();
  }
});
