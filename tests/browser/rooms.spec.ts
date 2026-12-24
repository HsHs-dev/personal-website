import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// The rooms, changed from the back office with a form (src/site/admin/Rooms.tsx), over a made-up server.
const ABOUT = readFileSync('tests/fixtures/about.md', 'utf8').replaceAll('\r\n', '\n');
type Sent = { text: string; base: string; pictures: { name: string; data: string }[] };
async function desk(page: Page, { key = true, text = ABOUT } = {}) {
  const server = { key, text, base: 'base-1', sent: [] as Sent[], built: 'before' };
  await page.route('**/built.json', (route) => route.fulfill({ json: { commit: server.built } }));
  await page.route('**/api/guestbook/admin/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/guestbook/admin/', '');
    if (path === 'rooms/about' && route.request().method() === 'POST') {
      const sent = route.request().postDataJSON() as Sent;
      if (sent.base !== server.base) return route.fulfill({ status: 409, json: { error: 'This room was changed somewhere else since you opened it' } });
      server.sent.push(sent); server.text = sent.text; server.base = 'base-' + (server.sent.length + 1);
      return route.fulfill({ json: { commit: 'c'.repeat(40), base: server.base } });
    }
    if (path === 'rooms/about') return route.fulfill({ json: server.key ? { text: server.text, base: server.base } : { text: null } });
    if (path === 'rooms/about/versions') return route.fulfill({ json: { versions: [{ id: 'a'.repeat(40), at: Date.now(), words: 'About: added 2027 Networks' }, { id: 'b'.repeat(40), at: 1, words: 'First' }] } });
    if (path === 'rooms/about/versions/' + 'b'.repeat(40)) return route.fulfill({ json: { text: '# Once.\n\n## 2003: Najran\n\nThe first words.\n\n## Next\n\nMore.\n' } });
    if (path === 'messages') return route.fulfill({ json: { messages: [], canSend: false } });
    if (path === 'pages') return route.fulfill({ json: { pages: [], total: 0, reports: [] } });
    return route.fulfill({ json: { log: [] } });
  });
  await page.goto('/admin#rooms');
  await expect(page.getByLabel('Greeting')).toBeVisible();
  return server;
}
const publish = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });

test('a stop is added with a drawing, a picture and a note, seen in the room, and published; what is online follows', async ({ page }) => {
  await page.clock.install();
  const server = await desk(page);
  await expect(page.getByText('The same as online.')).toBeVisible();
  await expect(publish(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Add a stop' }).click();
  await page.getByLabel('Year').fill('2027');
  await page.getByLabel('What it is called').fill('Networks');
  // Not without a story.
  await expect(page.getByText('Not ready to publish: one thing is missing.')).toBeVisible();
  await expect(publish(page)).toBeDisabled();
  await page.getByLabel('Story', { exact: true }).fill('I wrote my own TCP.');
  await page.getByRole('button', { name: 'Add a drawing' }).click();
  await page.getByLabel('Find a drawing').fill('camel');
  await page.getByRole('button', { name: 'Camel', exact: true }).click();
  await page.getByRole('textbox', { name: 'What Camel is' }).fill('My uncle’s camel');
  await page.locator('input[type="file"]').setInputFiles('public/brand/mark-120.webp');
  await page.getByRole('textbox', { name: 'What the picture is' }).fill('Me');
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('The words on the note').fill('just packets');
  await page.getByLabel('Crossed out').check();
  await page.clock.runFor(2000);
  // The room itself, beside the form.
  const room = page.frameLocator('iframe');
  await expect(room.getByRole('heading', { name: '2027 Networks', includeHidden: true })).toBeAttached();
  await expect(room.getByAltText('My uncle’s camel')).toBeAttached();
  await expect(page.getByText('Not online yet: added 2027 Networks.')).toBeVisible();
  await publish(page).click();
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  const [{ text, base, pictures }] = server.sent;
  expect(base).toBe('base-1');
  expect(pictures).toHaveLength(1);
  expect(text).toBe(ABOUT.replace('## Where to next?', `## 2027: Networks\n\n🐪 My uncle’s camel\n${pictures[0].name} Me\n~~just packets~~\n\nI wrote my own TCP.\n\n## Where to next?`));
  await page.clock.runFor(11_000);
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  await page.clock.fastForward(13 * 60_000);
  await expect(page.getByText('hasn’t been rebuilt after twelve minutes')).toBeVisible();
  // Published again, and this time it comes.
  await page.getByLabel('Greeting').fill('Hello.');
  await publish(page).click();
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  // Somebody else's push, just before mine, is built first: that is not it yet.
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: { status: route.request().url().endsWith('...theirs') ? 'behind' : 'ahead' } }));
  server.built = 'theirs';
  await page.clock.runFor(11_000);
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  server.built = 'after';
  await page.clock.runFor(11_000);
  await expect(page.getByText('It’s online.')).toBeVisible();
});

test('what is written is kept when the page is left, and can be thrown away, and that undone; so can taking a stop out', async ({ page }) => {
  await desk(page);
  await page.getByRole('button', { name: /^2018 Sudan/ }).click();
  await page.getByLabel('Story', { exact: true }).fill('We moved.');
  await page.getByRole('button', { name: 'Take it out' }).click();
  await expect(page.getByRole('button', { name: /^2018 Sudan/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Not online yet: changed 2018 Sudan.')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByText('Not online yet: changed 2018 Sudan.')).toBeVisible();
  await page.getByRole('button', { name: 'Throw away' }).click();
  await expect(page.getByText('The same as online.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Not online yet: changed 2018 Sudan.')).toBeVisible();
});

test('a stop is taken by its handle and put elsewhere, or moved with the arrow keys; where the path goes on stays last', async ({ page }) => {
  await desk(page);
  const stops = page.locator('.room-stops > li h2 button[aria-expanded] > span:first-child'), before = await stops.allTextContents(), count = before.length - 1;
  await expect(page.getByRole('button', { name: /^Move / })).toHaveCount(count);
  const handle = (await page.getByRole('button', { name: /^Move / }).first().boundingBox())!;
  await page.mouse.move(handle.x + 20, handle.y + 30); await page.mouse.down();
  await page.mouse.move(handle.x + 20, handle.y + 30 + 110, { steps: 8 }); await page.mouse.up();
  await expect(stops).toHaveText([before[1], before[0], ...before.slice(2)]);
  await page.getByRole('button', { name: /^Move / }).nth(1).focus();
  await page.keyboard.press('ArrowUp');
  await expect(stops).toHaveText(before);
  await expect(page.getByText('The same as online.')).toBeVisible();
  await page.getByRole('button', { name: /^Move / }).last().focus();
  await page.keyboard.press('ArrowDown');
  await expect(stops).toHaveText(before);
  // With a stop open there is nothing to take: its form is in the way.
  await stops.first().click();
  await expect(page.getByRole('button', { name: /^Move [^u]*, number/ })).toHaveCount(0);
});

test('a stop gets another shape on the path, and a keepsake another drawing, in its place', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: /^2018 Sudan/ }).click();
  await expect(page.getByRole('button', { name: 'Triangle' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Heart' }).click();
  await page.getByRole('button', { name: 'Change A suitcase' }).click();
  await page.getByLabel('Find a drawing').fill('camel');
  await page.getByRole('button', { name: 'Camel', exact: true }).click();
  await page.getByRole('button', { name: 'Move A plane taking off up' }).click();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].text).toContain('## 2018: Sudan {heart}\n\n🛫 A plane taking off\n🐪\n\n');
  // Its own shape again: nothing to write down.
  await page.getByRole('button', { name: 'Triangle' }).click();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(2);
  expect(server.sent[1].text).toContain('## 2018: Sudan\n');
});

test('a shape for the path and a keepsake are drawn by hand', async ({ page }) => {
  const server = await desk(page);
  const stroke = async (...points: [number, number][]) => {
    const box = (await page.locator('.pad canvas').boundingBox())!;
    for (const [i, [x, y]] of points.entries()) { await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: i ? 8 : 1 }); if (!i) await page.mouse.down(); }
    await page.mouse.up();
  };
  await page.getByRole('button', { name: /^2018 Sudan/ }).click();
  await page.getByRole('group', { name: 'Its shape on the path' }).getByRole('button', { name: 'Draw one' }).click();
  await expect(page.getByRole('button', { name: 'Put it on the path' })).toBeDisabled();
  // The whole sheet is in sight, also on a phone.
  for (const viewport of [{ width: 390, height: 700 }, { width: 1440, height: 900 }]) { await page.setViewportSize(viewport); await expect(page.locator('.pad canvas')).toBeInViewport({ ratio: 1 }); await expect(page.getByRole('button', { name: 'Put it on the path' })).toBeInViewport({ ratio: 1 }); }
  await stroke([0.2, 0.2], [0.8, 0.2], [0.5, 0.8], [0.2, 0.2]);
  await stroke([0.1, 0.9], [0.9, 0.9]);
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: 'Put it on the path' }).click();
  await expect(page.getByRole('button', { name: 'The one I drew' })).toBeVisible();
  await page.getByRole('group', { name: 'Keepsakes' }).getByRole('button', { name: 'Draw one' }).click();
  await page.getByRole('button', { name: 'Red' }).click();
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(page.locator('.pad canvas')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await stroke([0.3, 0.3], [0.7, 0.7]);
  expect((await new AxeBuilder({ page }).include('.pad').analyze()).violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(publish(page)).toBeDisabled();
  await page.getByRole('textbox', { name: 'What the picture is' }).fill('A red line');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  const [{ text, pictures }] = server.sent;
  const outline = /## 2018: Sudan \{([^}]+)\}/.exec(text)![1];
  expect(outline.split(';')).toHaveLength(1);
  expect(outline.trim().split(' ')).toHaveLength(4);
  expect(pictures.map(({ name }) => name)).toEqual([expect.stringMatching(/^drawn-[a-z0-9]+\.webp$/)]);
  expect(text).toContain(pictures[0].name + ' A red line');
});

test('a room changed elsewhere meanwhile is not written over without asking', async ({ page }) => {
  const server = await desk(page);
  await page.getByLabel('Greeting').fill('Hello.');
  server.text = ABOUT.replace('walk it', 'Walk it') + '\n'; server.base = 'theirs';
  await publish(page).click();
  await expect(page.getByText('changed somewhere else since you wrote this')).toBeVisible();
  await expect(publish(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Keep mine, over it' }).click();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].base).toBe('theirs');
});

test('an older version goes into the form, not online', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Older versions' }).click();
  await page.getByRole('button', { name: 'Put it in the form' }).click();
  await expect(page.getByLabel('Greeting')).toHaveValue('Once.');
  await expect(publish(page)).toBeEnabled();
  expect(server.sent).toHaveLength(0);
});

test('with no key everything can be tried, and the desk says how to get one', async ({ page }) => {
  await desk(page, { key: false });
  await expect(publish(page)).toHaveCount(0);
  await page.getByText('Publishing from here needs a key to GitHub').click();
  await expect(page.getByText('GITHUB_KEY')).toBeVisible();
  await page.getByLabel('Greeting').fill('Hello.');
  await expect(page.getByText('Not online yet: changed the greeting.')).toBeVisible();
});

test('what was written before the key came can be published once it is there', async ({ page }) => {
  // (Online is what the site was built from.)
  const server = await desk(page, { key: false, text: readFileSync('content/about.md', 'utf8').replaceAll('\r\n', '\n') });
  await page.getByLabel('Greeting').fill('Hello.');
  await page.waitForTimeout(500);
  server.key = true;
  await page.reload();
  await expect(page.getByLabel('Greeting')).toHaveValue('Hello.');
  await expect(page.getByText('Not online yet: changed the greeting.')).toBeVisible();
  await publish(page).click();
  await expect.poll(() => server.sent.map(({ base }) => base)).toEqual(['base-1']);
});

test('the form can be used by everyone, day and night, also on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await desk(page);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((to) => { document.documentElement.dataset.theme = to; }, theme);
    if (theme === 'light') await page.getByRole('button', { name: /^2023 Code/ }).click();
    expect((await new AxeBuilder({ page }).include('.desk').exclude('iframe').analyze()).violations.map(({ id, nodes }) => id + ' ' + nodes[0].html)).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator('iframe')).toBeHidden();
  await page.getByRole('button', { name: 'Look', exact: true }).click();
  await expect(page.frameLocator('iframe').getByRole('heading', { name: /^2023 Code/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Write', exact: true }).click();
  await page.getByRole('button', { name: 'Add a drawing' }).click();
  await page.getByLabel('Find a drawing').fill('laptop');
  await expect(page.getByRole('button', { name: 'Laptop', exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.draw').analyze()).violations.map(({ id }) => id)).toEqual([]);
});
