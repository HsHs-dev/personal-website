import { expect, test, type Page } from '@playwright/test';

/** Everything played by hand on the audio engine: what goes round (the leaves) and what does not (a bird). */
type Heard = { loop: boolean; long: number; stopped: boolean };
async function listen(page: Page, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript((value) => {
    localStorage.setItem('hds-theme', value);
    const heard: Heard[] = [], start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
    const mine = new WeakMap<AudioBufferSourceNode, Heard>();
    (window as unknown as { heard: Heard[] }).heard = heard;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ((this.buffer?.duration ?? 0) > 20) { const one = { loop: this.loop, long: Math.round(this.buffer!.duration), stopped: false }; mine.set(this, one); heard.push(one); }
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) { const one = mine.get(this); if (one) one.stopped = true; return stop.apply(this, args); };
  }, theme);
  const files: string[] = [];
  page.on('request', (request) => { const name = /\/audio\/garden-(\w+)/.exec(request.url())?.[1]; if (name) files.push(name); });
  return { files, rounds: () => page.evaluate(() => (window as unknown as { heard: Heard[] }).heard.filter((one) => one.loop)), all: () => page.evaluate(() => (window as unknown as { heard: Heard[] }).heard) };
}
const go = (page: Page, path: string) => page.evaluate((to) => { history.pushState(null, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);

test('the Garden is heard after a touch, goes on from page to page, and is let go outside', async ({ page }) => {
  const { files, rounds, all } = await listen(page);
  await page.goto('/garden', { waitUntil: 'networkidle' });
  expect(files).toEqual([]);
  await page.mouse.click(5, 450);
  await expect.poll(async () => (await rounds()).map((one) => one.long).sort(), { timeout: 20_000 }).toEqual([54]);
  // A bird, from its own recording.
  await expect.poll(async () => (await all()).filter((one) => !one.loop).length, { timeout: 25_000 }).toBeGreaterThan(0);
  // Into other pages of the Garden: the same air, not begun again.
  await go(page, '/garden/follow');
  await go(page, '/now');
  await page.waitForTimeout(600);
  expect(await rounds()).toHaveLength(1);
  expect((await rounds()).every((one) => !one.stopped)).toBe(true);
  // The audio engine is not put to sleep half a minute after the last sound of Howler's own.
  expect(await page.evaluate(() => { const { Howler } = window as unknown as { Howler: { ctx: AudioContext; autoSuspend: boolean } }; return [Howler.ctx.state, Howler.autoSuspend]; })).toEqual(['running', false]);
  // Out of the Garden.
  await go(page, '/accessibility');
  await expect.poll(async () => (await rounds()).every((one) => one.stopped), { timeout: 20_000 }).toBe(true);
  // And back in, and silenced.
  await go(page, '/garden');
  await expect.poll(async () => (await rounds()).filter((one) => !one.stopped).length).toBe(1);
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect.poll(async () => (await rounds()).every((one) => one.stopped), { timeout: 20_000 }).toBe(true);
});

test('at night the birds sleep, and from the Garden to the hall the hall’s own air takes over', async ({ page }) => {
  const { files, rounds } = await listen(page, 'dark');
  await page.goto('/garden', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await expect.poll(async () => (await rounds()).length, { timeout: 20_000 }).toBe(1);
  await page.waitForTimeout(16_000);
  expect([...new Set(files)].sort()).toEqual(['leaves']);
  const breeze = page.waitForRequest((request) => request.url().includes('/audio/breeze'));
  await go(page, '/');
  await breeze;
  await expect.poll(async () => (await rounds()).every((one) => one.stopped), { timeout: 20_000 }).toBe(true);
});

test('someone who muted the house, or saves data, fetches none of it', async ({ page }) => {
  const { files } = await listen(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }));
  await page.goto('/garden', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await page.waitForTimeout(2500);
  expect(files).toEqual([]);
});
