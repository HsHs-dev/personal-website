import { expect, test, type Page } from '@playwright/test';
// What a page downloads: only what is seen or heard, or about to be.
const asked = (page: Page, folder: string) => {
  const files: string[] = [];
  page.on('request', (request) => { const { pathname } = new URL(request.url()); if (pathname.startsWith(folder)) files.push(pathname.slice(folder.length)); });
  return files;
};

/** The book in the hand shows its picture (or, if it has none, its plain cover). */
const shown = (page: Page) => expect.poll(() => page.locator('.library-held.is-current .book3d-cover').evaluate((cover) => {
  const picture = cover.querySelector('img');
  return picture ? picture.complete && picture.naturalWidth > 0 : !!cover.querySelector('.book3d-plain');
})).toBe(true);

for (const [name, viewport] of [['a desktop', { width: 1440, height: 900 }], ['a phone', { width: 390, height: 844 }]] as const) {
  test(`the library loads the covers on the shelves in sight and the next ones, not the whole bookcase: ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const covers = asked(page, '/covers/');
    await page.goto('/library', { waitUntil: 'networkidle' });
    await shown(page);
    expect(new Set(covers).size).toBeLessThanOrEqual(32);
    // All that are in sight have their picture.
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.library-cover img')].filter((picture) => { const { top } = picture.parentElement!.getBoundingClientRect(); return top < innerHeight && !(picture.complete && picture.naturalWidth); }).length)).toBe(0);
    // Running through all of it to the end and back fetches only the shelves at both ends.
    await page.keyboard.press('End');
    await shown(page);
    await page.waitForTimeout(1500);
    await page.keyboard.press('Home');
    await shown(page);
    for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await shown(page); }
    expect(new Set(covers).size).toBeLessThanOrEqual(75);
  });
}

test('a book that comes out before its picture has arrived is a plain one with its title, never a blank', async ({ page }) => {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => { arrive = resolve; });
  await page.goto('/library', { waitUntil: 'networkidle' });
  await page.route('**/covers/*', async (route) => { await arrived; await route.continue(); });
  await page.keyboard.press('End');
  const out = page.locator('.library-held.is-current .book3d-cover'), title = await page.locator('.library-card h2').textContent();
  await expect(out.locator('.book3d-plain')).toBeVisible();
  expect(title).toContain(await out.locator('.book3d-plain-title').textContent());
  arrive();
  await shown(page);
  // The picture lies over it.
  expect(await out.evaluate((cover) => { const img = cover.querySelector('img'); return !img || getComputedStyle(img).position !== 'static'; })).toBe(true);
});

test('a title under the pointer in the index gets its cover before it is chosen', async ({ page }) => {
  await page.goto('/library', { waitUntil: 'networkidle' });
  const covers = asked(page, '/covers/');
  await page.getByRole('button', { name: /^Index/ }).click();
  await page.locator('.library-index button').nth(60).hover();
  await expect.poll(() => covers.length).toBe(1);
});

test('a first click loads the sound of a key; the others wait until their button is reached', async ({ page }) => {
  const sounds = asked(page, '/audio/buttons/');
  await page.goto('/accessibility', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /sound/i }).hover();
  expect(sounds).toEqual([]); // nothing before the page is touched
  await page.mouse.move(5, 450);
  await page.mouse.click(5, 450);
  await expect.poll(() => sounds).toEqual(['hi75-soft.mp3']);
  await page.waitForTimeout(500);
  expect(sounds).toEqual(['hi75-soft.mp3']);
  await page.getByRole('button', { name: /sound/i }).hover();
  await expect.poll(() => [...sounds].sort()).toEqual(['guitar-toggle-off.mp3', 'hi75-soft.mp3']);
});

test('with the sound off, nothing is downloaded for it', async ({ page }) => {
  const sounds = asked(page, '/audio/');
  await page.addInitScript(() => localStorage.setItem('hds-muted', '1'));
  await page.goto('/accessibility', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await page.waitForTimeout(1000);
  expect(sounds).toEqual([]);
});

test('on a touch screen, where nothing hovers, the first touch gets the sounds of the page’s own buttons ready', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 390, height: 844 } }), page = await context.newPage();
  const sounds = asked(page, '/audio/buttons/');
  await page.goto('/guestbook/sign', { waitUntil: 'networkidle' });
  await page.touchscreen.tap(200, 330);
  await expect.poll(() => [...sounds].sort()).toEqual(['hi75-soft.mp3', 'low-thumps.mp3']);
  await context.close();
});

test('sound turned off before it was ready stays off, and nothing more is downloaded', async ({ page }) => {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => { arrive = resolve; });
  await page.route(/howler/, async (route) => { await arrived; await route.continue(); });
  const sounds = asked(page, '/audio/');
  // (The test's own looking at the page counts as a touch, which the page would believe.)
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: undefined }));
  await page.goto('/');
  // The first press begins the sound (it is still on its way), the second turns it off.
  await page.getByRole('button', { name: 'Turn sound on' }).click();
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible();
  arrive();
  await page.waitForTimeout(1500);
  expect(sounds).toEqual([]);
  // Turned on again, the hall is heard.
  await page.getByRole('button', { name: 'Turn sound on' }).click();
  await expect.poll(() => sounds.some((file) => file.startsWith('breeze'))).toBe(true);
});

test('the hall’s breeze fades away when you leave; it is not cut off', async ({ page }) => {
  // What is really let out: Howler's own number moves in steps of a hundredth, and the breeze is quieter than two of them.
  type Playing = { _node: GainNode; _paused: boolean; _ended: boolean };
  const breeze = () => page.evaluate(() => {
    const howls = (window as unknown as { Howler?: { _howls: { _src: string | string[]; _sounds: Playing[] }[] } }).Howler?._howls ?? [];
    return Math.max(0, ...howls.filter((h) => String(h._src).includes('breeze')).flatMap((h) => h._sounds.filter((s) => !s._paused && !s._ended).map((s) => s._node.gain.value)));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await expect.poll(breeze, { timeout: 20_000 }).toBeGreaterThan(0.008);
  const before = await breeze();
  await page.evaluate(() => { history.pushState(null, '', '/accessibility'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.getByRole('heading', { level: 1, name: /Accessibility/i })).toBeVisible();
  const levels: number[] = [];
  for (let i = 0; i < 12; i++) { levels.push(await breeze()); await page.waitForTimeout(60); }
  expect(levels.some((level) => level > 0 && level < before), `from ${before}: ${levels.map((l) => l.toFixed(3))}`).toBe(true);
  await expect.poll(breeze).toBe(0);
});

test('the hall at night is another sound: a cricket and an owl, and no birds', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (request) => { const name = /\/audio\/([\w-]+)\.(webm|m4a)/.exec(request.url())?.[1]; if (name) files.push(name); });
  await page.addInitScript(() => localStorage.setItem('hds-theme', 'dark'));
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await expect.poll(() => files.filter((name) => /^night-/.test(name)).sort(), { timeout: 20_000 }).toEqual(['night-cricket', 'night-owl']);
  expect(files.filter((name) => name.startsWith('bird'))).toEqual([]);
  type Howls = { _src: string | string[]; _sounds: { _volume: number; _paused: boolean; _ended: boolean }[] }[];
  const cricket = () => page.evaluate(() => Math.max(0, ...((window as unknown as { Howler?: { _howls: Howls } }).Howler?._howls ?? []).filter((h) => String(h._src).includes('night-cricket')).flatMap((h) => h._sounds.filter((s) => !s._paused && !s._ended).map((s) => s._volume))));
  await expect.poll(cricket, { timeout: 20_000 }).toBeGreaterThan(0.002);
  // By day, the cricket is gone.
  await page.evaluate(() => (document.querySelector('[aria-label*="daytime" i]') as HTMLElement | null)?.click());
  await expect.poll(() => files.some((name) => name.startsWith('bird-')), { timeout: 20_000 }).toBe(true);
  await expect.poll(cricket).toBe(0);
});
