import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import sharp from 'sharp';

// The doors live on the real homepage. Each test starts there and waits for the scene (or its fallback).
// Software WebGL in CI renders a few frames per second, and the entry animation advances at most 40 ms per frame,
// so a 1.1 s entry can take several seconds there. Real GPUs finish in about a second.
// Building the hall (environment light, soft shadows, wood relief) also compiles many shaders up front,
// which takes software WebGL a while before the scene reports ready.
const ENTRY = { timeout: 90_000 };

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', ENTRY);
}

test('homepage shows the four doors as plain links', async ({ page }) => {
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Hassan’s Digital Space' })).toBeVisible();
  await expect(page.locator('.hds-label')).toHaveCount(4);
  await expect(page.locator('a.hds-label')).toHaveCount(4);
});

test('each door enters its room, focuses the heading, and Back returns to the doors', async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  for (const id of ['about', 'work', 'library', 'garden']) {
    await page.locator(`[data-door=${id}]`).click();
    await expect(page).toHaveURL(new RegExp(`/${id}$`), ENTRY);
    await expect(page.locator('main:not([hidden]) h1')).toBeFocused();
    await page.goBack();
    await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', ENTRY);
  }
  expect(errors).toEqual([]);
});

test('door labels are real links with destinations', async ({ page }) => {
  await ready(page);
  for (const id of ['about', 'work', 'library', 'garden']) {
    await expect(page.locator(`[data-door=${id}]`)).toHaveAttribute('href', `/${id}`);
  }
});

test('Escape cancels entry, restores focus, and permits another entry', async ({ page }) => {
  await ready(page);
  // Open and cancel back to back, so the entry cannot finish in between.
  await page.locator('[data-door=library]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', ENTRY);
  await expect(page.locator('[data-door=library]')).toBeFocused();
  await page.waitForTimeout(1300);
  await expect(page).toHaveURL(/\/$/);
  await page.locator('[data-door=work]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('the home room shows the doors in afternoon light over the page’s own wall', async ({ page }) => {
  await ready(page);
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-mood', 'afternoon');
  await expect(page.locator('.home-room')).toBeVisible();
});

test('door labels fit, do not overlap, and keep touch-size targets on phones', async ({ page }) => {
  test.setTimeout(180_000);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await ready(page);
    const boxes = await page.locator('.hds-label').evaluateAll(elements => elements.map(el => {
      const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    }));
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0); expect(box.right).toBeLessThanOrEqual(width);
      expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
});

test('system reduced motion is respected and navigation still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-reduced', 'true');
  await page.locator('[data-door=garden]').click();
  await expect(page).toHaveURL(/\/garden$/, ENTRY);
});

test('WebGL failure leaves real door controls available', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await ready(page);
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-fallback', 'true');
  await page.locator('[data-door=work]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('hover cracks the door, closes on leave, and respects reduced motion', async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const modulePath = '/src/components/doors/art/models.ts';
    const { createDoorModel } = await import(modulePath);
    const model = createDoorModel(0);
    model.hover = 1;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const hoveredAngle = model.pivot.rotation.y;
    model.hover = 0;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const closedAngle = model.pivot.rotation.y;
    model.hover = 1;
    model.update(1 / 60, 0, true);
    const reducedAngle = model.pivot.rotation.y;
    model.target = 1.14;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const openAngle = model.pivot.rotation.y;
    return { hoveredAngle, closedAngle, reducedAngle, openAngle };
  });
  expect(result.hoveredAngle).toBeCloseTo(-.52, 2);
  expect(Math.abs(result.closedAngle)).toBeLessThan(.001);
  expect(Math.abs(result.reducedAngle)).toBe(0);
  expect(result.openAngle).toBeLessThan(-1);
});

test('lifting the rug reveals the hint, and the Konami code wins the Nothing Trophy', async ({ page }) => {
  // Count celebrations: the card records each win once. Resizing (going fullscreen) once replayed it.
  await page.addInitScript(() => {
    (window as unknown as { celebrations: number }).celebrations = 0;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'hds-nothing-trophy') (window as unknown as { celebrations: number }).celebrations++;
      return set.call(this, key, value);
    };
  });
  await ready(page);
  const rug = page.getByRole('button', { name: 'Lift the corner of the rug' });
  await rug.click();
  await expect(page.getByRole('button', { name: 'Lay the rug corner back down' })).toHaveAttribute('aria-expanded', 'true');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(key);
  const dialog = page.getByRole('dialog', { name: 'The Nothing Trophy' });
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(500);
  const celebrations = () => page.evaluate(() => (window as unknown as { celebrations: number }).celebrations);
  const afterWin = await celebrations();
  for (const width of [1600, 1440, 1700, 1440]) { await page.setViewportSize({ width, height: 1100 }); await page.waitForTimeout(400); }
  await expect(dialog).toBeVisible();
  expect(await celebrations()).toBe(afterWin);
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toHaveCount(0);
});

test('on touch screens the rug brings out a game pad that takes the code', async ({ browser }) => {
  test.setTimeout(240_000);
  // Animations stay on here: a lingering animation transform once trapped the pad inside the rug.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await ready(page);
  await page.getByRole('button', { name: 'Lift the corner of the rug' }).tap();
  const pad = page.getByRole('dialog', { name: 'Enter the Konami code' });
  await expect(pad).toBeVisible();
  // The pad springs in, so wait for it to settle on screen.
  await expect.poll(async () => {
    const box = await pad.boundingBox();
    return Boolean(box && box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
  }, { timeout: 10_000 }).toBe(true);
  for (const name of ['Up', 'Up', 'Down', 'Down', 'Left', 'Right', 'Left', 'Right', 'B', 'A']) await pad.getByRole('button', { name, exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'The Nothing Trophy' })).toBeVisible();
  await context.close();
});

/** Another room, without leaving the document: the hall stays built behind it. */
const walkTo = (page: Page, path: string) => page.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);

test('a rug left lifted keeps its keys to itself: other rooms scroll, and the code does nothing there', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Lift the corner of the rug' }).click();
  await walkTo(page, '/colophon');
  await expect(page.locator('main:not([hidden]) h1')).toBeVisible();
  await page.setViewportSize({ width: 800, height: 500 });
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(key);
  await page.waitForTimeout(300);
  await expect(page.locator('dialog[open], [role="dialog"]')).toHaveCount(0);
});

test('the rug’s game pad is put away when the hall is left', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  await ready(page);
  await page.getByRole('button', { name: 'Lift the corner of the rug' }).tap();
  await expect(page.locator('.konami-pad')).toBeVisible();
  await walkTo(page, '/colophon');
  await expect(page.locator('main:not([hidden]) h1')).toBeVisible();
  await expect(page.locator('.konami')).toHaveCount(0);
  await context.close();
});

test('the light changed in another room is the hall’s light on the way back', async ({ page }) => {
  test.setTimeout(120_000);
  // The wall, seen small. Two halls in the same light are the same on the whole (under 1 apart), and only
  // here and there more: the hall is never quite still. In the wrong light they are 26 apart.
  const look = async () => sharp(await page.locator('.hds-gallery').screenshot()).resize(24, 12, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  await page.emulateMedia({ colorScheme: 'dark' });
  await ready(page);
  await page.waitForTimeout(2500);
  const night = await look();
  const apart = async () => { const now = await look(); return now.reduce((sum, value, i) => sum + Math.abs(value - night[i]), 0) / now.length; };
  await page.emulateMedia({ colorScheme: 'light' });
  await ready(page);
  await page.waitForTimeout(1500);
  expect(await apart(), 'by day').toBeGreaterThan(10);
  await walkTo(page, '/contact');
  await expect(page.getByRole('heading', { name: 'Say hello.' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /light/i }).first().press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.waitForTimeout(1000);
  await walkTo(page, '/');
  await expect(page.locator('.hds-gallery')).toBeVisible();
  await expect.poll(apart, { message: 'how far the hall is from one lit for the night', timeout: 15_000 }).toBeLessThan(3);
  await page.waitForTimeout(1000);
  expect(await apart(), 'and it stays so').toBeLessThan(3);
});

/** The wall, seen small: how far (on the whole) one look at the hall is from another. */
const look = async (page: Page) => sharp(await page.locator('.hds-gallery').screenshot()).resize(24, 12, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const apart = (a: Buffer, b: Buffer) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

test('only the main button opens a door', async ({ page }) => {
  await ready(page);
  const title = (await page.locator('.hds-label[data-door="work"]').boundingBox())!, gallery = page.locator('.hds-gallery');
  const door = [title.x + title.width / 2, title.y - 140] as const;
  for (const button of ['right', 'middle'] as const) {
    await page.mouse.click(...door, { button });
    await page.waitForTimeout(300);
    expect(await gallery.getAttribute('data-status'), button).toBe('ready');
    expect(new URL(page.url()).pathname, button).toBe('/');
  }
  await page.mouse.click(...door);
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('light changed while the hall is being built is the light it opens in', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await ready(page);
  await page.waitForTimeout(2500);
  const night = await look(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/', { waitUntil: 'commit' });
  // (Measured by the scene itself: its doors are built and lit, the rest is still to come.)
  await page.waitForFunction(() => performance.getEntriesByName('hall:build-doors').length > 0, undefined, { polling: 5, ...ENTRY });
  expect(await page.locator('.hds-gallery').getAttribute('data-status')).toBe('loading');
  await page.evaluate(async () => { const module = '/src/site/theme.ts'; ((await import(module)) as { toggleTheme: () => void }).toggleTheme(); });
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-mood', 'night');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', ENTRY);
  await expect.poll(async () => apart(await look(page), night), { timeout: 15_000 }).toBeLessThan(3);
});

test('a clock asked for as you leave the hall stays on its wall', async ({ page }) => {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => { arrive = resolve; });
  await page.route(/\/ClockView/, async (route) => { await arrived; await route.continue(); });
  await ready(page);
  const clock = () => page.evaluate(() => {
    const { hallParts } = (window as unknown as { __hall: { hallParts: { side: { clock: { group: { visible: boolean } } } } } }).__hall;
    return hallParts.side.clock.group.visible;
  });
  expect(await clock()).toBe(true);
  await page.locator('.hall-clock').click();
  await walkTo(page, '/contact');
  await expect(page.getByRole('heading', { name: 'Say hello.' })).toBeVisible();
  const loaded = page.waitForResponse(/\/ClockView/);
  arrive();
  await loaded;
  await page.waitForTimeout(500);
  await walkTo(page, '/');
  await expect(page.locator('.hall-clock')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await clock()).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a hall whose drawing was taken away by the browser is drawn again when it is given back', async ({ page }) => {
  let asked = 0; // (for the names of the last guests, which stand in the hall's own guest book)
  page.on('request', (r) => { if (/\/api\/guestbook\/pages/.test(r.url())) asked++; });
  await ready(page);
  await page.waitForTimeout(2500);
  const before = await look(page), gallery = page.locator('.hds-gallery'), first = asked;
  expect(first).toBeGreaterThan(0);
  await page.evaluate(() => {
    const lost = document.querySelector<HTMLCanvasElement>('.hds-canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    Object.assign(window, { lost }); lost.loseContext();
  });
  await expect(gallery).toHaveAttribute('data-fallback', 'true');
  await expect(page.locator('.home-room')).toHaveAttribute('data-scene', 'none');
  await page.evaluate(() => (window as unknown as { lost: WEBGL_lose_context }).lost.restoreContext());
  await expect(gallery).not.toHaveAttribute('data-fallback', 'true', ENTRY);
  await expect(page.locator('.home-room')).not.toHaveAttribute('data-scene', 'none');
  await expect.poll(async () => apart(await look(page), before), { timeout: 15_000 }).toBeLessThan(3);
  expect(asked).toBeGreaterThan(first);
  await page.locator('.hds-label[data-door="work"]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('a hall whose drawing is taken away on the way into a room stands as before when it is given back', async ({ page }) => {
  await ready(page);
  const gallery = page.locator('.hds-gallery'), room = page.locator('.home-room');
  await page.locator('.hds-label[data-door="work"]').click();
  await expect(room).toHaveAttribute('data-entering', '');
  await page.evaluate(() => {
    const lost = document.querySelector<HTMLCanvasElement>('.hds-canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lost.loseContext(); setTimeout(() => lost.restoreContext(), 50);
  });
  await page.waitForTimeout(500);
  await expect(gallery).toHaveAttribute('data-status', 'ready', ENTRY);
  await expect(page).toHaveURL(/\/$/);
  await expect(room).not.toHaveAttribute('data-entering', '');
  expect(await page.locator('.home-floor').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  expect(await gallery.getAttribute('data-selected')).toBeNull();
  await page.locator('.hds-label[data-door="library"]').click();
  await expect(page).toHaveURL(/\/library$/, ENTRY);
});

/** Has the browser take the hall's drawing away halfway through building it, and perhaps give it back at once. */
const lostWhileBuilt = (page: Page, givenBack: boolean) => page.addInitScript((back) => {
  const measure = performance.measure;
  performance.measure = function (this: Performance, ...all: Parameters<typeof measure>) {
    if (all[0] === 'hall:build-doors' && !('lost' in window)) {
      const lost = document.querySelector<HTMLCanvasElement>('.hds-canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
      Object.assign(window, { lost });
      if (back) document.querySelector('.hds-canvas')!.addEventListener('webglcontextlost', () => setTimeout(() => lost.restoreContext(), 0), { once: true });
      setTimeout(() => lost.loseContext(), 0);
    }
    return measure.apply(this, all);
  } as typeof measure;
}, givenBack);

test('a drawing that is taken away while the hall is being built leaves the plain hall, not an empty one', async ({ page }) => {
  await lostWhileBuilt(page, false);
  await page.goto('/');
  const gallery = page.locator('.hds-gallery');
  await page.waitForFunction(() => 'lost' in window, undefined, ENTRY);
  await expect(gallery).toHaveAttribute('data-status', 'ready', ENTRY);
  await page.waitForTimeout(1000);
  await expect(gallery).toHaveAttribute('data-fallback', 'true');
  await expect(page.locator('.home-room')).toHaveAttribute('data-scene', 'none');
  await page.evaluate(() => (window as unknown as { lost: WEBGL_lose_context }).lost.restoreContext());
  await expect(gallery).not.toHaveAttribute('data-fallback', 'true', ENTRY);
});

test('a drawing taken away and given back while the hall is being built leaves one hall, whose doors open', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await lostWhileBuilt(page, true);
  // Each hall listens to the pointer until it is put away.
  await page.addInitScript(() => {
    const listen = HTMLCanvasElement.prototype.addEventListener, halls: AbortSignal[] = [];
    Object.assign(window, { listening: () => halls.filter((signal) => !signal.aborted).length });
    HTMLCanvasElement.prototype.addEventListener = function (this: HTMLCanvasElement, ...all: Parameters<typeof listen>) {
      if (all[0] === 'pointermove' && this.classList.contains('hds-canvas')) halls.push((all[2] as AddEventListenerOptions).signal!);
      listen.apply(this, all);
    } as typeof listen;
  });
  await page.goto('/');
  await page.waitForFunction(() => 'lost' in window && performance.getEntriesByName('hall:first-frame').length > 0, undefined, ENTRY);
  const gallery = page.locator('.hds-gallery');
  await expect(gallery).toHaveAttribute('data-status', 'ready', ENTRY);
  await expect(gallery).not.toHaveAttribute('data-fallback', 'true');
  await page.locator('.hds-label[data-door="library"]').click();
  await expect(page).toHaveURL(/\/library$/, ENTRY);
  expect(await page.evaluate(() => (window as unknown as { listening: () => number }).listening())).toBe(1);
  expect(errors).toEqual([]);
});

test('a drawing that is taken away on the way out of a room, and again as soon as it is back, never shuts the doors', async ({ page }) => {
  await ready(page);
  const gallery = page.locator('.hds-gallery');
  await page.locator('.hds-label[data-door="about"]').click();
  await expect(page).toHaveURL(/\/about$/, ENTRY);
  await page.evaluate(() => { Object.assign(window, { lost: document.querySelector<HTMLCanvasElement>('.hds-canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')! }); });
  const lose = () => page.evaluate(() => (window as unknown as { lost: WEBGL_lose_context }).lost.loseContext()), restore = () => page.evaluate(() => (window as unknown as { lost: WEBGL_lose_context }).lost.restoreContext());
  await page.goBack();
  await expect(gallery).toHaveAttribute('data-status', 'exiting', ENTRY);
  await lose();
  await expect(gallery).toHaveAttribute('data-status', 'ready');
  await expect(page.locator('.home-room')).not.toHaveAttribute('data-entering', '');
  await page.locator('.hds-label[data-door="library"]').click();
  await expect(page).toHaveURL(/\/library$/, ENTRY);
  // Given back while another room is open, and gone again before the hall is built anew.
  await page.evaluate(() => { const { lost } = window as unknown as { lost: WEBGL_lose_context }; document.querySelector('.hds-canvas')!.addEventListener('webglcontextrestored', () => setTimeout(() => lost.loseContext(), 0), { once: true }); lost.restoreContext(); });
  await page.waitForTimeout(1500);
  await page.goBack();
  await expect(gallery).toHaveAttribute('data-fallback', 'true');
  await restore();
  await expect(gallery).not.toHaveAttribute('data-fallback', 'true', ENTRY);
  await expect(gallery).toHaveAttribute('data-status', 'ready', ENTRY);
  await page.locator('.hds-label[data-door="work"]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('walking in fills the whole screen, also once the lamp has been pulled', async ({ page }) => {
  test.setTimeout(240_000);
  await ready(page);
  // How much of the drawing is painted with the camera on the move, when it is drawn small and scaled up.
  const painted = () => page.evaluate(() => {
    const { renderer, drawMoving } = (window as unknown as { __hall: { renderer: { domElement: HTMLCanvasElement }; drawMoving: (travel: number) => void } }).__hall;
    const copy = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }), pen = copy.getContext('2d')!;
    drawMoving(0.3);
    pen.drawImage(renderer.domElement, 0, 0, 60, 40);
    const { data } = pen.getImageData(0, 0, 60, 40);
    let full = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 200) full++;
    return full / 2400;
  });
  const before = await painted();
  expect(before).toBeGreaterThan(0.3);
  const chain = page.getByRole('button', { name: /Pull the lamp chain/ });
  await chain.click();
  await expect(chain).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(6000); // the whole fade, at software WebGL's pace
  expect(await painted()).toBeCloseTo(before, 1);
});
