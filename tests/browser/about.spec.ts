import { expect, test } from '@playwright/test';

// The About room walks one checkpoint per flick, swipe or arrow key, from 2003 to the X.
const stories = ['2003', '2010', '2014', '2018', '2022', '2023', 'Where to next?'];

test('arrow keys walk the About path one checkpoint at a time, to the X', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/about');
  await expect(page.locator('.journey[data-ready]')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1, name: 'Hi, I’m Hassan.' })).toBeVisible();
  const stops = page.locator('.journey-stop');
  await expect(stops.first()).toBeHidden();
  const resting = page.locator('.journey:not([data-moving])');
  for (const [i, year] of stories.entries()) {
    // A press while a step is still playing hurries it along instead, so wait for each to finish.
    await expect(resting).toBeAttached({ timeout: 10_000 });
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(new RegExp(year.replace('?', '\\?')));
    // Each step finishes on its own; the story is written in and in view.
    await expect(stops.nth(i)).toHaveCSS('opacity', '1', { timeout: 10_000 });
    await expect(stops.nth(i)).toBeInViewport({ ratio: 0.6 });
  }
  await expect(page.getByText('I don’t know, but let’s find out!')).toBeInViewport();
  // Back up one step, and jump straight to a year from the tabs.
  await expect(resting).toBeAttached({ timeout: 10_000 });
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(/2023/);
  await page.getByRole('button', { name: '2010, The first computer' }).click();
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
  await expect(page.locator('.journey-tabs [aria-current="step"]')).toHaveAccessibleName(/2003/);
  await expect(page.locator('.journey-stop').first()).toBeInViewport({ ratio: 0.6, timeout: 10_000 });
  await context.close();
});

test('with reduced motion, the About path is a finished page to scroll', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/about');
  await expect(page.locator('.journey[data-still][data-ready]')).toBeAttached();
  for (const year of stories) await expect(page.locator('.journey-stop', { hasText: year }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Where to next?' }).click();
  await expect(page.getByText('I don’t know, but let’s find out!')).toBeInViewport({ timeout: 5_000 });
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
