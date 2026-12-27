import { expect, test, type Page } from '@playwright/test';

type Howls = { _src: string | string[]; _sounds: { _id: number; _volume: number; _paused: boolean; _ended: boolean }[] }[];
/** The Garden's water as it plays now: which playing it is, and how loud. */
const water = (page: Page) => page.evaluate(() => ((window as unknown as { Howler?: { _howls: Howls } }).Howler?._howls ?? [])
  .filter((howl) => String(howl._src).includes('garden-water')).flatMap((howl) => howl._sounds.filter((one) => !one._paused && !one._ended).map((one) => ({ id: one._id, loud: one._volume }))));
const go = (page: Page, path: string) => page.evaluate((to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
const asked = (page: Page) => { const files: string[] = []; page.on('request', (request) => { if (request.url().includes('/audio/garden-')) files.push(request.url()); }); return files; };

test('the Garden is heard after a touch, goes on from page to page, and is let go outside', async ({ page }) => {
  const files = asked(page);
  await page.goto('/garden', { waitUntil: 'networkidle' });
  expect(files).toEqual([]);
  await page.mouse.click(5, 450);
  // Up to its own quiet level, and no further.
  await expect.poll(async () => (await water(page))[0]?.loud, { timeout: 30_000 }).toBeCloseTo(0.0056, 4);
  const [{ id }] = await water(page);
  await go(page, '/garden/follow');
  await go(page, '/now');
  await page.waitForTimeout(2200);
  expect(await water(page)).toEqual([{ id, loud: 0.0056 }]);
  expect(files).toHaveLength(1);
  // Out of the Garden it fades; into the hall, the hall's own air takes over.
  const breeze = page.waitForRequest((request) => request.url().includes('/audio/breeze'));
  await go(page, '/');
  await breeze;
  await expect.poll(async () => (await water(page)).length, { timeout: 20_000 }).toBe(0);
  // And back in, and silenced.
  await go(page, '/garden');
  await expect.poll(async () => (await water(page)).length, { timeout: 20_000 }).toBe(1);
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect.poll(async () => (await water(page)).length, { timeout: 20_000 }).toBe(0);
});

test('someone who saves data fetches none of it', async ({ page }) => {
  const files = asked(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }));
  await page.goto('/garden', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await page.waitForTimeout(2500);
  expect(files).toEqual([]);
});
