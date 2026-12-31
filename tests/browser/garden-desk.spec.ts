import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// The Garden, written and arranged from the back office (src/site/admin/GardenRoom.tsx), over a made-up server.
type Sent = { changes: { file: string; was: string | null; text: string | null }[]; pictures: { name: string; sha: string | null }[] };
const git = (text: string) => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const note = (title: string, more = '', words = 'Words.') => `---\ntitle: ${title}\nkind: note\n${more}planted: 2026-12-01\n---\n\n${words}\n`;
/** A made-up garden: what is planted in the real one, or done to it, cannot break this. */
const garden = () => ({
  'garden.json': JSON.stringify({
    eyebrow: 'Thoughts', title: 'The Garden', lead: 'Notes.', now: { updated: '2026-12-01', reading: '', items: [{ label: 'Building', text: 'A thing' }] },
    stages: [['seedling', 'Seedling', 'Seedlings', 'sprout', 'dashed'], ['budding', 'Budding', 'Budding', 'bud', 'soft'], ['evergreen', 'Evergreen', 'Evergreens', 'tree', 'full']].map(([id, name, many, plant, ink]) => ({ id, name, many, words: 'It is ' + id, plant, ink })),
    kinds: [{ id: 'essay', name: 'Essay', many: 'Essays' }, { id: 'note', name: 'Note', many: 'Notes' }], topics: [{ id: 'making', name: 'Making' }], stamps: [], sections: [{ id: 'all', name: 'Recently tended', look: 'list' }],
    words: { sure: 'How sure I am', inside: 'In this note', grown: 'How it has grown', stages: 'Growth stages', links: 'Notes that link here', rooted: 'Rooted.', alone: 'Alone.', empty: 'Empty.', drawing: 'a drawing is coming' },
  }, null, 2) + '\n',
  'garden/fern.md': note('Fern', 'stage: seedling\ntopics: [Making]\n', 'Ferns like shade.'), 'garden/moss.md': note('Moss', 'stage: evergreen\n', 'Like [[Fern]].'),
} as Record<string, string>);
async function desk(page: Page, files = garden()) {
  const server = { files, sent: [] as Sent[] };
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00'));
  await page.addInitScript(() => localStorage.setItem('hds-desk-room', 'garden'));
  await page.route('**/built.json', (route) => route.fulfill({ json: { commit: 'before' } }));
  await page.route('**/api/guestbook/admin/**', async (route) => {
    const url = new URL(route.request().url()), path = url.pathname.replace('/api/guestbook/admin/', '');
    if (path === 'rooms/garden/picture') return route.fulfill({ json: { sha: createHash('sha1').update((route.request().postDataJSON() as { data: string }).data).digest('hex') } });
    if (path === 'rooms/garden' && route.request().method() === 'POST') {
      const sent = route.request().postDataJSON() as Sent;
      if (sent.changes.some(({ file, was }) => (server.files[file] ? git(server.files[file]) : null) !== was)) return route.fulfill({ status: 409, json: { error: 'changed' } });
      for (const { file, text } of sent.changes) if (text === null) delete server.files[file]; else server.files[file] = text;
      server.sent.push(sent);
      return route.fulfill({ json: { commit: 'c'.repeat(40) } });
    }
    if (path === 'rooms/garden') return route.fulfill({ json: { files: Object.fromEntries(Object.entries(server.files).map(([file, text]) => [file, git(text)])) } });
    if (path === 'rooms/garden/file') return route.fulfill({ json: { text: server.files[url.searchParams.get('name')!] } });
    if (path === 'rooms/garden/versions') return route.fulfill({ json: url.searchParams.get('at') ? { text: note('Fern, once', 'stage: seedling\n', 'Older words.'), words: null, pictures: {} } : { versions: [{ id: 'a'.repeat(40), at: Date.now(), words: 'Garden: changed Fern' }, { id: 'b'.repeat(40), at: 1, words: 'First' }] } });
    return route.fulfill({ json: { messages: [], canSend: false, pages: [], total: 0, reports: [], log: [] } });
  });
  await page.goto('/admin#rooms');
  await expect(page.getByRole('button', { name: 'Plant a note' })).toBeVisible();
  return server;
}
const publish = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });
const names = (page: Page) => page.locator('.books-rows .books-name b');
const row = (page: Page, name: string) => page.locator('.books-rows').getByRole('button', { name: new RegExp(name) });
const words = (page: Page) => page.getByLabel('The note', { exact: true });
const room = (page: Page) => page.frameLocator('iframe');
const sentRoom = (sent: Sent) => JSON.parse(sent.changes.find(({ file }) => file === 'garden.json')!.text!) as { title: string; now: { updated: string; items: object[] }; stages: { id: string; name: string; plant: string }[]; stamps: object[]; topics: object[]; sections: { id: string; look: string; notes?: string[]; of?: object }[] };

test('a note is planted and written, with a pasted picture and a drawing, a topic and links, and is published', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Plant a note' }).click();
  const plant = page.getByRole('dialog', { name: 'Plant a note' });
  await plant.getByLabel('What is it called?').fill('التشخيص: a new idea');
  await plant.getByLabel('What kind of note').selectOption('essay');
  await plant.getByRole('button', { name: 'Plant it' }).click();
  await expect(page.getByText('Not online yet: added التشخيص: a new idea.')).toBeVisible();
  await words(page).fill('It begins here.');
  // Ctrl B makes the chosen words bold, as everywhere.
  await words(page).selectText(); await page.keyboard.press('Control+b');
  await expect(words(page)).toHaveValue('**It begins here.**');
  await words(page).evaluate(async (box, data) => {
    const file = new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], 'My Shot.png', { type: 'image/png' }), clipboardData = new DataTransfer();
    clipboardData.items.add(file);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, readFileSync('public/apple-touch-icon.png').toString('base64'));
  await expect(words(page)).toHaveValue(/\n\n!\[\]\(\/garden\/images\/altshkhys\/my-shot-\w{5}\.webp\)\n\n$/);
  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  const pad = page.getByRole('dialog', { name: 'Draw for the note' }), sheet = (await pad.locator('canvas').boundingBox())!;
  expect(Math.abs(sheet.width / sheet.height - 1.6)).toBeLessThan(0.02);
  await page.mouse.move(sheet.x + 60, sheet.y + 60); await page.mouse.down(); await page.mouse.move(sheet.x + 260, sheet.y + 160, { steps: 5 }); await page.mouse.up();
  await pad.getByRole('button', { name: 'Use it' }).click();
  await expect(words(page)).toHaveValue(/!\[\]\(\/garden\/images\/altshkhys\/drawing-\w{5}\.webp\)\n\n$/);
  await page.getByLabel('Link to a note or a book').selectOption('Fern');
  await page.getByLabel('A new topic').fill('Medicine'); await page.keyboard.press('Enter');
  // The page itself, beside it.
  await expect(room(page).locator('.garden-note h1')).toHaveText('التشخيص: a new idea');
  await expect(room(page).locator('.garden-prose strong')).toHaveText('It begins here.');
  await expect(room(page).locator('.garden-prose img')).toHaveCount(2);
  await expect(room(page).locator('.garden-prose img').first()).toHaveAttribute('src', /^blob:/);
  await expect(room(page).locator('.garden-note-tags')).toContainText('Medicine');
  await expect(room(page).locator('.garden-prose .wiki-link')).toHaveText('Fern');
  await publish(page).click();
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  const [sent] = server.sent;
  expect(sent.changes.map(({ file }) => file).sort()).toEqual(['garden.json', 'garden/altshkhys.md']);
  expect(sent.changes.find(({ file }) => file.endsWith('.md'))!.text).toMatch(/^---\ntitle: التشخيص: a new idea\nkind: essay\nstage: seedling\ntopics: \[Medicine\]\nplanted: 2026-12-24\n---\n\n\*\*It begins/);
  expect(sentRoom(sent).topics).toEqual([{ id: 'making', name: 'Making' }, { id: 'medicine', name: 'Medicine' }]);
  expect(sent.pictures).toHaveLength(2);
});

test('a note grows into another phase, which is written down; a stamp is made and pressed on it', async ({ page }) => {
  const server = await desk(page);
  await row(page, 'Fern').click();
  await page.locator('.note-phases').getByRole('button', { name: 'Evergreen' }).click();
  await page.locator('.note-phases').getByRole('button', { name: 'Budding' }).click();
  await expect(page.getByLabel('What changed in step 1')).toHaveValue('Now budding');
  await expect(page.getByLabel('What changed in step 2')).toHaveCount(0);
  await page.getByLabel('What changed', { exact: true }).fill('Added the shade'); await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Make the first stamp' }).click();
  const stamps = page.getByRole('dialog', { name: 'The stamps' });
  await stamps.getByRole('button', { name: 'Make a stamp' }).click();
  await stamps.getByLabel('Its words').fill('Exam week');
  await stamps.getByLabel('An emoji over them').fill('🔥');
  await stamps.getByRole('button', { name: 'Seal' }).click();
  await stamps.getByRole('button', { name: 'Done' }).click();
  await page.locator('.note-chips').getByRole('button', { name: 'Exam week' }).click();
  await expect(room(page).locator('.rubber--seal')).toHaveText('🔥Exam week');
  await expect(room(page).locator('.stage-key [aria-current]')).toContainText('Budding');
  await expect(room(page).locator('.garden-growth li')).toHaveCount(3);
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.files['garden/fern.md']).toBe(note('Fern', 'stage: budding\ntopics: [Making]\nstamps: [exam-week]\n', 'Ferns like shade.').replace('planted: 2026-12-01\n', 'planted: 2026-12-01\ngrew:\n  - 2026-12-24: Added the shade\n  - 2026-12-24 budding: Now budding\n'));
  expect(sentRoom(server.sent[0]).stamps).toEqual([{ id: 'exam-week', words: 'Exam week', colour: '#b3372c', shape: 'seal', mark: '🔥' }]);
});

test('phases and sections are added, arranged and seen in the room; what is in use cannot be deleted', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Phases', exact: true }).click();
  const phases = page.getByRole('dialog', { name: 'The phases' });
  await phases.getByRole('button', { name: /^Evergreen/ }).click();
  await expect(phases.getByText('Notes are in it.')).toBeVisible();
  await phases.getByRole('button', { name: 'Add a phase' }).click();
  await phases.getByLabel('Name', { exact: true }).fill('Flowering');
  await expect(phases.getByLabel('Several of them')).toHaveValue('Flowering');
  await phases.getByRole('button', { name: 'Tulip' }).click();
  await phases.getByRole('button', { name: /^Flowering/ }).click();
  await phases.getByRole('button', { name: 'Move Flowering' }).press('ArrowUp');
  await phases.getByRole('button', { name: 'Done' }).click();
  await expect(room(page).getByRole('group', { name: 'Growth stage' }).getByRole('button')).toHaveText(['All stages', 'Seedlings', 'Budding', 'Flowering', 'Evergreens']);
  await page.getByRole('button', { name: 'Sections', exact: true }).click();
  const sections = page.getByRole('dialog', { name: 'The sections' });
  await sections.getByRole('button', { name: 'Add a section' }).click();
  await sections.getByLabel('Its name', { exact: true }).fill('Start here');
  await sections.getByLabel('Add a note').selectOption('Moss'); await sections.getByLabel('Add a note').selectOption('Fern');
  await sections.getByRole('button', { name: 'Move Fern' }).press('ArrowUp');
  await sections.getByLabel('How its notes look').selectOption('Pots on a shelf');
  await sections.getByRole('button', { name: /^Start here/ }).click();
  await sections.getByRole('button', { name: 'Move Start here' }).press('ArrowUp');
  await sections.getByRole('button', { name: 'Add a section' }).click();
  await sections.getByLabel('Its name', { exact: true }).fill('Old ones');
  await sections.getByRole('button', { name: 'All that fit' }).click();
  await sections.getByLabel('Phase').selectOption('Evergreen');
  await sections.getByRole('button', { name: 'Done' }).click();
  await expect(room(page).locator('.garden h2')).toHaveText(['Start here', 'Recently tended', 'Old ones']);
  await expect(room(page).locator('.garden-shelf-title')).toHaveText(['Fern', 'Moss']);
  await expect(room(page).locator('.garden-card-title')).toHaveText('Moss');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  const its = sentRoom(server.sent[0]);
  expect(its.stages.map(({ id, plant }) => id + ' ' + plant)).toEqual(['seedling sprout', 'budding bud', 'flowering tulip', 'evergreen tree']);
  expect(its.sections).toEqual([{ id: 'start-here', name: 'Start here', look: 'shelf', notes: ['fern', 'moss'] }, { id: 'all', name: 'Recently tended', look: 'list' }, { id: 'old-ones', name: 'Old ones', look: 'cards', of: { stage: 'evergreen' } }]);
});

test('an unfinished note stays here while the others go online; Markdown files are opened, and an address changed', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Plant a note' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open Markdown files' }).click();
  await (await chooser).setFiles([{ name: 'one.md', mimeType: 'text/markdown', buffer: Buffer.from('# From a file\n\nIts words.\n') }, { name: 'two.md', mimeType: 'text/markdown', buffer: Buffer.from('---\ntitle: With a header\ntags: [x]\nstage: budding\ndate: 2026-01-01\n---\nMore.\n') }]);
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('With a header');
  await page.getByText('Its link: the address').click();
  await page.getByLabel(/^Its address/).fill('my own address'); await page.keyboard.press('Tab');
  await page.getByLabel('Not ready: keep it here when I publish').check();
  await expect(page.getByText('One is kept back.')).toBeVisible();
  await expect(row(page, 'With a header').locator('em')).toHaveText('Kept back');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].changes.map(({ file }) => file)).toEqual(['garden/from-a-file.md']);
  await page.reload();
  await expect(row(page, 'With a header').locator('em')).toHaveText('Kept back');
  await row(page, 'With a header').click();
  await expect(page.getByLabel('Not ready: keep it here when I publish')).toBeChecked();
  await page.getByLabel('Not ready: keep it here when I publish').uncheck();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(2);
  expect(server.files['garden/my-own-address.md']).toBe('---\ntitle: With a header\nkind: essay\nstage: budding\nplanted: 2026-12-24\n---\n\nMore.\n');
});

test('a note gets a header, its own preview, a colour and paper; it is deleted and comes back; an older version too', async ({ page }) => {
  const server = await desk(page);
  await row(page, 'Fern').click();
  const drawing = page.locator('fieldset', { has: page.getByText('Its drawing', { exact: true }) }), give = async (within: typeof drawing) => { const chooser = page.waitForEvent('filechooser'); await within.getByRole('button', { name: 'Use a picture' }).click(); await (await chooser).setFiles('public/apple-touch-icon.png'); };
  await give(drawing);
  await expect(room(page).locator('.garden-note-cover img')).toHaveAttribute('src', /^blob:/);
  await page.getByText('Its link: the address').click();
  await give(page.locator('.note-more'));
  expect(await page.locator('.note-more img').evaluate(async (img: HTMLImageElement) => { await img.decode(); return [img.naturalWidth, img.naturalHeight]; })).toEqual([1200, 630]);
  await page.getByRole('button', { name: 'Ruled' }).click();
  await page.getByLabel('A colour of its own').fill('#7a4fd8');
  await expect(room(page).locator('.garden-note')).toHaveAttribute('data-paper', 'ruled');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.files['garden/fern.md']).toMatch(/\ncover: \/garden\/covers\/fern--\w{5}\.webp\npreview: \/garden\/previews\/fern--\w{5}\.jpg\ncolour: #7a4fd8\npaper: ruled\n---/);
  expect(server.sent[0].pictures.map(({ name }) => name.split('/')[0]).sort()).toEqual(['covers', 'previews']);
  await page.getByRole('button', { name: 'Delete the note' }).click();
  await expect(page.getByText('“Fern” is deleted. Another note links to it')).toBeVisible();
  await expect(names(page)).toHaveText(['Moss']);
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await row(page, 'Fern').click();
  await page.getByRole('button', { name: 'Older versions' }).click();
  await page.getByRole('button', { name: 'Put it in the form' }).click();
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Fern, once');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(2);
  // Its header and its preview left the note, so they go too.
  expect(server.sent[1].pictures.every(({ sha }) => sha === null)).toBe(true);
  expect(server.sent[1].pictures).toHaveLength(2);
});

test('a note that began without a title gets its address from the one it is given', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Plant a note' }).click();
  await page.getByRole('button', { name: 'Plant it' }).click();
  await words(page).fill('Words before the title.');
  await expect(publish(page)).toBeDisabled();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Found its name');
  await page.getByLabel(/^In a line/).fill('And a line.');
  await expect(page.getByLabel(/^In a line/)).toHaveValue('And a line.');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].changes.map(({ file }) => file)).toEqual(['garden/found-its-name.md']);
  expect(server.files['garden/found-its-name.md']).toContain('summary: And a line.');
});

test('the page’s words, the Now card, the kinds and the topics are changed too', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'The page itself' }).click();
  const words = page.getByRole('dialog', { name: 'The page itself' });
  await words.getByLabel('The title', { exact: true }).fill('My Garden');
  await words.getByRole('button', { name: 'Add a line' }).click();
  await words.getByLabel('Line 2, before it').fill('Learning'); 
  await expect(words.getByText('Every line of the Now card needs')).toBeVisible();
  await words.getByLabel('Line 2', { exact: true }).fill('Drawing');
  await words.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Kinds and topics' }).click();
  const kinds = page.getByRole('dialog', { name: 'Kinds and topics' });
  await kinds.getByRole('button', { name: 'Add a kind' }).click();
  await kinds.getByLabel('Name', { exact: true }).fill('Recipe');
  await expect(kinds.getByLabel('Several of them')).toHaveValue('Recipes');
  await kinds.getByRole('button', { name: /^Making/ }).click();
  await kinds.getByLabel('What its page says').fill('Things made by hand.');
  await kinds.getByRole('button', { name: 'Done' }).click();
  await expect(room(page).locator('.garden h1')).toHaveText('My Garden');
  await expect(room(page).getByRole('button', { name: 'Recipes' })).toBeVisible();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  const its = sentRoom(server.sent[0]);
  expect([its.title, its.now, its.topics]).toEqual(['My Garden', { updated: '2026-12-24', reading: '', items: [{ label: 'Building', text: 'A thing' }, { label: 'Learning', text: 'Drawing' }] }, [{ id: 'making', name: 'Making', words: 'Things made by hand.' }]]);
});

test('the Now page is begun, rewritten later, and what was there before is kept', async ({ page }) => {
  const files = garden(), all = JSON.parse(files['garden.json']) as { now: object };
  all.now = { ...all.now, letters: [{ date: '2026-10-02', text: 'It was autumn.' }], place: 'By the sea' };
  const server = await desk(page, { ...files, 'garden.json': JSON.stringify(all, null, 2) + '\n' });
  await page.getByRole('button', { name: 'The Now page', exact: true }).click();
  const now = page.getByRole('dialog', { name: 'The Now page' });
  await now.getByRole('button', { name: /write a new one/ }).click();
  await expect(now.getByLabel('What you’re doing now')).toHaveValue('It was autumn.');
  await now.getByLabel('What you’re doing now').fill('It is **winter**.');
  await now.getByRole('button', { name: 'Done' }).click();
  await expect(room(page).locator('.garden-prose')).toHaveText('It is winter.');
  await expect(room(page).getByText('By the sea')).toBeVisible();
  await room(page).getByRole('button', { name: '2 October 2026' }).click();
  await expect(room(page).locator('h1')).toHaveText('Then');
  await expect(room(page).locator('.garden-prose')).toHaveText('It was autumn.');
  await room(page).getByRole('button', { name: 'Back to now' }).click();
  await expect(room(page).locator('h1')).toHaveText('Now');
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect((sentRoom(server.sent[0]).now as { letters?: object[] }).letters).toEqual([{ date: '2026-12-24', text: 'It is **winter**.' }, { date: '2026-10-02', text: 'It was autumn.' }]);
});

for (const theme of ['light', 'dark'] as const) test(`the desk and what it makes can be used by everybody, by ${theme === 'dark' ? 'night' : 'day'} and on a phone`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: theme });
  await page.setViewportSize({ width: 390, height: 844 });
  const files = garden(), all = JSON.parse(files['garden.json']) as { stamps: object[]; stages: object[]; sections: object[] };
  all.stamps = ['box', 'oval', 'round', 'seal', 'ticket'].map((shape, i) => ({ id: shape, words: 'A ' + shape, colour: ['#ffee00', '#112233', '#ff0000', '#00aa66', '#ddccff'][i], shape }));
  all.stages.push({ id: 'pale', name: 'Pale', many: 'Pale', words: 'Pale', plant: 'leaf', colour: '#fff0a0', ink: 'full' });
  all.sections.unshift({ id: 'slips', name: 'Slips', look: 'slips', of: {} }, { id: 'shelf', name: 'Shelf', look: 'shelf', of: {} });
  files['garden.json'] = JSON.stringify(all, null, 2) + '\n';
  files['garden/fern.md'] = note('Fern', 'stage: pale\nstamps: [box, oval, round, seal, ticket]\n', '==Marked== and [[Moss]].\n\n> [!Aside]\n> A slip.').replace('planted: 2026-12-01\n', 'planted: 2026-12-01\ncolour: #ffe680\npaper: dotted\n');
  await desk(page, files);
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const look = async (within?: string) => { const axe = new AxeBuilder({ page }); return expect((await (within ? axe.include(within) : axe.exclude('iframe')).analyze()).violations.map(({ id, nodes }) => [id, nodes.map(({ html, any }) => html.slice(0, 120) + ' ' + (any[0]?.message ?? '').slice(0, 160))])).toEqual([]); };
  await row(page, 'Fern').click();
  await page.getByRole('button', { name: 'How to write it' }).first().click();
  expect(await wide()).toBeLessThanOrEqual(0);
  await look();
  for (const name of ['The page itself', 'The Now page', 'Sections', 'Phases', 'Stamps', 'Kinds and topics', 'Plant a note']) {
    await page.getByRole('button', { name, exact: true }).click();
    const dialog = page.locator('dialog[open]');
    if (name !== 'Plant a note' && !name.startsWith('The ')) await dialog.locator('.thing-row').first().click();
    await look();
    expect(await dialog.evaluate((el) => { const box = el.querySelector('.draw-in')!; return box.scrollWidth - box.clientWidth; }), name).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: /^(Done|Close)$/ }).click();
  }
  // What it makes, in the room: whatever colour was chosen, it can be read.
  await page.getByRole('button', { name: 'Look', exact: true }).click();
  await expect(room(page).locator('.garden-note h1')).toHaveText('Fern');
  await look('iframe');
  await page.getByRole('button', { name: 'The Garden', exact: true }).click();
  await expect(room(page).locator('.garden-slips li')).toHaveCount(2);
  await look('iframe');
});

test('a tooltip is written with a button, and opens for a mouse and a key; the contents follow the reading', async ({ page }) => {
  const files = garden(), long = Array(12).fill('Words to read for a while.').join('\n\n');
  files['garden/fern.md'] = note('Fern', 'stage: seedling\n', `A frond unrolls.[*]{Slowly, see [[Moss]].}\n\n## Shade\n\n${long}\n\n### Damp\n\n${long}\n\n## Light\n\n${long}`);
  await desk(page, files);
  await row(page, 'Fern').click();
  const box = page.getByRole('textbox', { name: /^The note/ }).first();
  await box.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(2, 7); });
  // What can be written stands over the box, and what it becomes is the real thing.
  await page.getByRole('button', { name: 'How to write it' }).first().click();
  const help = page.locator('.writing-help');
  await help.getByRole('button', { name: 'these words' }).press('Enter');
  await expect(help.locator('.tip:popover-open')).toHaveText('what pops up');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'How to write it' }).first().click();
  await expect(help).toHaveCount(0);
  await box.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(2, 7); });
  await page.getByRole('button', { name: 'Tooltip' }).click();
  await page.keyboard.type('A leaf of a fern.');
  await expect(box).toHaveValue(/^A \[frond\]\{A leaf of a fern\.\} unrolls/);
  const words = room(page).getByRole('button', { name: 'frond' }), star = room(page).getByRole('button', { name: 'A side note' }), card = room(page).locator('.tip:popover-open');
  await words.hover();
  await expect(card).toHaveText('A leaf of a fern.');
  await star.hover();
  await expect(card).toHaveText('Slowly, see Moss.');
  // It has grown first: Playwright scrolls about for a thing that moves, and the star would leave the mouse.
  await card.evaluate((el) => Promise.all(el.getAnimations().map(({ finished }) => finished)));
  await card.getByRole('link').hover();
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  await words.press('Enter');
  await expect(card).toHaveText('A leaf of a fern.');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  const contents = room(page).getByRole('navigation', { name: 'In this note' });
  await expect(contents.getByRole('link', { includeHidden: true })).toHaveText(['Shade', 'Damp', 'Light']);
  await room(page).locator('.garden-back').evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(contents.locator('[aria-current]')).toHaveCount(0);
  await room(page).locator('#light').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(contents.locator('[aria-current]')).toHaveText('Light');
});

test('icons: in the text, at a title, and at a section', async ({ page }) => {
  await desk(page);
  await row(page, 'Fern').click();
  const box = page.getByRole('textbox', { name: /^The note/ }).first(), picker = page.getByRole('dialog', { name: 'Choose an icon' });
  await box.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(5, 5); });
  await page.getByRole('button', { name: 'Icon', exact: true }).click();
  await picker.getByRole('searchbox', { name: 'Find an icon' }).fill('ladybug');
  await picker.getByRole('button', { name: 'Ladybird' }).click();
  await expect(box).toHaveValue(/^Ferns :ladybird: like shade\.|^Ferns :ladybird:/);
  await expect(room(page).locator('.garden-prose .painting')).toHaveAttribute('style', /ladybird-s\.webp/);
  const title = page.getByRole('group', { name: 'The icon at its title' });
  await title.getByRole('button', { name: 'Choose an icon' }).click();
  await picker.getByRole('button', { name: 'Fern', exact: true }).click();
  await expect(room(page).locator('h1 .painting')).toHaveAttribute('style', /fern-s\.webp/);
  await page.getByRole('button', { name: 'Sections', exact: true }).click();
  const sections = page.getByRole('dialog', { name: 'The sections' });
  await sections.locator('.thing-row').first().click();
  await expect(sections.getByRole('group', { name: 'Its icon' })).toContainText('Watering can');
  await sections.getByRole('button', { name: 'Another icon' }).click();
  await picker.getByRole('button', { name: 'Wheelbarrow' }).click();
  await expect(sections.getByRole('group', { name: 'Its icon' })).toContainText('Wheelbarrow');
  await sections.getByRole('button', { name: 'No icon' }).click();
  await expect(sections.getByRole('group', { name: 'Its icon' })).toContainText('No icon');
  await sections.getByRole('button', { name: 'The usual one' }).click();
  await expect(sections.getByRole('group', { name: 'Its icon' })).toContainText('Watering can');
});
