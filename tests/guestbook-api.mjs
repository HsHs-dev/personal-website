// The guest book's API in Cloudflare's local runtime: npm run test:api starts it, with a new database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';

const base = process.env.GUESTBOOK_URL ?? 'http://127.0.0.1:8788';
const origin = new URL(base).origin;
const TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
let ipCounter = Math.floor(Math.random() * 200);
const freshIp = () => `10.9.${Math.floor(Math.random() * 250)}.${(ipCounter++ % 250) + 1}`;

// A real 2x2 PNG.
function png() {
  const crc = (buf) => { let c, crc = 0xffffffff; for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.from([0, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 0]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const doc = (extra = []) => ({
  v: 1, paper: 'lined', frame: false,
  items: [
    { type: 'stroke', t: 0, pen: 'pencil', color: '#222222', size: 4, points: [[0, 0, 0.5, 0], [10, 12, 0.6, 16], [30, 20, 0.4, 32]] },
    { type: 'text', t: 400, text: 'Hello from the test', font: 'caveat', color: '#7b2d26', size: 32, x: 10, y: 60, rotate: -3 },
    ...extra,
  ],
});

async function sign({ name = 'Test Guest', page = doc(), images = {}, token = TOKEN, ip = freshIp(), headers = {} } = {}) {
  const form = new FormData();
  form.append('name', name);
  form.append('doc', typeof page === 'string' ? page : JSON.stringify(page));
  form.append('turnstile', token);
  form.append('postmark', 'yes');
  for (const [id, bytes] of Object.entries(images)) form.append('image:' + id, new Blob([bytes]), id);
  form.append('thumb', new Blob([png()]), 'thumb.png');
  const res = await fetch(base + '/api/guestbook/pages', { method: 'POST', body: form, headers: { origin, 'cf-connecting-ip': ip, ...headers } });
  return { status: res.status, body: await res.json() };
}

test('a page is signed, listed, read, and its pictures served safely', async () => {
  const page = doc([{ type: 'image', t: 900, image: 'mine123', x: 100, y: 100, w: 200, h: 150, rotate: 4, frame: 'polaroid', caption: 'me' }]);
  const out = await sign({ name: '  Saud\u200b  ', page, images: { mine123: png() } });
  assert.equal(out.status, 201, JSON.stringify(out.body));
  assert.ok(out.body.number >= 1);

  const one = await (await fetch(`${base}/api/guestbook/pages/${out.body.id}`)).json();
  assert.equal(one.name, 'Saud', 'the name is tidied');
  const img = one.doc.items.find((it) => it.type === 'image');
  assert.notEqual(img.image, 'mine123', 'the server renames pictures');

  const pic = await fetch(`${base}/api/guestbook/images/${img.image}`);
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get('content-type'), 'image/png');
  assert.equal(pic.headers.get('x-content-type-options'), 'nosniff');
  assert.match(pic.headers.get('content-security-policy'), /sandbox/);

  const thumb = await fetch(`${base}/api/guestbook/pages/${out.body.id}/thumb`);
  assert.equal(thumb.status, 200);

  const list = await (await fetch(`${base}/api/guestbook/pages`)).json();
  assert.ok(list.pages.some((p) => p.id === out.body.id));
  assert.ok(!('ip' in list.pages[0]) && !('doc' in list.pages[0]), 'the list keeps addresses and drawings out');
});

test('what is refused', async () => {
  assert.equal((await sign({ token: 'nope' })).status, 403, 'no Turnstile, no page');
  assert.equal((await sign({ name: '' })).status, 400, 'a name is needed');
  assert.equal((await sign({ name: 'x'.repeat(41) })).status, 400, 'names are short');
  assert.equal((await sign({ page: { ...doc(), items: [] } })).status, 400, 'an empty page');
  assert.equal((await sign({ page: { ...doc(), paper: 'velvet' } })).status, 400, 'unknown paper');
  assert.equal((await sign({ page: doc([{ type: 'html', t: 0, html: '<script>' }]) })).status, 400, 'unknown things');
  assert.equal((await sign({ page: doc([{ type: 'text', t: 0, text: 'x', font: 'caveat', color: 'red;background:url(x)', size: 20, x: 0, y: 0, rotate: 0 }]) })).status, 400, 'colours are only #rrggbb');
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal((await sign({ page: doc([{ type: 'image', t: 0, image: 'evil00', x: 0, y: 0, w: 10, h: 10, rotate: 0, frame: 'plain', caption: '' }]), images: { evil00: svg } })).status, 415, 'no SVG or other files dressed as pictures');
  assert.equal((await sign({ page: doc([{ type: 'image', t: 0, image: 'gone00', x: 0, y: 0, w: 10, h: 10, rotate: 0, frame: 'plain', caption: '' }]) })).status, 400, 'a picture that did not arrive');
  const res = await fetch(base + '/api/guestbook/pages', { method: 'POST', body: new FormData(), headers: { origin: 'https://evil.example' } });
  assert.equal(res.status, 403, 'writes only from this site');
});

test('a guest can sign 3 pages an hour', async () => {
  const ip = freshIp();
  for (let i = 0; i < 3; i++) assert.equal((await sign({ ip })).status, 201);
  assert.equal((await sign({ ip })).status, 429);
});

test('stamps count once per guest, and three reports hide a page', async () => {
  const { body } = await sign();
  const stampAs = (ip) => fetch(`${base}/api/guestbook/pages/${body.id}/stamp`, { method: 'POST', body: JSON.stringify({ kind: 'heart' }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip } }).then((r) => r.json());
  const ip = freshIp();
  await stampAs(ip);
  const twice = await stampAs(ip);
  assert.equal(twice.stamps.heart, 1);
  assert.equal((await stampAs(freshIp())).stamps.heart, 2);

  const reportAs = (ip) => fetch(`${base}/api/guestbook/pages/${body.id}/report`, { method: 'POST', body: JSON.stringify({ reason: 'test', turnstile: TOKEN }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip } });
  const same = freshIp();
  await reportAs(same); await reportAs(same);
  assert.equal((await fetch(`${base}/api/guestbook/pages/${body.id}`)).status, 200, 'one person reporting twice counts once');
  await reportAs(freshIp()); await reportAs(freshIp());
  assert.equal((await fetch(`${base}/api/guestbook/pages/${body.id}`)).status, 404, 'hidden after three people');
});

test('the back office needs the password, and stops listening after five wrong guesses', async () => {
  // (scripts/test-api.mjs sets this password.)
  assert.equal((await fetch(`${base}/api/guestbook/admin/pages`)).status, 401);
  const ip = freshIp();
  const login = (password) => fetch(`${base}/api/guestbook/admin/login`, { method: 'POST', body: JSON.stringify({ password }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip } });
  const ok = await login('local-test-password-123');
  assert.equal(ok.status, 200);
  const set = ok.headers.get('set-cookie');
  assert.match(set, /HttpOnly/); assert.match(set, /SameSite=Strict/);
  const pages = await fetch(`${base}/api/guestbook/admin/pages`, { headers: { cookie: set.split(';')[0] } });
  assert.equal(pages.status, 200);
  for (let i = 0; i < 5; i++) assert.equal((await login('wrong')).status, 401);
  assert.equal((await login('local-test-password-123')).status, 429, 'even the right one, for a while');
});

test('the back office still opens with more than a hundred pages in the book', async () => {
  // D1 takes at most 100 bound values in one query.
  await Promise.all(Array.from({ length: 101 }, () => sign())).then((all) => assert.ok(all.every((one) => one.status === 201)));
  const login = await fetch(`${base}/api/guestbook/admin/login`, { method: 'POST', body: JSON.stringify({ password: 'local-test-password-123' }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': freshIp() } });
  const res = await fetch(`${base}/api/guestbook/admin/pages`, { headers: { cookie: login.headers.get('set-cookie').split(';')[0] } });
  assert.equal(res.status, 200);
  assert.ok((await res.json()).pages.length > 100);
});

test('a deleted page comes back from the bin, and an erased one never does', async () => {
  const picture = [{ type: 'image', t: 900, image: 'mine123', x: 100, y: 100, w: 200, h: 150, rotate: 0, frame: 'polaroid', caption: 'me' }];
  const { body: { id } } = await sign({ name: 'Going', page: doc(picture), images: { mine123: png() } }), { body: other } = await sign({ name: 'Staying' });
  const image = (await (await fetch(`${base}/api/guestbook/pages/${id}`)).json()).doc.items.find((it) => it.type === 'image').image;
  const login = await fetch(`${base}/api/guestbook/admin/login`, { method: 'POST', body: JSON.stringify({ password: 'local-test-password-123' }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': freshIp() } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const act = async (action) => (await fetch(`${base}/api/guestbook/admin/pages/${id}`, { method: 'POST', body: JSON.stringify({ action }), headers: { origin, cookie, 'content-type': 'application/json' } })).status;
  const open = async (path) => (await fetch(base + '/api/guestbook/' + path, { headers: { cookie } })).status;
  assert.equal(await act('erase'), 409, 'only from the bin');
  assert.equal(await act('delete'), 200);
  assert.equal(await open('pages/' + id), 404);
  assert.equal(await open(`admin/pages/${id}/thumb`), 200, 'he can still see what it was');
  assert.equal(await act('restore'), 200);
  assert.equal(await open('pages/' + id), 200);
  assert.equal(await act('delete'), 200);
  assert.equal(await act('erase'), 200);
  for (const path of ['pages/' + id, `admin/pages/${id}/thumb`, 'images/' + image]) assert.equal(await open(path), 404, path);
  assert.equal(await act('restore'), 404);
  assert.equal(await open('pages/' + other.id), 200);
});

test('a report needs the person check, and one network counts as one person', async () => {
  const { body } = await sign();
  const report = (ip, turnstile = TOKEN) => fetch(`${base}/api/guestbook/pages/${body.id}/report`, { method: 'POST', body: JSON.stringify({ reason: 'test', turnstile }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip } });
  assert.equal((await report(freshIp(), 'nope')).status, 403);
  for (const end of ['1', '2', '3', 'ffff:1:2:3']) assert.equal((await report('2001:db8:77:1::' + end)).status, 200);
  assert.equal((await fetch(`${base}/api/guestbook/pages/${body.id}`)).status, 200, 'still in the book');
});
test('a nonsense page size is answered, not a crash', async () => {
  for (const query of ['limit=1.5', 'limit=abc', 'before=2.5', 'before=-1', 'limit=1e99']) assert.equal((await fetch(`${base}/api/guestbook/pages?${query}`)).status, 200, query);
});
test('a Garden note is watered, counted for everybody, and only if it is there', async () => {
  const water = (note, cans, ip = freshIp()) => fetch(`${base}/api/guestbook/water/${note}`, { method: 'POST', body: JSON.stringify({ cans }), headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip } });
  const ip = freshIp(), before = (await (await fetch(`${base}/api/guestbook/water/about-this-garden`)).json()).count;
  assert.equal((await water('about-this-garden', 7, ip)).status, 200);
  assert.equal((await (await water('about-this-garden', 7, ip)).json()).count, before + 10);
  assert.equal((await (await water('about-this-garden', 1)).json()).count, before + 11);
  assert.equal((await water('no-such-note', 1)).status, 404);
});
