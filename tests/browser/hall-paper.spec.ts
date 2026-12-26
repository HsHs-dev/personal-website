import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// The newspaper on the hall's floor (src/site/paper), and the room at the desk that prints it (src/site/admin/HallRoom.tsx).
const git = (text: string) => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
type Sent = { changes: { file: string; text: string }[]; pictures: { name: string; sha: string | null }[] };
type Paper = { name: string; tilt: number; stories: { id: string; source: string; heading: string; text: string; picture?: string }[] };
const hall = () => { const room = JSON.parse(readFileSync('content/hall.json', 'utf8')) as { paper: Paper }; room.paper = { ...room.paper, name: 'The Test Times', stories: [{ id: 'one', source: 'words', heading: 'First', text: 'One.' }, { id: 'two', source: 'words', heading: 'Second', text: 'Two.' }].map((story) => ({ kicker: '', ...story })) }; return JSON.stringify(room, null, 2) + '\n'; };
const accessible = async (page: Page, within: string) => expect((await new AxeBuilder({ page }).include(within).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);

test('the newspaper is picked up, read and put back', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/guestbook/pages**', (route) => route.fulfill({ json: { pages: [{ name: 'Mona' }], total: 3, last: 3 } }));
  await page.goto('/');
  const paper = page.locator('.hall-paper-stacked > button');
  await expect(paper).toHaveAccessibleName(/^Pick up the newspaper, /);
  await paper.press('Enter');
  const held = page.getByRole('dialog');
  await expect(held.getByRole('heading', { name: 'Mona was here' })).toBeVisible({ timeout: 45_000 });
  await expect(held.getByRole('link', { name: 'Garden', exact: true })).toHaveAttribute('href', '/garden');
  expect(await page.evaluate(() => document.querySelector('.paper-held')!.scrollWidth <= innerWidth)).toBe(true);
  await accessible(page, '.paper-held');
  await page.keyboard.press('Escape');
  await expect(held).toHaveCount(0);
  await expect(paper).toBeFocused();
  await paper.press('Enter');
  await held.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(page).toHaveURL(/\/garden$/);
  await expect(held).toHaveCount(0);
});

test('the doorbell is rung, says which one you are, and remembers it on the next visit', async ({ page }) => {
  test.setTimeout(90_000);
  let count = 42;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/guestbook/pages**', (route) => route.fulfill({ json: { pages: [], total: 0, last: 0 } }));
  await page.route('**/api/guestbook/bell', (route) => (route.request().method() === 'POST' ? (count ? route.fulfill({ json: { count: ++count, first: true } }) : route.fulfill({ status: 500, json: { error: 'x' } })) : route.fulfill({ json: { count } })));
  await page.goto('/');
  const bell = page.locator('.doorbell:visible button');
  await expect(bell).toHaveAccessibleName('Ring, I’m here');
  await bell.press('Enter');
  await expect(bell).toHaveAccessibleName('You’re the 43rd');
  await page.reload();
  await expect(bell).toHaveAccessibleName('43 people rang', { timeout: 45_000 });
  count = 0;
  await bell.press('Enter');
  await expect(bell).toHaveAccessibleName('Try again soon');
});

test('the hall is dressed by the calendar, over no door, and is itself on other days', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const dress = page.locator('.hall-dress'), drawing: string[] = [];
  page.on('request', (request) => { if (request.url().includes('HallDress')) drawing.push(request.url()); });
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+03:00'));
  await page.goto('/');
  await expect(page.locator('.home-room')).toHaveAttribute('data-live', 'true', { timeout: 60_000 });
  await expect(dress).toHaveCount(0);
  expect(drawing).toEqual([]);
  await page.clock.setFixedTime(new Date('2027-02-10T12:00:00+03:00'));
  await page.goto('/');
  await expect(dress).toHaveAttribute('data-for', 'ramadan');
  await expect(page.getByText('The hall is dressed for Ramadan.')).toBeAttached();
  await page.goto('/?dress=adha');
  await expect(dress.locator('.dress-sheep')).toBeVisible();
  // The door's name is still the first thing under the pointer.
  const name = page.locator('.hds-label[data-door="about"]');
  await expect.poll(() => name.evaluate((label) => { const { left, top, width, height } = label.getBoundingClientRect(); return !!document.elementFromPoint(left + width / 2, top + height / 2)?.closest('.hds-label'); })).toBe(true);
});

test('at the desk the paper gets a story about a book, a picture of its own and another name, and is published', async ({ page }) => {
  const sent: Sent[] = [];
  let text = hall();
  await page.addInitScript(() => localStorage.setItem('hds-desk-room', 'hall'));
  await page.route('**/built.json', (route) => route.fulfill({ json: { commit: 'before' } }));
  await page.route('**/api/guestbook/pages**', (route) => route.fulfill({ json: { pages: [{ name: 'Mona' }], total: 3, last: 3 } }));
  await page.route('**/api/guestbook/admin/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/guestbook/admin/', '');
    if (path === 'rooms/hall/picture') return route.fulfill({ json: { sha: 'd'.repeat(40) } });
    if (path === 'rooms/hall' && route.request().method() === 'POST') { const body = route.request().postDataJSON() as Sent; sent.push(body); text = body.changes[0].text; return route.fulfill({ json: { commit: 'c'.repeat(40) } }); }
    if (path === 'rooms/hall') return route.fulfill({ json: { files: { 'hall.json': git(text) } } });
    if (path === 'rooms/hall/file') return route.fulfill({ json: { text } });
    return route.fulfill({ json: { messages: [], canSend: false, pages: [], total: 0, reports: [], log: [] } });
  });
  await page.route('**/api/guestbook/bell', (route) => route.fulfill({ json: { count: 12 } }));
  await page.goto('/admin#rooms');
  const frame = page.frameLocator('iframe'), stories = page.locator('.paper-stories');
  await expect(frame.getByRole('heading', { name: 'The Test Times' })).toBeVisible();
  await stories.getByRole('button', { name: 'Add a story' }).click();
  await expect(page.getByText(/Not ready to publish/)).toBeVisible();
  await page.getByLabel('What it is about').selectOption('book');
  await expect(page.getByLabel('Headline', { exact: true })).toHaveValue('{book}');
  await page.getByLabel('Which one').selectOption('deep-work');
  await expect(frame.getByRole('heading', { name: 'Deep Work', exact: true })).toBeVisible();
  // A blank goes in where the writing is.
  await page.getByLabel('Headline', { exact: true }).fill('I read !');
  await page.getByLabel('Headline', { exact: true }).press('ArrowLeft');
  await page.getByRole('group', { name: 'Fill in by itself' }).getByRole('button', { name: 'its title' }).click();
  await expect(page.getByLabel('Headline', { exact: true })).toHaveValue('I read {book}!');
  await expect(frame.getByRole('heading', { name: 'I read Deep Work!' })).toBeVisible();
  await stories.locator('input[type="file"]').setInputFiles('public/brand/hall-face-384.webp');
  await page.getByLabel('Under the picture').fill('Sand.');
  await expect(frame.locator('.paper-hand figcaption', { hasText: 'Sand.' })).toBeVisible();
  await page.getByLabel('What it is called').fill('The Desert News');
  await expect(frame.getByRole('heading', { name: 'The Desert News' })).toBeVisible();
  await expect(page.getByText('So far 12 have rung.')).toBeVisible();
  await page.getByLabel('The plate, before they ring').fill('Knock knock');
  await page.getByLabel('The moon of Ramadan').selectOption('A day later');
  await page.getByRole('button', { name: /^Tablecloth/ }).click();
  await page.getByRole('button', { name: 'Take it off the desk' }).click();
  await expect(page.getByRole('button', { name: 'Put back: the tablecloth' })).toBeVisible();
  await page.getByRole('button', { name: /^The shade/ }).click();
  await page.getByLabel('About this layer').fill('Where the light can’t reach.');
  await accessible(page, '.rooms-both > .room-form');
  // It waits here if the page is left.
  await page.reload();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText(/^Published\./)).toBeVisible();
  const { paper, bell, dress, desk, apart } = JSON.parse(sent[0].changes[0].text) as { apart: { layers: { id: string; text: string }[] }; desk: { things: { id: string }[] }; paper: Paper; bell: { words: string }; dress: { wear: string; moon: Record<string, number> } }, last = paper.stories.at(-1)!;
  expect([paper.name, paper.stories.length, last.source, last.heading]).toEqual(['The Desert News', 3, 'book', 'I read {book}!']);
  expect(apart.layers.find(({ id }) => id === 'shade')!.text).toBe('Where the light can’t reach.');
  expect(bell.words).toBe('Knock knock');
  expect(desk.things.map(({ id }) => id)).not.toContain('cloth');
  expect(dress).toEqual({ wear: 'calendar', moon: { [Object.keys(dress.moon)[0]]: 1 } });
  expect(Object.keys(dress.moon)[0]).toMatch(/^\d{4}-ramadan$/);
  expect(sent[0].pictures).toEqual([{ name: last.picture!.replace('/hall/paper/', ''), sha: 'd'.repeat(40) }]);
});
