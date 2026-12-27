import { expect, test, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

const paths = ['/', '/about', '/work', '/library', '/garden', '/contact', '/accessibility', '/colophon'];
// Every project that has a page of its own.
for (const file of readdirSync('content/projects')) if (file.endsWith('.md')) paths.push('/work/' + file.slice(0, -3));
// Every garden note, and each topic once.
const header = (file: string, key: string) => (new RegExp(`^${key}: \\[?(.*?)\\]?$`, 'm').exec(readFileSync('content/garden/' + file, 'utf8'))?.[1] ?? '').split(',').map((t) => t.trim()).filter(Boolean);
const topics = new Set<string>();
for (const file of readdirSync('content/garden').filter((name) => name.endsWith('.md'))) {
  paths.push('/garden/' + file.slice(0, -3));
  for (const name of header(file, 'topics')) topics.add(name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'));
}
for (const topic of topics) paths.push('/garden/topics/' + topic);
// Every book page is the same page: the ones most likely to break it are checked (the longest titles
// and authors, Arabic ones, one with no cover, a square cover), not all hundred of them.
const books = readdirSync('content/books').filter((file) => file.endsWith('.json')).map((file) => ({ slug: file.slice(0, -5), ...JSON.parse(readFileSync('content/books/' + file, 'utf8')) }));
const byLength = (key: 'title' | 'author') => [...books].sort((a, b) => b[key].length - a[key].length).slice(0, 2);
const arabic = books.filter((book) => /[\u0600-\u06FF]/.test(book.title)).sort((a, b) => b.title.length - a.title.length).slice(0, 2);
const odd = [books.find((book) => !book.cover), books.find((book) => book.aspect === 1)].filter((book) => book !== undefined);
for (const book of new Set([...byLength('title'), ...byLength('author'), ...arabic, ...odd])) paths.push('/library/' + book.slug);

test('every page opens directly on phone and desktop without horizontal overflow', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  // (No guest book server runs in tests; WebKit reports its request, cancelled by the next page load, as a page error.)
  page.on('pageerror', (error) => { if (!/api\/guestbook/.test(error.message)) errors.push(error.message); });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [...paths, '/missing']) {
      await page.goto(path);
      await expect(page.locator('main:not([hidden]) h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' at ' + width).toBe(true);
      // No navigation bar: the home key bottom left everywhere, and in every room its little door back.
      await expect(page.locator('.sound-toggle')).toBeVisible();
      await expect(page.locator('.room-exit')).toHaveCount(path === '/' ? 0 : 1);
    }
  }
  expect(errors).toEqual([]);
});

test('the doors lead into each room, and each room\'s little door leads back to the hall', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Hassan’s Digital Space' })).toBeAttached();
  const gallery = page.locator('.hds-gallery');
  await expect(gallery).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  for (const room of ['About', 'Work', 'Library', 'Garden']) {
    await page.locator(`.hds-label[data-door="${room.toLowerCase()}"]`).click();
    await expect(page).toHaveURL(new RegExp('/' + room.toLowerCase() + '$'), { timeout: 30_000 });
    await expect(page.locator('main:not([hidden]) h1')).toBeFocused();
    // Back out through the room's own door: the hall plays the entry backwards, then is ready again.
    await page.getByRole('link', { name: 'Back to the hall' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(gallery).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
    // And history still holds the room.
    await page.goBack();
    await expect(page).toHaveURL(new RegExp('/' + room.toLowerCase() + '$'));
    await page.goForward();
    await expect(gallery).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  }
});

test('the lamp chain in the hall switches the whole house to night, and back', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  const chain = page.getByRole('button', { name: /Pull the lamp chain/ });
  await chain.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(chain).toHaveAttribute('aria-pressed', 'true');
  // It holds across a reload and into every room.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/garden');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The garden keeps its own night: moonlit green.
  expect(await page.locator('.site').evaluate((element) => getComputedStyle(element).getPropertyValue('--page').trim())).toBe('#0c1a1a');
  await page.goto('/');
  await page.getByRole('button', { name: /Pull the lamp chain/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('a room\'s light chain can be drawn down by hand, or pulled from the keyboard', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/garden');
  const chain = page.getByRole('button', { name: /Pull the light chain/ });
  const box = (await chain.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height - 20;
  // A little tug that stops short of the click changes nothing.
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 12, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  // Drawn all the way down, it clicks over.
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 10, y + 90, { steps: 8 });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.mouse.up();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The keyboard: one pull per press.
  await chain.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the clock on the side wall tells the time in Riyadh, and comes down for a closer look', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  const clock = page.getByRole('button', { name: /wall clock, showing my time in Riyadh/ });
  await expect(clock).toBeVisible({ timeout: 60_000 });
  const expected = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', hour: 'numeric' }).format(new Date()).replace(/\s.*/, '');
  await expect(clock).toHaveAttribute('aria-label', new RegExp(`Riyadh: ${expected}:`));
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  await clock.click();
  const view = page.getByRole('dialog', { name: 'My clock' });
  await expect(view).toBeVisible({ timeout: 90_000 });
  await expect(view).toContainText('Time where I am');
  await expect(page.getByRole('button', { name: 'Put the clock back on the wall' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Put the clock back on the wall' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(view).toHaveCount(0, { timeout: 60_000 });
  await expect(clock).toBeFocused();
  // A second look uses the same prepared clock, and opens and closes just the same.
  await clock.click();
  await expect(view).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.clock-view-clock canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'Put the clock back on the wall' }).click();
  await expect(view).toHaveCount(0, { timeout: 60_000 });
});

test('the speaker button says the sound is off until the first touch, and pressing it first turns it on', async ({ page }) => {
  const louder = () => page.evaluate(() => {
    const howls = (window as unknown as { Howler?: { _howls: { _src: string | string[]; _sounds: { _volume: number; _paused: boolean }[] }[] } }).Howler?._howls ?? [];
    return Math.max(0, ...howls.filter((howl) => String(howl._src).includes('breeze')).flatMap((howl) => howl._sounds.filter((one) => !one._paused).map((one) => one._volume)));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Turn sound on' }).click();
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(louder, { timeout: 20_000 }).toBeGreaterThan(0.008);
  // The next press is the mute it always was.
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect.poll(louder).toBe(0);
  // Touched anywhere else first, it shows the sound as on by itself. (Not remembered as muted: that is a new visit.)
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible();
  await page.mouse.click(5, 450);
  await expect(page.getByRole('button', { name: 'Mute sound' })).toBeVisible();
});

test('sound can be muted, and the choice is remembered', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.mouse.click(5, 450);
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Turn sound on' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Turn sound on' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

test('primary links have usable touch target sizes', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.hall-lamp-chain')).toBeVisible({ timeout: 60_000 });
    // Measure once the hall is up and its entrance animations are over (they move things as they settle).
    await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
    await page.waitForTimeout(2000);
    const targets = await page.locator('.hall-sign-links a, .sound-toggle, .hds-label, .hall-lamp-chain').evaluateAll((elements) => elements.map((element) => {
      // To the hundredth of a pixel: a spring settling under the transform leaves float noise (43.999996).
      const box = element.getBoundingClientRect();
      return { width: Math.round(box.width * 100) / 100, height: Math.round(box.height * 100) / 100 };
    }));
    expect(targets.length).toBe(10);
    for (const target of targets) {
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test('work, books, and garden remain browsable as ordinary links', async ({ page }) => {
  await page.goto('/work');
  await page.locator('.apps').getByRole('link', { name: 'Brutal Tomato', exact: true }).click();
  await expect(page.locator('main:not([hidden]) h1')).toHaveText('Brutal Tomato');
  await expect(page.getByRole('link', { name: 'Open', exact: true })).toHaveAttribute('href', 'https://brutal-tomato.netlify.app/');

  await page.goto('/library');
  await page.getByRole('button', { name: /Index/ }).click();
  await page.getByRole('button', { name: /Crime and Punishment/ }).click();
  await expect(page.locator('.library-card h2')).toHaveText('Crime and Punishment');
  await page.getByRole('link', { name: 'Open its page' }).click();
  await expect(page.locator('main:not([hidden]) h1')).toHaveText('Crime and Punishment');
  await expect(page.getByRole('link', { name: /Back to the library/ })).toBeVisible();

  await page.goto('/garden');
  await expect(page.locator('.garden-topics a').first()).toBeVisible();
  const note = page.locator('.garden-list a').first();
  const path = await note.getAttribute('href');
  await note.click();
  await expect(page).toHaveURL(new RegExp(path!.replaceAll('/', '\\/') + '$'));
});

test('share metadata follows internal navigation and browser history', async ({ page }) => {
  await page.goto('/garden');
  const link = page.locator('.garden-list a').first();
  const path = await link.getAttribute('href');
  await link.click();
  const canonical = 'https://hshsdev.pages.dev' + path + '/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await page.goBack();
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://hshsdev.pages.dev/garden/');
});

test('on the shelf every spine is the one that is seen and clicked, and covers are drawn only where they can be seen', async ({ page }) => {
  await page.goto('/library');
  await expect(page.locator('.library-row > li.is-out')).toHaveCount(1);
  // (In Firefox a hidden cover lay over the spines beside it, and the shadow was painted once for each piece it was cut into.)
  // (Once the book has come to rest.)
  const wrong = () => page.evaluate(() => [...document.querySelectorAll('.library-row > li:not(.library-bookend, .library-plant, .is-out) .book3d-spine')].flatMap((spine) => {
    const { left, top, width, height } = spine.getBoundingClientRect(), x = left + width / 2, y = top + height * 0.7;
    const seen = x > 0 && x < innerWidth ? document.elementFromPoint(x, y) : null;
    // Behind the book that is out, that book is met.
    return !seen || seen.closest('.is-out') || seen.closest('li') === spine.closest('li') ? [] : [spine.textContent + ' < ' + seen.outerHTML.slice(0, 60)];
  }));
  await expect.poll(wrong, { timeout: 15_000 }).toEqual([]);
  // The one straight in front of the eye, whose spine is all there is to see.
  const middle = await page.evaluate(() => { const { left, width } = document.querySelector('.library-stage')!.getBoundingClientRect(); return left + width * 0.553; });
  const foot = (await page.locator('.library-board').boundingBox())!.y - 40;
  const title = await page.locator('.library-card h2').textContent();
  await page.mouse.click(middle, foot);
  await expect(page.locator('.library-card h2')).not.toHaveText(title!);
  const drawn = () => page.locator('.library-row .book3d-cover').evaluateAll((covers) => covers.filter((cover) => getComputedStyle(cover).visibility === 'visible').length);
  await expect.poll(drawn).toBeLessThan(10);
  // The first thing in the shelf is its one shadow.
  await expect(page.locator('.library-shelf > :first-child')).toHaveClass('library-shade');
  await expect(page.locator('.library-shade > span')).toHaveCSS('opacity', '1');
});

test('the library draws one book at a time out of its shelf, by scrolling, the keyboard or the index, and filters by shelf', async ({ page }) => {
  await page.goto('/library');
  const title = page.locator('.library-card h2');
  const room = page.locator('.library-heading');
  const first = await title.textContent();
  // The shelf first arrives as plain HTML; the arrow key is pressed again until the page has come alive.
  await expect(async () => {
    await page.keyboard.press('ArrowDown');
    await expect(title).not.toHaveText(first!, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await page.getByRole('button', { name: /Index/ }).click();
  const last = page.locator('.library-index button').last();
  const lastTitle = (await last.locator('.library-index-title').textContent())!;
  await last.click();
  await expect(title).toHaveText(lastTitle, { timeout: 5000 });
  // One shelf at a time: only its books, counted; the same button again shows them all.
  for (const [name, shelf] of [['Read', 'Read'], ['Reading', 'Reading it now'], ['Antilibrary', 'Antilibrary']] as const) {
    const button = page.getByRole('button', { name: new RegExp('^' + name + ' \\d') });
    const total = Number((await button.textContent())!.replace(/\D/g, ''));
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(room).toContainText(name + ' · 01 / ' + String(total).padStart(2, '0'));
    // Only its books stand on the shelf.
    await expect(page.locator('.library-row li:not(.library-bookend):not(.library-plant)')).toHaveCount(total);
    await expect(page.locator('.library-card dd').nth(1)).toHaveText(shelf);
  }
  await page.getByRole('button', { name: /^Antilibrary \d/ }).click();
  await expect(room).not.toContainText('Antilibrary');
  // The book that is out opens its page (from the keyboard: it floats and eases, so a test's click could
  // land on it mid-move).
  await page.locator('.library-row li.is-current .library-book').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/library\/[a-z0-9-]+$/);
});

test('Enter opens the page of the book that is out, wherever on the shelf the focus is', async ({ page }) => {
  await page.goto('/library');
  const out = page.locator('.library-row li.is-current'), slug = async () => (await out.locator('a').getAttribute('href'))!;
  // Straight away, with nothing chosen but by the arrow keys.
  await expect(page.locator('.library-row > li.is-out')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  let to = await slug();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(to + '$'));
  await page.goBack();
  // A book is clicked, then the arrows go on: Enter is for the one that is out now, not for the one clicked.
  await expect(page.locator('.library-row > li.is-out')).toHaveCount(1);
  await page.locator('.library-row > li').nth(8).locator('a').evaluate((link) => { (link as HTMLElement).focus(); (link as HTMLElement).click(); });
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.library-heading')).toContainText('09 /');
  to = await slug();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(to + '$'));
  await page.goBack();
  // On a button Enter is the button's.
  await page.getByRole('button', { name: /^Read \d/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.library-heading')).toContainText('Read · 01');
  await expect(page).toHaveURL(/\/library$/);
});

test('the library shows one category at a time, on every shelf or on one, from its bar or from a book', async ({ page }) => {
  const records = readdirSync('content/books').filter((file) => file.endsWith('.json')).map((file) => JSON.parse(readFileSync('content/books/' + file, 'utf8')) as { group: string; status: string });
  const group = 'Fiction', all = records.filter((book) => book.group === group), waiting = all.filter(({ status }) => status === 'want');
  await page.goto('/library');
  const room = page.locator('.library-heading'), list = page.getByRole('navigation', { name: 'Categories' }), lit = page.locator('.library-row li:not(.library-bookend):not(.library-plant)');
  await expect(async () => { if (!(await list.isVisible())) await page.getByRole('button', { name: 'Category', exact: true }).click(); await expect(list).toBeVisible({ timeout: 500 }); }).toPass();
  await list.getByRole('button', { name: `${group} ${all.length}` }).click();
  await expect(list).toBeHidden();
  await expect(room).toContainText(`${group} · 01 / ${String(all.length).padStart(2, '0')}`);
  await expect(lit).toHaveCount(all.length);
  // On one shelf only; and the category off again, from the book that is out.
  await page.getByRole('button', { name: `Antilibrary ${waiting.length}` }).click();
  await expect(room).toContainText(`Antilibrary · ${group}`);
  await expect(lit).toHaveCount(waiting.length);
  await page.locator('.library-category').click();
  await expect(room).not.toContainText(group);
  await expect(room).toContainText('Antilibrary');
  // A press beside the list closes it, and draws no book out.
  const title = await page.locator('.library-card h2').textContent();
  await page.getByRole('button', { name: 'Category', exact: true }).click();
  await page.mouse.click(1000, 500);
  await expect(list).toBeHidden();
  await expect(page.locator('.library-card h2')).toHaveText(title!);
  // On a phone everything on the bar is in sight.
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 760 });
    expect(await page.locator('.library-views').evaluate((bar) => bar.scrollWidth - bar.clientWidth), String(width)).toBeLessThanOrEqual(0);
  }
});

test('on a phone the shelf slides sideways with the finger, and is thrown; up and down still turn from book to book', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'made-up fingers are Chromium’s');
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }), page = await context.newPage();
  await page.goto('/library');
  const device = await context.newCDPSession(page), number = async () => Number(/(\d+) \//.exec((await page.locator('.library-heading').textContent())!)![1]);
  const finger = async (points: [number, number][], pause = 0) => {
    for (const [i, [x, y]] of points.entries()) { await device.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(16); }
    if (pause) { await page.waitForTimeout(pause); await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: points.at(-1)![0], y: points.at(-1)![1] }] }); }
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const shelf = () => page.locator('.library-row').evaluate((row) => new DOMMatrix(getComputedStyle(row).transform).m41);
  // Up, once the page has come alive.
  await expect(async () => { await finger([[200, 420], [200, 380], [200, 350]]); expect(await number()).toBeGreaterThan(1); }).toPass();
  const line = (from: number, to: number, y = 480): [number, number][] => Array.from({ length: 9 }, (_, i) => [from + ((to - from) * i) / 8, y]);
  // Held, the shelf goes exactly as far as the finger (less the little it takes to tell which way it goes).
  await page.waitForTimeout(900);
  const before = await shelf();
  for (const [i, [x, y]] of line(340, 100).entries()) await device.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
  await expect.poll(async () => Math.round(before - (await shelf()))).toBe(210);
  await page.waitForTimeout(200);
  await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(900);
  expect(await number()).toBeGreaterThan(5);
  // Thrown, it carries on.
  await expect(async () => { const from = await number(); await finger(line(340, 140)); await expect.poll(number, { timeout: 1500 }).toBeGreaterThan(from + 10); }).toPass();
  // Back past the beginning: the first book. A small push from there: the second.
  for (let i = 0; i < 6 && (await number()) > 1; i++) { await finger(line(40, 380)); await page.waitForTimeout(300); }
  expect(await number()).toBe(1);
  await page.waitForTimeout(900);
  await finger([[380, 480], [365, 480], [352, 480]], 200);
  await expect.poll(number).toBeGreaterThan(1);
  // On the book itself, the finger turns the book and leaves the shelf where it is.
  await page.waitForTimeout(900);
  const [now, still] = [await number(), Math.round(await shelf())];
  await finger(line(150, 240, 420), 200);
  const spin = await page.locator('.library-row li.is-current').evaluate((slot) => parseFloat((slot as HTMLElement).style.getPropertyValue('--spin')));
  expect(spin).toBeGreaterThan(20);
  expect([await number(), Math.round(await shelf())]).toEqual([now, still]);
  await context.close();
});

test('a long title keeps its details clear of the books, on a short screen too', async ({ page }) => {
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 881], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/library');
    await expect(page.locator('.library-card h2')).toHaveText(/^The 7 Habits/);
    const [link, shelf] = [(await page.locator('.library-open').boundingBox())!, (await page.locator('.library-row').boundingBox())!];
    expect(link.y + link.height, `${width}x${height}`).toBeLessThanOrEqual(shelf.y);
  }
});

test('the book that is out is turned by hand, thrown, and turned over; the next one comes out facing you', async ({ page }) => {
  await page.goto('/library');
  const slot = page.locator('.library-row li.is-current'), spin = () => slot.evaluate((node) => parseFloat((node as HTMLElement).style.getPropertyValue('--spin') || '0')), over = page.getByRole('button', { name: 'Turn it over' });
  await expect(async () => { await over.click(); await expect.poll(async () => Math.abs(await spin()), { timeout: 1500 }).toBeGreaterThan(179); }).toPass();
  await expect(slot.locator('.book3d-back .book3d-plain')).toBeVisible();
  await over.click();
  await expect.poll(async () => Math.abs(await spin())).toBeLessThan(1);
  const box = (await slot.locator('.book3d-cover').boundingBox())!, [x, y] = [box.x + box.width / 2, box.y + box.height / 2], title = await page.locator('.library-card h2').textContent();
  // Slowly: it stays as it was left. The hand was on its link, but this was no click.
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y, { steps: 8 }); await page.waitForTimeout(200); await page.mouse.up();
  const left = await spin();
  expect(left).toBeGreaterThan(35); expect(left).toBeLessThan(50);
  await page.waitForTimeout(400);
  expect(await spin()).toBeCloseTo(left, 1);
  await expect(page).toHaveURL(/\/library\/?$/);
  // Thrown: it goes on.
  await expect(async () => {
    await page.mouse.move(x - 60, y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(x - 60 + i * 15, y); await page.waitForTimeout(12); }
    await page.mouse.up();
    const thrown = await spin();
    await expect.poll(spin, { timeout: 1500 }).toBeGreaterThan(thrown + 20);
  }).toPass();
  await expect(page.locator('.library-card h2')).toHaveText(title!);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.library-card h2')).not.toHaveText(title!);
  expect(await spin()).toBe(0);
});

test('the library is searched with Ctrl K, in English or Arabic, and the book found comes out', async ({ page }) => {
  await page.goto('/library');
  const search = page.getByRole('dialog', { name: 'Search the library' });
  // (Pressed again until the page has come alive: it is first shown as plain HTML.)
  await expect(async () => {
    if (!(await search.isVisible())) await page.keyboard.press('Control+k');
    await expect(search).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(search.getByRole('combobox')).toBeFocused();
  // An author, a title written with a different form of a letter, and an Arabic title in Latin letters.
  await page.keyboard.type('feynman');
  await expect(search.getByRole('option')).toHaveCount(2);
  await search.getByRole('combobox').fill('العصفوريه');
  await expect(search.getByRole('option')).toHaveText([/العصفورية/]);
  await search.getByRole('combobox').fill('asfwrya');
  await expect(search.getByRole('option')).toHaveText([/العصفورية/]);
  // From another shelf: the search shows all the books again and draws it out.
  await page.keyboard.press('Escape');
  await expect(search).toBeHidden();
  await page.getByRole('button', { name: /^Reading \d/ }).click();
  await page.getByRole('button', { name: 'Search books' }).click();
  await page.keyboard.type('the art of learning');
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(page.locator('.library-card h2')).toHaveText('The Art of Learning');
  await expect(page.locator('.library-heading')).not.toContainText('Reading');
});

test('the garden filters its notes, searches them with Ctrl K, and each note shows its phase, growth and links', async ({ page }) => {
  // (Whatever is planted there now, and whatever the phases are called.)
  const room = JSON.parse(readFileSync('content/garden.json', 'utf8')) as { title: string; words: { grown: string; empty: string }; stages: { id: string; name: string; many: string }[]; kinds: { id: string; many: string }[] };
  const notes = readdirSync('content/garden').map((file) => ({ slug: file.slice(0, -3), title: /^title: (.*)$/m.exec(readFileSync('content/garden/' + file, 'utf8'))![1], stage: header(file, 'stage')[0] ?? room.stages[0].id, kind: header(file, 'kind')[0] ?? 'note' }));
  await page.goto('/garden');
  const rows = page.locator('.garden-list li'), phases = page.getByRole('group', { name: 'Growth stage' }), kinds = page.getByRole('group', { name: 'Kind of note' });
  await phases.getByRole('button', { name: 'All stages' }).click();
  for (const stage of room.stages) {
    await phases.getByRole('button', { name: stage.many }).click();
    await expect(phases.getByRole('button', { name: stage.many })).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(notes.filter((note) => note.stage === stage.id).length);
  }
  const none = room.kinds.find((kind) => !notes.some((note) => note.kind === kind.id));
  if (none) { await phases.getByRole('button', { name: 'All stages' }).click(); await kinds.getByRole('button', { name: none.many }).click(); await expect(page.locator('.garden-empty')).toHaveText(room.words.empty); }
  // Search: Ctrl K (pressed again until the page has come alive), its title, Enter opens the note.
  const search = page.getByRole('dialog', { name: 'Search the garden' }), [note] = notes;
  await expect(async () => {
    if (!(await search.isVisible())) await page.keyboard.press('Control+k');
    await expect(search).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.keyboard.type(note.title);
  await expect(search.getByRole('option').first()).toContainText(note.title);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/garden/${note.slug}$`));
  await expect(page.locator('main:not([hidden]) h1')).toHaveText(note.title);
  await expect(page.locator('.garden-note-tags .stamp')).toContainText(room.stages.find(({ id }) => id === note.stage)!.name);
  await expect(page.locator('.stage-key [aria-current] .stamp')).toHaveText(room.stages.find(({ id }) => id === note.stage)!.name);
  await expect(page.getByLabel(room.words.grown)).toContainText('Planted');
  await page.getByRole('link', { name: '← ' + room.title }).click();
  await expect(page).toHaveURL(/\/garden$/);
});

test('an address with nothing behind it shows the 404 door, says what was meant, and files are not taken for pages', async ({ page }) => {
  await page.goto('/garden/abuot-this-garden');
  await expect(page.getByRole('heading', { level: 1, name: 'This door was never built' })).toBeVisible();
  await expect(page.locator('.lost-lead code')).toHaveText('/garden/abuot-this-garden');
  await page.getByRole('link', { name: /About this garden/ }).click();
  await expect(page).toHaveURL(/\/garden\/about-this-garden$/);
  // Following the Garden: a page with the feed's address; the feed is a file, and its link opens it.
  await page.goto('/garden');
  await page.getByRole('link', { name: 'Follow by RSS' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Follow the Garden' })).toBeVisible();
  await expect(page.locator('.garden-follow-copy code')).toHaveText('https://hshsdev.pages.dev/garden/feed.xml');
  await page.getByRole('link', { name: '/garden/feed.xml' }).click();
  await expect(page).toHaveURL(/\/garden\/feed\.xml$/);
  await expect(page.locator('body')).not.toContainText('This door was never built');
});

test('the colophon is a wall of posters: each room, the typefaces, the colours and the sounds', async ({ page }) => {
  await page.goto('/colophon');
  await expect(page.getByRole('heading', { level: 1, name: 'How this house was made' })).toBeVisible();
  for (const name of ['House record', 'The Hall', 'The Plans', 'About', 'Work', 'The Screen', 'The Red Button', 'Library', 'The Garden', 'The Sounds', 'The Guest Book', 'The Stamps', 'The Letterbox', 'Typefaces', 'Colours', 'Thank you'])
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
  await expect(page.locator('.house-record a')).toHaveAttribute('href', /^https:\/\/github\.com\/HsHs-dev\/personal-website\/commit\/[0-9a-f]{40}$/);
  await expect(page.locator('.poster-type li')).toHaveCount(12);
  await expect(page.getByRole('link', { name: 'Accessibility' })).toHaveAttribute('href', '/accessibility');
});

test('the guest book opens on its directions and rules, and its desk draws, writes and undoes', async ({ page }) => {
  await page.goto('/guestbook');
  await page.getByRole('button', { name: /Open me/ }).click();
  await expect(page.getByRole('heading', { name: 'House rules' })).toBeVisible();
  // Once the cover has swung over (while it swings, its inside is the same page).
  await expect(page.locator('.gb-book.is-open .gb-half--left .gb-page--directions')).toContainText('What you can do');
  await page.getByRole('link', { name: /Sign the book/ }).click();
  await expect(page).toHaveURL(/\/guestbook\/sign\/?$/);
  const stage = (await page.locator('.gbe-stage').boundingBox())!;
  await page.mouse.move(stage.x + 200, stage.y + 200);
  await page.mouse.down();
  await page.mouse.move(stage.x + 320, stage.y + 260, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.gbe-stage canvas[role="img"]')).toHaveAttribute('aria-label', /1 thing/);
  await page.getByRole('button', { name: 'Text (T)' }).click();
  await page.mouse.click(stage.x + 120, stage.y + 120);
  await page.keyboard.type('hello');
  await page.mouse.click(stage.x + 500, stage.y + 400);
  await expect(page.locator('.gbe-stage canvas[role="img"]')).toHaveAttribute('aria-label', /2 things/);
  await page.keyboard.press('Control+z');
  await expect(page.locator('.gbe-stage canvas[role="img"]')).toHaveAttribute('aria-label', /1 thing/);
  // Signing without a name asks for one.
  await page.locator('.gbe-top .gbe-sign').click();
  await expect(page.getByRole('status')).toContainText('Write your name');
});

test('without WebGL the hall is a plain page: every door, the guest book and the rug, nothing off screen or covered', async ({ browser }) => {
  for (const width of [320, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    // No WebGL, as on old graphics drivers or an iPhone in Lockdown Mode.
    await context.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return /webgl/i.test(kind) ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof get;
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.home-room[data-scene="none"]')).toBeAttached({ timeout: 15_000 });
    for (const door of ['about', 'work', 'library', 'garden']) await expect(page.locator(`.hds-label[data-door="${door}"]`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign the guest book' })).toBeVisible();
    const problems = await page.evaluate(() => {
      const out: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('.home-room a, .home-room button')) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        if (b.x < -1 || b.right > innerWidth + 1) out.push('off screen: ' + el.textContent?.trim().slice(0, 24));
        el.scrollIntoView({ block: 'center' });
        const c = el.getBoundingClientRect();
        const top = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2);
        if (top && !el.contains(top) && !top.closest('.sound-toggle, .house-corner')) out.push('covered: ' + el.textContent?.trim().slice(0, 24));
      }
      return out;
    });
    expect(problems, `at ${width}px`).toEqual([]);
    await context.close();
  }
});

test('the hall is there at once, before any script file has loaded, and nothing moves when the 3D takes over', async ({ browser }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1536, height: 730 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto('/');
    const gallery = page.locator('.hds-gallery');
    await expect(page.locator('.home-room[data-picture]')).toBeAttached({ timeout: 20_000 });
    const places = () => page.locator('.hds-label').evaluateAll((labels) => labels.map((l) => [Math.round((l as HTMLElement).offsetLeft), Math.round((l as HTMLElement).offsetTop)]));
    const before = await places();
    // The window is touched again and again while the scene is being built: whatever it measures then must
    // still be the whole hall (it once was a slice of it, and the names went off the screen).
    for (let i = 0; i < 12 && (await gallery.getAttribute('data-status')) !== 'ready'; i++) {
      await page.setViewportSize({ width: viewport.width - (i % 2) * 6, height: viewport.height });
      await page.waitForTimeout(120);
    }
    await page.setViewportSize(viewport);
    await expect(gallery).toHaveAttribute('data-status', 'ready', { timeout: 90_000 });
    await expect(page.locator('.home-room[data-live]')).toBeAttached();
    await expect.poll(places, { timeout: 15_000 }).toEqual(before);
    for (const label of await page.locator('.hds-label').all()) await expect(label).toBeInViewport();
    await expect(page.locator('.hall-picture')).toBeHidden();
    await context.close();
  }
});

test('an address that cannot be read still gets the 404 door', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/colophon');
  await page.evaluate(() => { history.pushState({}, '', '/%FF'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.getByRole('heading', { name: 'This door was never built' })).toBeVisible();
  await expect(page.locator('.lost-lead code')).toHaveText('/%FF');
  expect(errors).toEqual([]);
});

/** Scrolls there once the page's letters have arrived (they move what is under them), and waits until the place is kept. */
async function scrollThere(page: Page, y: number) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(y);
}
test('a page is found where it was left: by Back, by Forward, after a link within it, and after a reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // (no gliding, so a place is a place)
  const place = () => page.evaluate(() => Math.round(scrollY)), to = (y: number) => scrollThere(page, y);
  await page.goto('/colophon');
  await expect(page.locator('main h1')).toBeVisible();
  await to(900);
  await page.evaluate(() => { const link = document.createElement('a'); link.href = '/accessibility'; link.textContent = 'On'; document.body.append(link); link.click(); });
  await expect(page).toHaveURL(/\/accessibility$/);
  await expect.poll(place).toBe(0);
  await to(300);
  await page.goBack();
  await expect(page).toHaveURL(/\/colophon$/);
  await expect.poll(place).toBe(900);
  await page.goForward();
  await expect(page).toHaveURL(/\/accessibility$/);
  await expect.poll(place).toBe(300);
  // A link within the page, and back.
  await page.evaluate(() => { const link = document.createElement('a'); link.href = '#content'; document.body.append(link); link.click(); });
  await expect(page).toHaveURL(/#content$/);
  await expect.poll(place).not.toBe(300);
  await page.goBack();
  await expect(page).toHaveURL(/\/accessibility$/);
  await expect.poll(place).toBe(300);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();
  await expect.poll(place).toBe(300);
  // A link within the page followed at once after scrolling.
  await page.evaluate(() => { scrollTo(0, 420); const link = document.createElement('a'); link.href = '#content'; document.body.append(link); link.click(); });
  await expect(page).toHaveURL(/#content$/);
  await page.waitForTimeout(300);
  await page.goBack();
  await expect.poll(place).toBe(420);
});

test('a page that was never seen has no place to be found at', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The Work room is slow to come, and the visitor goes on somewhere else (scrolling meanwhile).
  let come = () => {};
  const held = new Promise<void>((done) => { come = done; });
  await page.route('**/src/site/work/Work.tsx*', async (r) => { await held; await r.continue(); });
  await page.goto('/colophon');
  await expect(page.locator('main h1')).toBeVisible();
  await scrollThere(page, 900);
  const follow = (href: string) => page.evaluate((to) => { const link = document.createElement('a'); link.href = to; document.body.append(link); link.click(); }, href);
  await follow('/work');
  await page.evaluate(() => scrollBy(0, 40));
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/work$/);
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(940);
  await follow('/accessibility');
  await expect(page.getByRole('heading', { level: 1, name: /access/i })).toBeVisible();
  await page.goBack();
  come();
  await expect(page.getByRole('heading', { name: 'Work', exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('the Work room is found where it was left, also after going to one of its sections', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const place = () => page.evaluate(() => Math.round(scrollY)), to = (y: number) => scrollThere(page, y);
  await page.goto('/work');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link').last().click();
  await expect(page).toHaveURL(/#/);
  await expect.poll(place).toBeGreaterThan(300);
  await page.waitForTimeout(400);
  const section = await place();
  await to(section - 250);
  await page.locator('.work a[href="/work/gitlet"]').first().evaluate((link) => (link as HTMLElement).click());
  await expect(page).toHaveURL(/\/work\/gitlet$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Work', exact: true })).toBeVisible();
  await expect.poll(place).toBe(section - 250);
  // Back at the top, and reloaded: the top.
  await to(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Work', exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  expect(await place()).toBe(0);
  // From elsewhere, its address with a section still opens at the section.
  await page.goto('/accessibility');
  await page.goto('/work#systems');
  await expect.poll(place).toBeGreaterThan(300);
});

test('the CV is found where it was left after changing its view', async ({ page }) => {
  const place = () => page.evaluate(() => Math.round(scrollY));
  await page.goto('/cv?view=pdf');
  await page.getByRole('button', { name: 'Interactive' }).click();
  await expect(page).toHaveURL(/\/cv$/);
  await page.waitForTimeout(300);
  await scrollThere(page, 300);
  await page.reload();
  await expect(page.locator('main h1')).toBeAttached();
  // (Give or take the half pixels.)
  await expect.poll(async () => Math.abs((await place()) - 300)).toBeLessThan(3);
});

test('the antilibrary says what it is, and its card can be put away', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto('/library');
  const card = page.getByRole('complementary', { name: 'What “Antilibrary” means' }), shelf = page.getByRole('button', { name: /^Antilibrary \d/ });
  await expect(card).toHaveCount(0);
  await shelf.click();
  await expect(card).toContainText('haven’t read yet');
  // With room on the wall it stays while the books are looked through.
  await page.keyboard.press('ArrowRight');
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Put the card away' }).click();
  await expect(card).toHaveCount(0);
  await shelf.click(); await shelf.click();
  await card.getByRole('link', { name: 'his book' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The Black Swan');
  // On a phone it lies over the shelf, and leaves with the next book.
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/library');
  await shelf.click();
  await expect(card).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(card).toBeHidden();
});

test('a chosen filter in the Garden can still be read when it is pointed at', async ({ page }) => {
  await page.goto('/garden');
  const chosen = page.locator('.garden-chip[aria-pressed="true"]').first();
  await chosen.hover();
  await page.waitForTimeout(300);
  const [words, under] = await chosen.evaluate((chip) => { const look = getComputedStyle(chip); return [look.color, look.backgroundColor]; });
  expect(words).not.toBe(under);
});

test('the desk: a thing says what it is when touched, a key pressed here is pressed there, and the list says it all', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('link', { name: 'See my desk' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What’s on my desk');
  const things = page.locator('.uses-things dt');
  await expect(things).toHaveCount(await page.locator('.desk-thing').count());
  const card = page.locator('.desk-card');
  await expect(card).toHaveCount(0);
  await page.locator('[data-thing="controller"]').hover();
  await expect(card).toContainText('Controller');
  await page.locator('[data-thing="drink"]').click();
  await expect(card).toContainText('Coffee');
  // It stays, until it is put away.
  await page.mouse.move(5, 5);
  await expect(card).toContainText('Coffee');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.keyboard.down('h');
  await expect(page.locator('.desk-key.is-down')).toHaveAttribute('data-code', 'KeyH');
  await page.keyboard.up('h');
  await expect(page.locator('.desk-key.is-down')).toHaveCount(0);
});
