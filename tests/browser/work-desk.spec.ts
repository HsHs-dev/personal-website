import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// The Work room, changed from the back office (src/site/admin/WorkRoom.tsx), over a made-up server and GitHub.
type Sent = { changes: { file: string; was: string | null; text: string | null }[]; pictures: { name: string; sha: string | null }[] };
const git = (text: string) => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const json = (value: object) => JSON.stringify(value, null, 2) + '\n';
const record = (name: string, more = {}) => json({ name, line: `What ${name} is.`, tech: ['C'], source: 'https://github.com/HsHs-dev/' + name.toLowerCase().replace(/,.*/, ''), ...more });
const section = (id: string, name: string, projects: string[]) => ({ id, name, line: 'All of them.', colour: '#5a92e8', projects, courses: [] });
/** Made-up projects: what is published on the real page, or done to it, cannot break this. */
const room = () => ({
  'work.json': json({ lead: 'Things I made.', cards: ['alpha'], sections: [section('one', 'Screens', ['alpha', 'beta']), section('two', 'Machines', ['gamma']), section('three', 'Empty', [])], building: '', end: { title: 'The end.', line: 'Bye.' } }),
  'projects/alpha.json': record('Alpha', { card: 'figure:moods' }), 'projects/alpha.md': 'About Alpha.\n\n![Its shot](/work/pytri/triangle.webp)\n', 'projects/beta.json': record('Beta'),
  'projects/gamma.json': record('Gamma', { commits: 3, first: '2026-01-01', last: '2026-02-01', readme: true }), 'projects/gamma.md': 'It counts things, one after another.\n',
} as Record<string, string>);
const THING = { name: 'HsHs-dev/new-thing', about: 'Draws things.', home: 'https://thing.example/', languages: ['Rust'], commits: 7, first: '2026-03-01', last: '2026-04-01', base: 'https://github.com/HsHs-dev/new-thing/blob/main/', raw: 'https://raw.githubusercontent.com/HsHs-dev/new-thing/main/', readme: '# New Thing\n\nIt draws things, on the screen and off it, for as long as somebody is there to look at them, and then it stops and waits for the next one.\n\n![The screen](docs/Screen.png)\n\n## Installation\n\nmake\n' };
async function desk(page: Page, files = room()) {
  const server = { files, sent: [] as Sent[], pictures: [] as string[], details: { 'HsHs-dev/new-thing': THING } as Record<string, object> };
  await page.addInitScript(() => localStorage.setItem('hds-desk-room', 'work'));
  await page.route('**/built.json', (route) => route.fulfill({ json: { commit: 'before' } }));
  await page.route('**/api/guestbook/admin/**', async (route) => {
    const url = new URL(route.request().url()), path = url.pathname.replace('/api/guestbook/admin/', ''), post = route.request().method() === 'POST';
    if (path === 'rooms/work/picture') { const { data } = route.request().postDataJSON() as { data: string }; server.pictures.push(data); return route.fulfill({ json: { sha: createHash('sha1').update(data).digest('hex') } }); }
    if (path === 'rooms/work' && post) {
      const sent = route.request().postDataJSON() as Sent;
      if (sent.changes.some(({ file, was }) => (server.files[file] ? git(server.files[file]) : null) !== was)) return route.fulfill({ status: 409, json: { error: 'changed' } });
      for (const { file, text } of sent.changes) if (text === null) delete server.files[file]; else server.files[file] = text;
      server.sent.push(sent);
      return route.fulfill({ json: { commit: 'c'.repeat(40) } });
    }
    if (path === 'rooms/work') return route.fulfill({ json: { files: Object.fromEntries(Object.entries(server.files).map(([file, text]) => [file, git(text)])) } });
    if (path === 'rooms/work/file') return route.fulfill({ json: { text: server.files[url.searchParams.get('name')!] } });
    if (path === 'rooms/work/repos') return route.fulfill({ json: { repos: [{ name: 'HsHs-dev/alpha', about: 'Alpha.', language: 'C', pushed: Date.now(), home: '', fork: false, archived: false }, { name: 'HsHs-dev/new-thing', about: 'Draws things.', language: 'Rust', pushed: Date.now(), home: '', fork: false, archived: false }] } });
    if (path === 'rooms/work/repo') { const details = server.details[url.searchParams.get('name')!]; return route.fulfill(details ? { json: details } : { status: 404, json: { error: 'There is no such project' } }); }
    if (path === 'rooms/work/get') return route.fulfill({ body: readFileSync('public/apple-touch-icon.png'), contentType: 'image/png' });
    if (path === 'rooms/work/versions') return route.fulfill({ json: url.searchParams.get('at') ? { text: record('Alpha, once'), words: 'Older words.\n\n![](/work/alpha/old.png)\n', pictures: { 'alpha/old.png': readFileSync('public/apple-touch-icon.png').toString('base64') } } : { versions: [{ id: 'a'.repeat(40), at: Date.now(), words: 'Work: changed Alpha' }, { id: 'b'.repeat(40), at: 1, words: 'First' }] } });
    return route.fulfill({ json: { messages: [], canSend: false, pages: [], total: 0, reports: [], log: [] } });
  });
  await page.goto('/admin#rooms');
  await expect(page.getByRole('button', { name: 'Add a project' })).toBeVisible();
  return server;
}
const publish = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });
const names = (page: Page) => page.locator('.books-rows .books-name b');
const row = (page: Page, name: string) => page.locator('.books-rows').getByRole('button', { name: new RegExp('^' + name) });
const sentRoom = (sent: Sent) => JSON.parse(sent.changes.find(({ file }) => file === 'work.json')!.text!) as { cards: string[]; lead: string; sections: { id: string; name: string; projects: string[]; courses: object[] }[] };
const choose = async (page: Page, button: string, file: Parameters<Awaited<ReturnType<Page['waitForEvent']>>['setFiles']>[0], within = page.locator('.room-in')) => { const chooser = page.waitForEvent('filechooser'); await within.getByRole('button', { name: button, exact: true }).first().click(); await (await chooser).setFiles(file); };

test('a project comes from GitHub with its README, its picture and its dates, and is published', async ({ page }) => {
  const server = await desk(page);
  await expect(page.getByText('The same as online.')).toBeVisible();
  await page.getByRole('button', { name: 'Add a project' }).click();
  const add = page.getByRole('dialog', { name: 'Add a project' });
  // One that is on the page is opened, not added twice.
  await expect(add.getByRole('button', { name: /alpha.*On the page/ })).toBeVisible();
  await add.getByLabel('Into the section').selectOption('Machines');
  await add.getByRole('button', { name: /new-thing/ }).click();
  await expect(page.getByText('Not online yet: added New Thing; arranged the room.')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('New Thing');
  await expect(page.getByRole('combobox', { name: 'Section' })).toHaveValue('two');
  await expect(page.getByLabel('Its page')).toHaveValue(/^It draws things[\s\S]*!\[The screen\]\(\/work\/new-thing\/screen-[0-9a-f]{6}\.webp\)\n$/);
  // In the room itself: its row, then its page with the picture that no site has yet.
  const room = page.frameLocator('iframe');
  await expect(room.locator('#two h3')).toHaveText(['New Thing', 'Gamma']);
  await page.getByRole('button', { name: 'Its page', exact: true }).click();
  await expect(room.locator('.product h1')).toHaveText('New Thing');
  await expect(room.locator('.product-text img')).toHaveAttribute('src', /^blob:/);
  expect(await room.locator('.product-text img').evaluate(async (img: HTMLImageElement) => { await img.decode(); return img.naturalWidth; })).toBe(180);
  await publish(page).click();
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  const [sent] = server.sent;
  expect(sent.changes.map(({ file, was }) => [file, was === null]).sort()).toEqual([['projects/new-thing.json', true], ['projects/new-thing.md', true], ['work.json', false]]);
  expect(JSON.parse(sent.changes.find(({ file }) => file.endsWith('new-thing.json'))!.text!)).toEqual({ name: 'New Thing', line: 'Draws things.', tech: ['Rust'], source: 'https://github.com/HsHs-dev/new-thing', live: 'https://thing.example/', commits: 7, first: '2026-03-01', last: '2026-04-01', readme: true });
  expect(sentRoom(sent).sections[1].projects).toEqual(['new-thing', 'gamma']);
  expect([server.pictures.length, sent.pictures.length]).toEqual([1, 1]);
  // Until the site is built again it does not have the picture: the desk still shows its own.
  await page.reload();
  await row(page, 'New Thing').click();
  await page.getByRole('button', { name: 'Its page', exact: true }).click();
  await expect(room.locator('.product-text img')).toHaveAttribute('src', /^blob:/);
});

test('projects move by hand and by key, within a section and into another; a search finds them', async ({ page }) => {
  const server = await desk(page);
  await expect(names(page)).toHaveText(['Alpha', 'Beta', 'Gamma']);
  await page.getByRole('button', { name: 'Move Alpha' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(names(page)).toHaveText(['Beta', 'Alpha', 'Gamma']);
  // Past the next heading: it is in that section now.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.books-rows > li')).toHaveText([/Screens/, /Beta/, /Machines/, /Alpha/, /Gamma/, /Empty/]);
  const handle = (await page.getByRole('button', { name: 'Move Beta' }).boundingBox())!, empty = (await page.locator('.project-section', { hasText: 'Empty' }).boundingBox())!;
  await page.mouse.move(handle.x + 20, handle.y + 30); await page.mouse.down(); await page.mouse.move(handle.x + 20, empty.y + empty.height + 40, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('.books-rows > li')).toHaveText([/Screens/, /Machines/, /Alpha/, /Gamma/, /Empty/, /Beta/]);
  await page.getByLabel('Find a project').fill('gam');
  await expect(names(page)).toHaveText(['Gamma']);
  await expect(page.getByRole('button', { name: /^Move/ })).toHaveCount(0);
  await page.getByLabel('Find a project').fill('');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(sentRoom(server.sent[0]).sections.map(({ projects }) => projects)).toEqual([[], ['alpha', 'gamma'], ['beta']]);
  expect(server.sent[0].changes).toHaveLength(1);
});

test('a project is written: its words, its icon, its card, a picture and a drawing on its page; the old picture goes', async ({ page }) => {
  const server = await desk(page), room = page.frameLocator('iframe');
  await row(page, 'Alpha').click();
  await page.getByLabel('What it is, in a line').fill('It is the first.');
  await page.getByLabel('Written in').fill('C, Assembly,');
  await choose(page, 'Use a picture', 'public/apple-touch-icon.png');
  await expect(room.locator('.card svg image')).toHaveAttribute('href', /^blob:/);
  // Or one made here: a colour, a letter or an emoji, and a line drawn over them.
  await page.getByRole('button', { name: 'Make one' }).click();
  const pad = page.getByRole('dialog', { name: 'Make an icon' });
  await expect(pad.getByLabel('A letter, two, or an emoji')).toHaveValue('A');
  await pad.getByLabel('Behind it').fill('#cc3344');
  await pad.getByLabel('A letter, two, or an emoji').fill('Al');
  const sheet = (await pad.locator('canvas').boundingBox())!;
  await page.mouse.move(sheet.x + 30, sheet.y + sheet.height - 40); await page.mouse.down(); await page.mouse.move(sheet.x + sheet.width - 30, sheet.y + sheet.height - 40, { steps: 5 }); await page.mouse.up();
  expect(await pad.evaluate((el) => el.getBoundingClientRect().bottom - el.querySelector('footer')!.getBoundingClientRect().bottom)).toBeLessThan(40);
  await pad.getByRole('button', { name: 'Use it' }).click();
  await expect(pad).toHaveCount(0);
  const colour = () => room.locator('.card svg image').evaluate(async (el) => { const image = new Image(); image.src = el.getAttribute('href')!; await image.decode(); const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!; c.drawImage(image, 0, 0); return [...c.getImageData(4, 4, 1, 1).data.slice(0, 3)]; });
  await expect(async () => { for (const [i, value] of (await colour()).entries()) expect(Math.abs(value - [204, 51, 68][i])).toBeLessThan(12); }).toPass();
  await page.getByLabel('What the card shows').selectOption('A turning triangle');
  const words = page.getByLabel('Its page');
  await words.fill('About Alpha.');
  await expect(room.locator('.product h1')).toHaveText('Alpha');
  await choose(page, 'Picture', 'public/apple-touch-icon.png');
  await expect(words).toHaveValue(/^About Alpha\.\n\n!\[\]\(\/work\/alpha\/apple-touch-icon-\w{5}\.webp\)\n\n$/);
  await page.getByLabel('Put in a drawing').selectOption('A Git history');
  await expect(words).toHaveValue(/!\[\]\(figure:history\)\n\n$/);
  await expect(room.locator('.figure--picture img')).toHaveAttribute('src', /^blob:/);
  await expect(room.locator('.figure--history')).toBeVisible();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  const [{ changes, pictures }] = server.sent, now = JSON.parse(changes.find(({ file }) => file.endsWith('.json'))!.text!) as Record<string, unknown>;
  expect(now).toMatchObject({ line: 'It is the first.', tech: ['C', 'Assembly'], card: 'figure:triangle', icon: expect.stringMatching(/^\/work\/alpha\/icon-\w{5}\.webp$/) });
  expect(pictures.map(({ name }) => name).sort()).toEqual([(now.icon as string).slice(6), expect.stringMatching(/^alpha\/apple-touch-icon-/)].sort());
});

test('a page that follows its README is brought up to date; a word of my own makes it mine', async ({ page }) => {
  const server = await desk(page);
  server.details['HsHs-dev/gamma'] = { ...THING, name: 'HsHs-dev/gamma', commits: 5, first: '2026-01-01', last: '2026-05-01', readme: '# Gamma\n\nIt counts things, one after another, forwards and now backwards too, which took a whole afternoon to get right and nobody has asked for it yet.\n' };
  server.details['HsHs-dev/alpha'] = { ...THING, name: 'HsHs-dev/alpha', readme: '# Alpha\n\nNot on the page.\n' };
  await page.getByRole('button', { name: 'Bring all up to date from GitHub' }).click();
  await expect(page.getByText('Something is new in 2 projects. GitHub didn’t answer for Beta')).toBeVisible();
  await row(page, 'Gamma').click();
  await expect(page.getByLabel('Its page')).toHaveValue(/backwards too/);
  await expect(page.getByLabel('Commits')).toHaveValue('5');
  await expect(page.getByText('It is its README on GitHub.')).toBeVisible();
  await page.getByLabel('Its page').press('End');
  await page.getByLabel('Its page').pressSequentially(' Mine.');
  await expect(page.getByText('Its page is your own.')).toBeVisible();
  await row(page, 'Gamma').click(); await row(page, 'Alpha').click();
  await expect(page.getByLabel('Its page')).toHaveValue(/^About Alpha/);
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(JSON.parse(server.files['projects/gamma.json'])).not.toHaveProperty('readme');
  expect(JSON.parse(server.files['projects/alpha.json'])).toMatchObject({ commits: 7, last: '2026-04-01' });
});

test('a project added by hand without a name gets its address from the one it is given', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Add a project' }).click();
  await page.getByRole('button', { name: 'Add one by hand' }).click();
  await choose(page, 'Use a picture', 'public/apple-touch-icon.png');
  await page.getByLabel('Name', { exact: true }).fill('My Shop');
  await page.getByLabel('What it is, in a line').fill('A shop.');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('My Shop');
  await page.getByLabel('What it is, in a line').fill('A shop.');
  await page.getByLabel('Where it runs, if it does').fill('https://shop.example/');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].changes.map(({ file }) => file).sort()).toEqual(['projects/my-shop.json', 'work.json']);
  expect(server.sent[0].pictures[0].name).toMatch(/^my-shop\/icon-/);
});

test('sections, the room’s words, the cards and the CV are changed too', async ({ page }) => {
  const server = await desk(page), room = page.frameLocator('iframe');
  await page.getByRole('button', { name: 'The sections' }).click();
  const sections = page.getByRole('dialog', { name: 'The sections' });
  await sections.getByRole('button', { name: 'Move Machines' }).press('ArrowUp');
  await sections.getByRole('button', { name: /^Machines/ }).click();
  await expect(sections.getByText('Only an empty section can be deleted.')).toBeVisible();
  await sections.getByLabel('Name').fill('Engines');
  await sections.getByRole('button', { name: 'Add a course' }).click();
  await sections.getByLabel('Course 1', { exact: true }).fill('A course');
  await expect(sections.getByText('Engines: a course is a name and a link')).toBeVisible();
  await sections.getByLabel('The link of course 1').fill('https://course.example/');
  await sections.getByRole('button', { name: /^Engines/ }).click();
  await sections.getByRole('button', { name: /^Empty/ }).click();
  await sections.getByRole('button', { name: 'Delete the section' }).click();
  await sections.getByRole('button', { name: 'Done' }).click();
  await expect(room.locator('.group h2')).toHaveText(['Engines', 'Screens']);
  await row(page, 'Gamma').click();
  await page.getByLabel('On one of the large cards').check();
  await row(page, 'Gamma').click();
  await page.getByRole('button', { name: 'The page itself' }).click();
  const words = page.getByRole('dialog', { name: 'The page itself' });
  await words.getByLabel('Under the title').fill('Everything I made.');
  await words.getByRole('button', { name: 'Move Gamma' }).press('ArrowUp');
  await choose(page, 'Replace the PDF', { name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not one') }, words);
  await expect(page.getByText('A CV has to be a PDF')).toBeVisible();
  await choose(page, 'Replace the PDF', { name: 'cv.pdf', mimeType: 'application/pdf', buffer: readFileSync('public/cv.pdf') }, words);
  await expect(words.getByText('A new one is waiting to be published.')).toBeVisible();
  await words.getByRole('button', { name: 'Done' }).click();
  await expect(room.locator('.card h2')).toHaveText(['Gamma', 'Alpha']);
  await expect(page.getByText('Not online yet: arranged the room; a new CV.')).toBeVisible();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  const [sent] = server.sent, its = sentRoom(sent);
  expect([its.lead, its.cards, its.sections.map(({ id, name }) => id + ' ' + name)]).toEqual(['Everything I made.', ['gamma', 'alpha'], ['two Engines', 'one Screens']]);
  expect(sent.pictures.map(({ name }) => name)).toEqual(['cv.pdf']);
  expect(Buffer.from(server.pictures[0], 'base64').equals(readFileSync('public/cv.pdf'))).toBe(true);
});

test('a new CV is read before it is taken: what its page gains and loses, how it looks, and why one can’t be it', async ({ page, browser }) => {
  // PDFs as a word processor makes them.
  const printer = await browser.newPage(), pdf = async (body: string) => { await printer.setContent(`<style>body{font:11px Arial}h1{font-size:24px}h2{font-size:14px;font-weight:700}p,li{margin:2px 0}</style>${body}`); return printer.pdf({ format: 'A4' }); };
  const pick = (name: string, buffer: Buffer) => choose(page, /PDF$/, { name, mimeType: 'application/pdf', buffer }, words);
  await desk(page);
  await page.getByRole('button', { name: 'The page itself' }).click();
  const words = page.getByRole('dialog', { name: 'The page itself' }), check = words.locator('.cv-check'), wait = { timeout: 20_000 };
  // One without text, and one without headings, would stop the site from being built: not taken.
  await pick('scan.pdf', await pdf('<svg width="200" height="200"><circle cx="90" cy="90" r="80"/></svg>'));
  await expect(words.getByRole('alert')).toContainText('“scan.pdf” can’t be the CV: there is no text in it', wait);
  await pick('letter.pdf', await pdf('<h1>Hassan</h1><p>Dear reader,</p><p>one</p><p>two</p><p>three</p>'));
  await expect(words.getByRole('alert')).toContainText('its sections were not found', wait);
  await expect(words.getByText('A new one is waiting')).toHaveCount(0);
  // The same again: nothing is different.
  await pick('same.pdf', readFileSync('public/cv.pdf'));
  await expect(check).toContainText('The page can be made from it. As before,', wait);
  await expect(words.getByRole('alert')).toHaveCount(0);
  // Another: some proofs are gone, one is new, a project is a stranger, and a telephone number would show.
  await pick('new.pdf', await pdf('<h1>Hassan Siddig Mahmoud</h1><p>Saudi Arabia (UTC+3) | +966 50 123 4567</p><p>Words of an ordinary size, so that there are many of them.</p><h2>Projects</h2><p><b>Unknown Thing</b> | C<span style="float:right">Mar 2026</span></p><ul><li>Made with the Web Audio API sound of nine notes.</li><li>It is a finite state machine.</li></ul><h2>Skills</h2><p><b>Languages:</b> C</p><p><b>UI Design:</b> Typography</p><p>More words of an ordinary size.</p><p>And more.</p>'));
  await expect(check).toContainText('on the one online', wait);
  const part = (name: string) => check.locator('div', { has: page.getByRole('heading', { name }) });
  await expect(part('No longer there')).toContainText('“SHA-1 blobs”');
  await expect(part('No longer there')).not.toContainText('finite state machine');
  await expect(part('New').getByRole('listitem')).toHaveText(['C']);
  await expect(part('Projects that Work')).toContainText('Unknown Thing');
  await expect(check).toContainText('A telephone number would be on the page: +966 50 123 4567.');
  // Its page, awake, before it is online; and back to the room.
  await words.getByRole('button', { name: 'Look at the new page' }).click();
  const room = page.frameLocator('iframe');
  await expect(room.locator('.cv-page h1')).toHaveText(/Hassan Siddig Mahmoud/);
  await room.locator('.cv-mark', { hasText: 'finite state machine' }).click();
  await expect(room.locator('.cv-proof h2')).toHaveText('Four states');
  await page.getByRole('button', { name: 'In the room', exact: true }).click();
  await expect(room.locator('.apps').first()).toBeVisible();
  await expect(page.getByText('Not online yet: a new CV.')).toBeVisible();
});

test('a project is deleted and comes back; an older version too, with a picture that was gone', async ({ page }) => {
  const server = await desk(page);
  await row(page, 'Alpha').click();
  await page.getByRole('button', { name: 'Delete the project' }).click();
  await expect(names(page)).toHaveText(['Beta', 'Gamma']);
  await expect(page.getByText('Deleted, still online until you publish')).toBeVisible();
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(names(page)).toHaveText(['Alpha', 'Beta', 'Gamma']);
  await expect(page.getByText('The same as online.')).toBeVisible();
  await row(page, 'Alpha').click();
  await page.getByRole('button', { name: 'Older versions' }).click();
  await page.getByRole('button', { name: 'Put it in the form' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Alpha, once');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].pictures.map(({ name, sha }) => [name, !!sha])).toEqual([['alpha/old.png', true]]);
  await row(page, 'Alpha, once').click(); await row(page, 'Alpha, once').click();
  await page.getByRole('button', { name: 'Delete the project' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(names(page)).toHaveText(['Alpha, once', 'Beta', 'Gamma']);
});

for (const theme of ['light', 'dark'] as const) test(`the desk can be used by everybody, by ${theme === 'dark' ? 'night' : 'day'} and on a phone`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: theme });
  await page.setViewportSize({ width: 390, height: 844 });
  await desk(page);
  await row(page, 'Alpha').click();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await wide()).toBeLessThanOrEqual(0);
  const look = async () => expect((await new AxeBuilder({ page }).exclude('iframe').analyze()).violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html.slice(0, 120))])).toEqual([]);
  await look();
  await row(page, 'Alpha').click();
  for (const name of ['The sections', 'The page itself', 'Add a project']) {
    await page.getByRole('button', { name, exact: true }).click();
    const dialog = page.getByRole('dialog', { name });
    if (name === 'The sections') await dialog.getByRole('button', { name: /^Screens/ }).click();
    if (name === 'Add a project') await expect(dialog.getByRole('button', { name: /new-thing/ })).toBeVisible();
    await look();
    expect(await dialog.evaluate((el) => { const box = el.querySelector('.draw-in')!; return box.scrollWidth - box.clientWidth; }), name).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: /^(Done|Close)$/ }).click();
  }
});
