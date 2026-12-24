import { expect, test, type Page } from '@playwright/test';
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

const where = (page: Page) => page.locator('.journey-map').evaluate((map) => { const { left, top } = map.getBoundingClientRect(); return { x: Math.round(left), y: Math.round(top) }; });

test('the sheet is taken in the hand and pulled anywhere, stops at its edges, and goes back to the walk', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about');
  await expect(page.locator('.journey[data-ready]')).toBeAttached();
  const start = await where(page), stops = page.locator('.journey-stop');
  const pull = async (dx: number, dy: number) => { await page.mouse.move(700, 560); await page.mouse.down(); await page.mouse.move(700 + dx / 2, 560 + dy / 2, { steps: 4 }); await page.mouse.move(700 + dx, 560 + dy, { steps: 4 }); await page.waitForTimeout(150); };
  await pull(-300, -200);
  // It is under the hand, to the pixel.
  expect(await where(page)).toEqual({ x: start.x - 300, y: start.y - 200 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Back to the walk' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the walk' }).click();
  await expect.poll(() => where(page)).toEqual(start);
  await expect(page.getByRole('button', { name: 'Back to the walk' })).toHaveCount(0);
  // Past the edge it only stretches, and comes back.
  await pull(400, 0);
  const past = (await where(page)).x;
  expect(past).toBeGreaterThan(start.x);
  expect(past).toBeLessThan(start.x + 130);
  await page.mouse.up();
  await expect.poll(async () => (await where(page)).x).toBe(start.x);
  // The walk goes on from wherever one was looking.
  await pull(-500, -300);
  await page.mouse.up();
  await page.keyboard.press('ArrowDown');
  await expect(stops.first()).toBeInViewport({ ratio: 0.9, timeout: 10_000 });
  await expect(page.locator('.journey:not([data-moving])')).toBeAttached({ timeout: 10_000 });
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(names[0]);
  // A story is still text, to be selected.
  const words = (await stops.first().locator('.md p').first().boundingBox())!;
  await page.mouse.move(words.x + 10, words.y + 14); await page.mouse.down(); await page.mouse.move(words.x + 160, words.y + 14, { steps: 4 }); await page.mouse.up();
  expect(await page.evaluate(() => getSelection()!.toString().trim().length)).toBeGreaterThan(0);
  // Where the path goes stands there in pencil: a tap on a year walks to it.
  await pull(-600, -60);
  await page.mouse.up();
  await page.waitForTimeout(1200);
  const year = (await page.locator('.journey-pencil-year').first().boundingBox())!;
  await page.mouse.click(year.x + 20, year.y + year.height / 2);
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(names[1]);
  await expect(stops.nth(1)).toBeInViewport({ ratio: 0.9, timeout: 10_000 });
});

test('on a phone a slow finger moves the sheet and a flick walks on; no story lies over another, or under the path', async ({ browser }) => {
  test.skip(browser.browserType().name() === 'webkit', 'WebKit on Linux cannot construct Touch events');
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 640 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }, { width: 2560, height: 1300 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true });
    const page = await context.newPage();
    await page.goto('/about');
    await expect(page.locator('.journey[data-ready]')).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    const start = await where(page);
    const touch = (type: string, x: number, y: number) => page.evaluate(([kind, cx, cy]) => { const at = [new Touch({ identifier: 1, target: document.querySelector('.journey-map')!, clientX: Number(cx), clientY: Number(cy) })]; document.querySelector('.journey-map')!.dispatchEvent(new TouchEvent(String(kind), { touches: kind === 'touchend' ? [] : at, changedTouches: at, bubbles: true, cancelable: true })); }, [type, x, y]);
    await touch('touchstart', 250, 500);
    await touch('touchmove', 200, 440);
    await page.waitForTimeout(400);
    await touch('touchmove', 150, 400);
    expect(await where(page)).toEqual({ x: start.x - 100, y: start.y - 100 });
    await page.waitForTimeout(150);
    await touch('touchend', 150, 400);
    await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveCount(0);
    // Every story clear of the others and of the ink.
    const trouble = await page.evaluate(() => {
      const map = document.querySelector('.journey-map')!.getBoundingClientRect(), found: string[] = [];
      const boxes = [...document.querySelectorAll('.journey-stop')].map((stop) => stop.getBoundingClientRect()).map((b) => ({ left: b.left - map.left, right: b.right - map.left, top: b.top - map.top, bottom: b.bottom - map.top }));
      boxes.forEach((a, i) => { if (a.left < 0 || a.right > map.width) found.push(`${i} is off the sheet`); boxes.slice(i + 1).forEach((b, k) => { if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) found.push(`${i} over ${i + 1 + k}`); }); });
      document.querySelectorAll<SVGPathElement>('.journey-trail').forEach((path, i) => { const long = path.getTotalLength(); for (let at = 0; at < long; at += 6) { const p = path.getPointAtLength(at), k = boxes.findIndex((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom); if (k >= 0) { found.push(`path ${i} through ${k}`); break; } } });
      return found;
    });
    expect(trouble, JSON.stringify(viewport)).toEqual([]);
    await context.close();
  }
});
