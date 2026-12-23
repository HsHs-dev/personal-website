import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

const id = (n: number) => 'guest' + String(n).padStart(2, '0');
const drawing = { v: 1, paper: 'lined', frame: false, items: [{ type: 'stroke', t: 0, pen: 'pencil', color: '#222222', size: 4, points: [[0, 0, 0.5, 0], [100, 120, 0.6, 1600], [300, 200, 0.4, 3200]] }] };

/** The guest book with a made-up server behind it: guests 1 to `count` (the newest first), and a person check that hands out t1, t2… */
async function server(page: Page, count = 14) {
  const all = Array.from({ length: count }, (_, i) => count - i).map((n) => ({ id: id(n), number: n, name: 'Guest ' + n, paper: 'lined', country: null, created: 1_790_000_000_000, reply: null, stamps: { heart: n } }));
  const told: { path: string; body: Record<string, string> }[] = [];
  const say: Record<string, ((r: Route) => Promise<void>) | undefined> = {};
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'let n=0,give;window.turnstile={render:(e,o)=>{give=()=>setTimeout(()=>o.callback("t"+ ++n),30);give();return "w"},remove(){},reset(){give()}};' }));
  await page.route('**/api/guestbook/**', async (r) => {
    const url = new URL(r.request().url()), [what, one, act] = url.pathname.replace('/api/guestbook/', '').split('/');
    const kind = act ?? (one ? 'page' : r.request().method() === 'POST' ? 'sign' : what === 'pages' ? 'list' : what);
    if (kind === 'stamp' || kind === 'report') told.push({ path: one + '/' + kind, body: r.request().postDataJSON() as Record<string, string> });
    if (say[kind]) return say[kind](r);
    if (kind === 'config') return r.fulfill({ json: { sitekey: 'x' } });
    if (kind === 'thumb') return r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="70"/>' });
    if (kind === 'list') { const before = Number(url.searchParams.get('before')) || Infinity; return r.fulfill({ json: { pages: all.filter((p) => p.number < before).slice(0, 12), total: count, last: count } }); }
    const guest = all.find((p) => p.id === one);
    if (!guest) return r.fulfill({ status: 404, json: { error: 'No such page' } });
    if (kind === 'stamp') return r.fulfill({ json: { stamps: { heart: guest.stamps.heart + 5 } } });
    if (kind === 'report') return r.fulfill({ json: { ok: true } });
    return r.fulfill({ json: { ...guest, doc: drawing } });
  });
  return { told, say };
}
const down = (r: Route) => r.fulfill({ status: 500, json: { error: 'The guest book couldn’t do that just now. Try again in a minute' } });
/** One guest's page as it lies in the open book (while a leaf turns, it is on the leaf too). */
const guest = (page: Page, n: number) => page.locator('.gb-half article', { has: page.getByRole('heading', { name: `Guest ${n} was here`, exact: true }) });
const turn = async (page: Page, way: 'Next' | 'Back') => { await page.locator('.gb-turns').getByRole('button', { name: way }).click(); await expect(page.locator('.gb-turning')).toHaveCount(0); };

test('stamps and reports stay with the page they were given to', async ({ page }) => {
  const { told } = await server(page);
  await page.goto('/guestbook/' + id(14));
  const heart = (n: number) => guest(page, n).getByRole('button', { name: /Love this page/ });
  await heart(14).click();
  await expect(heart(14)).toHaveAccessibleName('Love this page (19)');
  await guest(page, 14).getByRole('button', { name: 'Report' }).click();
  await guest(page, 14).getByRole('button', { name: 'Spam or ads' }).click();
  await expect(guest(page, 14).getByText('Reported. Thank you.')).toBeVisible();
  await turn(page, 'Next');
  // The next guest's page has its own count, no stamp of mine, and nobody has reported it.
  await expect(heart(12)).toHaveAccessibleName('Love this page (12)');
  await expect(heart(12)).toHaveAttribute('aria-pressed', 'false');
  await expect(guest(page, 12).getByRole('button', { name: 'Report' })).toBeVisible();
  // And what was done to the first page is still so on the way back.
  await turn(page, 'Back');
  await expect(heart(14)).toHaveAccessibleName('Love this page (19)');
  await expect(heart(14)).toHaveAttribute('aria-pressed', 'true');
  await expect(guest(page, 14).getByText('Reported. Thank you.')).toBeVisible();
  expect(told.at(-1)).toEqual({ path: id(14) + '/report', body: { reason: 'spam', turnstile: 't1' } });
});

test('a report that did not arrive says so, and can be sent again with a new person check', async ({ page }) => {
  const { told, say } = await server(page);
  await page.goto('/guestbook/' + id(14));
  const mine = guest(page, 14);
  await mine.getByRole('button', { name: 'Report' }).click();
  say.report = down;
  await mine.getByRole('button', { name: 'Spam or ads' }).click();
  await expect(mine.getByRole('alert')).toContainText('Try again in a minute');
  await expect(page.getByText('Reported. Thank you.')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).include('.gb-report-form').analyze()).violations.map((v) => v.id)).toEqual([]);
  say.report = undefined;
  await mine.getByRole('button', { name: 'Spam or ads' }).click();
  await expect(mine.getByText('Reported. Thank you.')).toBeVisible();
  expect(told.map((t) => t.body.turnstile)).toEqual(['t1', 't2']);
});

test('a person check that failed before it was needed is started over, and one put away is left alone', async ({ page }) => {
  const { told, say } = await server(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // The first check fails straight away; asking for one that was removed is an error, as with the real one.
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'let o,n=0,on=false;window.turnstile={render:(e,x)=>{o=x;on=true;setTimeout(()=>o["error-callback"](),30);return "w"},remove(){on=false},reset(){if(!on)throw new Error("no such widget");setTimeout(()=>o.callback("t"+ ++n),30)}};' }));
  await page.goto('/guestbook/' + id(14));
  const mine = guest(page, 14);
  await mine.getByRole('button', { name: 'Report' }).click();
  await page.waitForTimeout(500);
  let answer = () => {};
  say.report = async (r) => { await new Promise<void>((go) => { answer = go; }); await down(r); };
  await mine.getByRole('button', { name: 'Spam or ads' }).click();
  await expect.poll(() => told.length).toBe(1);
  await mine.getByRole('button', { name: 'Never mind' }).click();
  answer();
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test('a person check that came right by itself is used, not asked for again', async ({ page }) => {
  const { told } = await server(page);
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{setTimeout(()=>{o["error-callback"]();o.callback("solved")},30);return "w"},remove(){},reset(){}};' }));
  await page.goto('/guestbook/' + id(14));
  await guest(page, 14).getByRole('button', { name: 'Report' }).click();
  await page.waitForTimeout(500);
  await guest(page, 14).getByRole('button', { name: 'Spam or ads' }).click();
  await expect(guest(page, 14).getByText('Reported. Thank you.')).toBeVisible();
  expect(told.at(-1)?.body.turnstile).toBe('solved');
});

test('leaving the desk while a page is being signed, and refused, breaks nothing', async ({ page }) => {
  const { say } = await server(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'let on=false;window.turnstile={render:(e,o)=>{on=true;setTimeout(()=>o.callback("t"),30);return "w"},remove(){on=false},reset(){if(!on)throw new Error("no such widget")}};' }));
  let asked = false, answer = () => {};
  say.sign = async (r) => { asked = true; await new Promise<void>((go) => { answer = go; }); await down(r); };
  await page.goto('/guestbook/sign');
  const stage = (await page.locator('.gbe-stage').boundingBox())!;
  await page.mouse.move(stage.x + 200, stage.y + 200); await page.mouse.down(); await page.mouse.move(stage.x + 320, stage.y + 260, { steps: 6 }); await page.mouse.up();
  await page.locator('.gbe-top input').first().fill('Leila');
  await page.locator('.gbe-top .gbe-sign').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign the book' }).click();
  await expect.poll(() => asked).toBe(true);
  await page.evaluate(() => { history.pushState({}, '', '/colophon'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.locator('.gbe-stage')).toHaveCount(0);
  answer();
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test('the report form fits a small phone, with the person check showing and an error', async ({ page }) => {
  const { say } = await server(page);
  say.report = down;
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{e.innerHTML="<div style=\\""+(o.size==="compact"?"width:150px;height:140px":"width:300px;height:65px")+"\\"></div>";setTimeout(()=>o.callback("t"),30);return "w"},remove(){},reset(){}};' }));
  // (On a short screen the whole book is smaller, and a page narrower than the check's usual size.)
  for (const [width, height] of [[320, 568], [360, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/guestbook/' + id(14));
    const mine = guest(page, 14), form = mine.locator('.gb-report-form');
    // (Once the book lies open: until then it is still coming closer.)
    await expect(page.locator('.gb-ribbon')).toBeVisible();
    await mine.getByRole('button', { name: 'Report' }).click();
    // What needs an answer, and what went wrong, are brought into sight in a form that has to scroll.
    const inSight = (what: Locator) => expect.poll(async () => { const [f, w] = [(await form.boundingBox())!, (await what.boundingBox())!]; return w.y >= f.y - 1 && w.y + w.height <= f.y + f.height + 1; }, { message: 'in sight at ' + width }).toBe(true);
    await inSight(form.locator('.gb-report-check > div'));
    await mine.getByRole('button', { name: 'Spam or ads' }).click();
    await inSight(form.getByRole('alert'));
    const [box, leaf, check] = [(await form.boundingBox())!, (await mine.boundingBox())!, (await form.locator('.gb-report-check > div').boundingBox())!];
    expect(box.y, 'top at ' + width).toBeGreaterThanOrEqual(leaf.y);
    expect(check.x + check.width, 'check at ' + width).toBeLessThanOrEqual(box.x + box.width);
    await form.getByText('What’s wrong with this page?').scrollIntoViewIfNeeded();
    await expect(form.getByText('What’s wrong with this page?')).toBeInViewport();
  }
});

test('pages that could not be read are not the end of the book, and can be asked for again', async ({ page }) => {
  await server(page);
  // The first dozen arrive; the ones before them do not.
  await page.route(/guestbook\/pages\?.*before=/, down);
  await page.goto('/guestbook/' + id(14));
  await expect(guest(page, 14)).toBeVisible();
  for (let i = 0; i < 6; i++) await turn(page, 'Next');
  await expect(page.getByText('Try again in a minute')).toBeVisible();
  await expect(page.getByText('That’s everyone so far.')).toHaveCount(0);
  // Asking again in vain leaves the keyboard where it was.
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(page.getByText('Try again in a minute')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await page.unroute(/guestbook\/pages\?.*before=/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(guest(page, 2)).toBeVisible();
  await turn(page, 'Next');
  await expect(page.getByText('That’s everyone so far.').first()).toBeVisible();
});

test('a link to a page opens on the trouble when the book cannot be read, and on the page after', async ({ page }) => {
  await server(page);
  await page.route('**/api/guestbook/pages?*', down);
  await page.goto('/guestbook/' + id(5));
  await expect(page.getByText('Try again in a minute')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(page.getByText('Try again in a minute')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await page.unroute('**/api/guestbook/pages?*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(guest(page, 5)).toBeVisible();
});

test('a link to a page that is gone says so', async ({ page }) => {
  await server(page);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/guestbook/goneaway');
    const words = page.getByText('That page is not in the book any more.');
    await expect(words).toBeVisible();
    await expect(words).toHaveRole('status');
    // Below the end of the book's ribbon, not under it.
    const ribbon = (await page.locator('.gb-ribbon').boundingBox())!;
    expect((await words.boundingBox())!.y, 'at ' + width).toBeGreaterThanOrEqual(ribbon.y + ribbon.height);
  }
});

test('signing again after a refusal takes a new person check', async ({ page }) => {
  const { say } = await server(page);
  const tokens: string[] = [];
  say.sign = (r) => {
    tokens.push(/name="turnstile"\r\n\r\n(\w+)/.exec(r.request().postDataBuffer()?.toString('latin1') ?? '')?.[1] ?? '?');
    return tokens.length === 1 ? r.fulfill({ status: 429, json: { error: 'You have signed a lot today. Come back tomorrow' } }) : r.fulfill({ status: 201, json: { id: id(3), number: 3 } });
  };
  await page.goto('/guestbook/sign');
  const stage = (await page.locator('.gbe-stage').boundingBox())!;
  await page.mouse.move(stage.x + 200, stage.y + 200); await page.mouse.down(); await page.mouse.move(stage.x + 320, stage.y + 260, { steps: 6 }); await page.mouse.up();
  await page.locator('.gbe-top input').first().fill('Leila');
  await page.locator('.gbe-top .gbe-sign').click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Sign the book' }).click();
  await expect(sheet.getByRole('alert')).toContainText('You have signed a lot today');
  await sheet.getByRole('button', { name: 'Sign the book' }).click();
  await expect(page).toHaveURL(new RegExp('/guestbook/' + id(3)));
  expect(tokens).toEqual(['t1', 't2']);
});

test('Space presses the button that has the keyboard, and still moves the page after a click on a tool', async ({ page }) => {
  await server(page);
  await page.goto('/guestbook/sign');
  const tool = (name: string) => page.getByRole('button', { name });
  await tool('Pencil (P)').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await tool('Select and move (V)').focus();
  await page.keyboard.press('Space');
  await expect(tool('Select and move (V)')).toHaveAttribute('aria-pressed', 'true');
  // Clicked with the mouse, a tool keeps the focus too: there, holding Space is for moving the page.
  await tool('Move around').click();
  await tool('Pencil (P)').click();
  const at = () => page.locator('.gbe-stage').evaluate((el) => getComputedStyle(el).cursor);
  const before = await at();
  await page.keyboard.down('Space');
  await expect.poll(at).not.toBe(before);
  await page.keyboard.up('Space');
  await expect.poll(at).toBe(before);
  // And after drawing with it: the page moves, nothing more is drawn.
  const stage = (await page.locator('.gbe-stage').boundingBox())!;
  const drag = async (y: number) => { await page.mouse.move(stage.x + 200, stage.y + y); await page.mouse.down(); await page.mouse.move(stage.x + 320, stage.y + y + 40, { steps: 6 }); await page.mouse.up(); };
  await drag(200);
  await page.keyboard.down('Space');
  await expect.poll(at).not.toBe(before);
  await drag(260);
  await page.keyboard.up('Space');
  await expect(page.locator('.gbe-stage canvas[aria-label]')).toHaveAccessibleName(/\b1 thing\b/);
});

test('Space does not open the sign sheet again after it was closed with the mouse', async ({ page }) => {
  await server(page);
  await page.goto('/guestbook/sign');
  const stage = (await page.locator('.gbe-stage').boundingBox())!;
  await page.mouse.move(stage.x + 200, stage.y + 200); await page.mouse.down(); await page.mouse.move(stage.x + 320, stage.y + 260, { steps: 6 }); await page.mouse.up();
  await page.locator('.gbe-top input').first().fill('Leila');
  await page.locator('.gbe-top .gbe-sign').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep drawing' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('in a page held up to look at, each button answers to Space and keeps the focus', async ({ page }) => {
  await server(page);
  await page.goto('/guestbook/' + id(14));
  await guest(page, 14).getByRole('button', { name: /Replay/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Guest 14 was here' });
  await expect(viewer.getByRole('button', { name: /Pause/ })).toBeVisible();
  // Straight away, Space is for the replay.
  await page.keyboard.press('Space');
  await expect(viewer.getByRole('button', { name: /Replay$/ })).toBeVisible();
  const speed = viewer.getByRole('button', { name: /Replay speed/ });
  await speed.focus();
  await page.keyboard.press('Space');
  await expect(speed).toHaveAccessibleName('Replay speed: 2 times');
  await expect(speed).toBeFocused();
  await expect(viewer.getByRole('button', { name: /Replay$/ })).toBeVisible();
  await viewer.getByRole('button', { name: 'Close the page' }).focus();
  await page.keyboard.press('Space');
  await expect(viewer).toHaveCount(0);
});

/** The drawing desk, with what it says about itself. */
/** Where each thing on the page is, as its draft says. */
async function placed(page: Page) {
  await page.waitForTimeout(600);
  return page.evaluate(() => (JSON.parse(localStorage.getItem('hds-guestbook-draft')!) as { doc: { items: { x: number; y: number }[] } }).doc.items.map(({ x, y }) => `${x} ${y}`));
}
async function desk(page: Page) {
  await server(page);
  await page.goto('/guestbook/sign');
  const stage = page.locator('.gbe-stage'), box = (await stage.boundingBox())!;
  const at = (x: number, y: number) => [box.x + x, box.y + y] as const;
  return {
    stage, at,
    things: (n: number) => expect(page.locator('.gbe-stage canvas[aria-label]')).toHaveAccessibleName(new RegExp(`\\b${n} things?\\b`)),
    draw: async (y: number) => { await page.mouse.move(...at(200, y)); await page.mouse.down(); await page.mouse.move(...at(320, y + 40), { steps: 6 }); await page.mouse.up(); },
    undo: page.getByRole('button', { name: 'Undo (Ctrl Z)' }), redo: page.getByRole('button', { name: 'Redo (Ctrl Shift Z)' }),
    notice: page.locator('.gbe-notice'),
    /** How much ink is on the canvas, whatever the page says. */
    inked: () => page.locator('.gbe-stage canvas').nth(1).evaluate((el) => { const c = el as HTMLCanvasElement, { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i]) n++; return n; }),
  };
}

test('each thing done is one step to undo, and only looking is none', async ({ page }) => {
  const { at, things, undo, redo } = await desk(page);
  await page.keyboard.press('k');
  await page.mouse.click(...at(200, 200));
  await page.mouse.click(...at(500, 300));
  await things(2);
  await undo.click();
  await things(1);
  // Picking the sticker that is left, without moving it, or writing nothing new, changes nothing.
  await page.keyboard.press('v');
  await page.mouse.click(...at(200, 200));
  await expect(page.locator('.gbe-selection')).toBeVisible();
  await expect(redo).toBeEnabled();
  await undo.click();
  await things(0);
  await expect(undo).toBeDisabled();
  await redo.click(); await redo.click();
  await things(2);
  await expect(redo).toBeDisabled();
  // A text opened and closed again as it was.
  await page.keyboard.press('t');
  await page.mouse.click(...at(300, 420));
  await page.keyboard.type('Hello');
  await page.keyboard.press('Escape');
  await things(3);
  await undo.click(); await redo.click(); await undo.click(); await redo.click();
  await page.keyboard.press('v');
  await page.mouse.dblclick(...at(320, 440));
  await expect(page.locator('.gbe-writing')).toHaveValue('Hello');
  await page.keyboard.press('Escape');
  await undo.click();
  await things(2);
});

test('a picture’s frame chosen again is no step to undo, and its caption is one', async ({ page }) => {
  const { things, undo } = await desk(page);
  await page.locator('input[type=file]').setInputFiles('public/apple-touch-icon.png');
  await things(1);
  const caption = page.getByRole('textbox', { name: /caption/i });
  await page.getByRole('button', { name: 'Polaroid' }).click(); await page.getByRole('button', { name: 'Polaroid' }).click();
  await caption.click();
  await caption.pressSequentially('By the sea');
  await undo.click();
  await things(1);
  await page.mouse.click(720, 450);
  await expect(caption).toHaveValue('');
  await undo.click();
  await things(0);
  await expect(undo).toBeDisabled();
});

test('the captions of two pictures are two steps to undo', async ({ page }) => {
  const { at, things, undo } = await desk(page), add = page.locator('input[type=file]'), caption = page.getByRole('textbox', { name: /caption/i });
  const middle = await page.locator('.gbe-stage').evaluate((el) => [el.clientWidth / 2, el.clientHeight / 2] as const), left = [middle[0] - 420, middle[1]] as const;
  await add.setInputFiles('public/apple-touch-icon.png');
  await things(1);
  await page.mouse.move(...at(...middle)); await page.mouse.down(); await page.mouse.move(...at(...left), { steps: 4 }); await page.mouse.up();
  await add.setInputFiles('public/icon-192.png');
  await things(2);
  await page.mouse.click(...at(...left));
  await caption.click();
  await page.keyboard.type('One');
  await page.mouse.click(...at(...middle));
  await page.keyboard.type('Two');
  await expect(caption).toHaveValue('Two');
  await undo.click();
  await page.mouse.click(...at(...middle));
  await expect(caption).toHaveValue('');
  await page.mouse.click(...at(...left));
  await expect(caption).toHaveValue('One');
});

test('a key pressed while something is being moved takes nothing else away', async ({ page }) => {
  const { at, things, undo, redo } = await desk(page);
  await page.keyboard.press('k');
  await page.mouse.click(...at(200, 200)); await page.mouse.click(...at(500, 300)); await page.mouse.click(...at(700, 200));
  await things(3);
  await page.keyboard.press('v');
  await page.mouse.click(...at(200, 200)); await page.keyboard.press('Delete');
  await things(2);
  for (const key of ['Delete', 'Control+z']) {
    await page.mouse.move(...at(500, 300)); await page.mouse.down(); await page.mouse.move(...at(520, 320), { steps: 3 });
    await page.keyboard.press(key);
    await page.mouse.move(...at(500, 300), { steps: 3 }); await page.mouse.up();
    await things(2);
  }
  await undo.click();
  await things(3);
  await expect(redo).toBeEnabled();
  const places = await placed(page);
  expect(new Set(places).size).toBe(3);
  // Nor does a button that still has the keyboard.
  for (const [button, act] of [['To the front', 'click'], ['Remove', 'focus'], ['Clear the page', 'focus']] as const) {
    await page.keyboard.press('v');
    await page.mouse.click(...at(500, 300));
    if (act === 'click') await page.getByRole('button', { name: button }).click(); else await page.getByRole('button', { name: button }).focus();
    await page.mouse.move(...at(700, 200)); await page.mouse.down(); await page.mouse.move(...at(720, 220), { steps: 3 });
    await page.keyboard.press('Enter');
    await page.mouse.move(...at(700, 200), { steps: 3 }); await page.mouse.up();
    expect((await placed(page)).sort(), button).toEqual([...places].sort());
  }
});

test('the Undo beside “Page cleared” brings the page back, and goes once something else is done', async ({ page }) => {
  const { things, draw, notice } = await desk(page);
  await draw(200); await draw(300);
  const clear = page.getByRole('button', { name: 'Clear the page' });
  await clear.click();
  await things(0);
  await notice.getByRole('button', { name: 'Undo' }).click();
  await things(2);
  await clear.click();
  await draw(200);
  await things(1);
  await expect(notice.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await clear.click();
  await page.keyboard.press('Control+z');
  await things(1);
  await expect(notice.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('the right mouse button draws nothing', async ({ page }) => {
  const { at, things } = await desk(page);
  for (const tool of ['p', 'k', 's']) { await page.keyboard.press(tool); await page.mouse.click(...at(300, 250), { button: 'right' }); await page.keyboard.press('Escape'); }
  await things(0);
});

test('two fingers move and zoom the page, and leave no mark, whatever the tool', async ({ browser, baseURL, browserName }) => {
  test.skip(browserName !== 'chromium', 'two fingers can only be played in Chromium');
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 390, height: 844 } }), page = await context.newPage();
  const { at, things, undo, redo, inked } = await desk(page), touch = await context.newCDPSession(page);
  const zoom = page.getByRole('button', { name: /fit the page on screen/ });
  const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...points: (readonly [number, number])[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  for (const tool of ['p', 'k', 's', 't']) {
    await page.keyboard.press(tool);
    const before = await zoom.textContent();
    await fingers('touchStart', at(150, 200));
    await page.waitForTimeout(60);
    await fingers('touchMove', at(152, 204));
    await fingers('touchStart', at(152, 204), at(220, 300));
    for (let i = 1; i <= 6; i++) await fingers('touchMove', at(152 - i * 8, 204 - i * 8), at(220 + i * 8, 300 + i * 8));
    await fingers('touchEnd');
    await expect(zoom, tool).not.toHaveText(before!);
    await things(0);
    await expect(undo, tool).toBeDisabled();
    await expect(page.locator('.gbe-writing'), tool).toHaveCount(0);
    await zoom.click();
  }
  // A third finger (or a palm) leaves none either, nor two that are lifted again without having moved.
  for (const tool of ['p', 'k', 's', 't']) {
    await page.keyboard.press(tool);
    await fingers('touchStart', at(150, 200));
    await fingers('touchMove', at(170, 220));
    await fingers('touchStart', at(170, 220), at(220, 300));
    await fingers('touchStart', at(170, 220), at(220, 300), at(100, 400));
    for (let i = 1; i <= 4; i++) await fingers('touchMove', at(170 - i * 8, 220), at(220 + i * 8, 300), at(100, 400 + i * 8));
    await fingers('touchEnd');
    await things(0);
    await expect(undo, tool).toBeDisabled();
    await expect(page.locator('.gbe-writing'), tool).toHaveCount(0);
    await zoom.click();
  }
  await page.keyboard.press('p');
  await fingers('touchStart', at(150, 200)); await fingers('touchMove', at(200, 260));
  await expect.poll(inked).toBeGreaterThan(0);
  await fingers('touchStart', at(200, 260), at(240, 300)); await fingers('touchEnd');
  await expect.poll(inked).toBe(0);
  // What arrives meanwhile (a picture that was being made smaller) is no mark of theirs.
  await page.evaluate(() => { const real = window.createImageBitmap; window.createImageBitmap = (async (...all: [ImageBitmapSource]) => { await new Promise((r) => setTimeout(r, 300)); window.createImageBitmap = real; return real(...all); }) as typeof real; });
  await page.locator('input[type=file]').setInputFiles('public/favicon-32.png');
  await fingers('touchStart', at(150, 200)); await fingers('touchMove', at(200, 260));
  await things(1);
  await fingers('touchStart', at(200, 260), at(240, 300)); await fingers('touchEnd');
  await things(1);
  await undo.click();
  await page.keyboard.press('p');
  // Nor one that the browser takes for itself.
  await fingers('touchStart', at(150, 200)); await fingers('touchMove', at(200, 260)); await fingers('touchCancel');
  await things(0);
  // One finger still does what the tool does.
  await page.keyboard.press('k');
  await page.touchscreen.tap(...at(200, 300)); await page.touchscreen.tap(...at(120, 450));
  await things(2);
  await undo.click();
  // With the select tool, two fingers on a thing leave it where it is.
  const [place] = await placed(page);
  await page.keyboard.press('v');
  await fingers('touchStart', at(200, 300)); await page.waitForTimeout(60); await fingers('touchMove', at(206, 306));
  await fingers('touchStart', at(206, 306), at(260, 380));
  for (let i = 1; i <= 6; i++) await fingers('touchMove', at(206 - i * 6, 306 - i * 6), at(260 + i * 6, 380 + i * 6));
  await fingers('touchEnd');
  expect(await placed(page)).toEqual([place]);
  await expect(redo).toBeEnabled();
  await context.close();
});

test('a palm beside the pen neither draws nor stops it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a pen can only be played in Chromium');
  const { at, things } = await desk(page), device = await page.context().newCDPSession(page);
  const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: readonly [number, number]) => device.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
  const palm = (type: 'touchStart' | 'touchEnd' | 'touchCancel') => device.send('Input.dispatchTouchEvent', { type, touchPoints: type !== 'touchStart' ? [] : [{ x: at(500, 500)[0], y: at(500, 500)[1] }] });
  const write = async (y: number, half?: () => Promise<unknown>) => { await pen('mousePressed', at(200, y)); await pen('mouseMoved', at(260, y + 10)); await half?.(); await pen('mouseMoved', at(320, y + 20)); await pen('mouseReleased', at(320, y + 20)); };
  await page.keyboard.press('p');
  await write(200, () => palm('touchStart')); await palm('touchEnd');
  await things(1);
  await palm('touchStart'); await write(300); await palm('touchEnd');
  await things(2);
  // Lifted in the middle of a stroke, or taken by the system, which knows a palm when it sees one.
  await write(350, async () => { await palm('touchStart'); await palm('touchEnd'); });
  await things(3);
  await write(400, async () => { await palm('touchStart'); await palm('touchCancel'); });
  await things(4);
  await palm('touchStart'); await write(450, () => palm('touchCancel'));
  await things(5);
  // (All of each stroke: one cut short is a stroke too.)
  await page.waitForTimeout(700);
  const lengths = await page.evaluate(() => (JSON.parse(localStorage.getItem('hds-guestbook-draft')!) as { doc: { items: { points: number[][] }[] } }).doc.items.map(({ points }) => Math.round(points.at(-1)![0] - points[0][0])));
  expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(lengths[0] / 10);
});

test('a picture that cannot be read, and pictures a draft does not keep, are told as they are', async ({ page }) => {
  const { things, notice, draw } = await desk(page), add = page.locator('input[type=file]');
  await add.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('this is no picture') });
  await expect(notice).toContainText('can’t be read');
  await draw(200);
  await add.setInputFiles('public/apple-touch-icon.png');
  await things(2);
  await expect(notice).toContainText('Pictures aren’t kept');
  // (Two at once: what is said stays said.)
  await add.setInputFiles('public/favicon-32.png'); await add.setInputFiles('public/icon-192.png');
  await things(4);
  await expect(notice).toContainText('Pictures aren’t kept');
  await page.waitForTimeout(700);
  await page.reload();
  await things(1);
  await expect(notice).toContainText('not its pictures');
  await notice.getByRole('button', { name: 'Dismiss the message' }).click();
  await page.waitForTimeout(700);
  await page.reload();
  await things(1);
  await expect(notice).not.toContainText('pictures');
});

test('leaving while a picture is still being made smaller breaks nothing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { const real = window.createImageBitmap; window.createImageBitmap = (async (...all: [ImageBitmapSource]) => { await new Promise((r) => setTimeout(r, 400)); return real(...all); }) as typeof real; });
  await desk(page);
  await page.locator('input[type=file]').setInputFiles('public/apple-touch-icon.png');
  await page.getByRole('link', { name: 'Back to the book' }).click();
  await expect(page).toHaveURL(/\/guestbook$/);
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});

test('the browser’s own keys are left to it: Alt and an arrow go back, not to another page of the book', async ({ page }) => {
  const taken = (altKey: boolean) => page.evaluate((alt) => { const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: alt, bubbles: true, cancelable: true }); document.body.dispatchEvent(event); return event.defaultPrevented; }, altKey);
  await server(page);
  await page.goto('/guestbook/' + id(14));
  await expect(guest(page, 14)).toBeVisible();
  expect([await taken(true), await taken(false)]).toEqual([false, true]);
  const { at } = await desk(page);
  expect([await taken(true), await taken(false)]).toEqual([false, true]);
  // (But [ and ] are typed with Alt or AltGr on some keyboards: there they still turn what is selected.)
  await page.keyboard.press('k'); await page.mouse.click(...at(300, 300)); await page.keyboard.press('v'); await page.mouse.click(...at(300, 300));
  const typed = (init: KeyboardEventInit) => page.evaluate((one) => { const event = new KeyboardEvent('keydown', { key: ']', bubbles: true, cancelable: true, ...one }); document.body.dispatchEvent(event); return event.defaultPrevented; }, init);
  expect([await typed({ altKey: true }), await typed({ ctrlKey: true, altKey: true, modifierAltGraph: true }), await typed({ ctrlKey: true })]).toEqual([true, true, false]);
});

test('a stamp that did not arrive is taken off again and can be tried again', async ({ page }) => {
  const { say } = await server(page);
  await page.goto('/guestbook/' + id(14));
  const at = guest(page, 14), heart = at.getByRole('button', { name: /Love this page/ });
  say.stamp = down;
  await heart.click();
  await expect(at.getByRole('status')).toContainText('Try again in a minute');
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await expect(heart).toHaveAccessibleName('Love this page (14)');
  say.stamp = undefined;
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect(heart).toHaveAccessibleName('Love this page (19)');
  await expect(at.getByRole('status')).toHaveText('');
});

test('of two stamps at once, the one that fails is the only one taken off', async ({ page }) => {
  const { say } = await server(page);
  await page.goto('/guestbook/' + id(14));
  const at = guest(page, 14), kinds: string[] = [];
  let fail = () => {};
  say.stamp = async (r) => {
    const { kind } = r.request().postDataJSON() as { kind: string };
    kinds.push(kind);
    if (kind === 'star') return r.fulfill({ json: { stamps: { heart: 14, star: 1 } } });
    await new Promise<void>((done) => { fail = done; });
    return down(r);
  };
  await at.getByRole('button', { name: /Love this page/ }).click();
  await at.getByRole('button', { name: /Star this page/ }).click();
  await expect.poll(() => kinds.length).toBe(2);
  await page.waitForTimeout(300);
  fail();
  await expect(at.getByRole('status')).toContainText('Try again');
  await expect(at.getByRole('button', { name: /Love this page/ })).toHaveAccessibleName('Love this page (14)');
  await expect(at.getByRole('button', { name: /Star this page/ })).toHaveAccessibleName('Star this page (1)');
});

test('a stamp whose answer comes after the leaf was turned takes nothing from the next one', async ({ page }) => {
  const { say } = await server(page);
  await page.goto('/guestbook/' + id(14));
  let answer = () => {};
  say.stamp = async (r) => {
    if ((r.request().postDataJSON() as { kind: string }).kind === 'star') return r.fulfill({ json: { stamps: { heart: 15, star: 1 } } });
    await new Promise<void>((done) => { answer = done; });
    return r.fulfill({ json: { stamps: { heart: 15 } } });
  };
  const heart = guest(page, 14).getByRole('button', { name: /Love this page/ }), star = guest(page, 14).getByRole('button', { name: /Star this page/ });
  await heart.click();
  await turn(page, 'Next'); await turn(page, 'Back');
  await star.click();
  await expect(star).toHaveAccessibleName('Star this page (1)');
  answer();
  await page.waitForTimeout(400);
  await expect(star).toHaveAccessibleName('Star this page (1)');
  await expect(heart).toHaveAccessibleName('Love this page (15)');
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
});

test('copying a page’s link says that it was copied, or that it could not be', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { const w = window as unknown as { copied?: string; refuse?: boolean }; if (w.refuse) throw new Error('No'); w.copied = text; } } }); });
  await server(page);
  await page.goto('/guestbook/' + id(14));
  const at = guest(page, 14);
  await at.getByRole('button', { name: 'Copy link' }).click();
  await expect(at.getByRole('status')).toHaveText('Link copied');
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(new RegExp('/guestbook/' + id(14) + '$'));
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await at.getByRole('button', { name: 'Copy link' }).click();
  await expect(at.getByRole('status')).toContainText('Copying isn’t allowed here');
});
