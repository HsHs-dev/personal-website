/**
 * The guest book's back end: a Cloudflare Pages Function over a D1 database (functions/api/guestbook).
 *
 * Pages go up the moment they are signed (Hassan's choice), so the defences are in the doorway:
 *   - Turnstile proves a person is signing; without its secret configured, signing is closed.
 *   - A guest may sign 3 pages an hour, 10 a day; stamps and reports are limited too.
 *   - Everything a guest sends is checked against the page format (src/guestbook/doc.ts); pictures
 *     must really be WebP, PNG or JPEG, and are served back with headers that stop them being run.
 *   - Three reports from different people (each with a person check) hide a page until Hassan looks at it.
 *     One he has put back stays: reports on it still reach him, but no longer hide it.
 *   - The admin routes only answer to Hassan's password (a signed, script-proof cookie once given; five
 *     wrong guesses and it stops listening), and every admin or automatic action is written to a log
 *     that can undo it.
 *   - A page he deletes can be restored for 30 days. Then, or as soon as he says so, everything of it is erased.
 * Guests are told apart by a salted hash of their address, never the address itself.
 */
import { actOnMessage, listMessages } from './contact';
import { fail, fromHere, guest, HOUR, human, id, json, sitekey, small, type Env } from './visitor';
import { rooms } from './rooms';
import { water, waterIndex, waterTable } from './water';
import { year } from './year';
import { BIN_DAYS, cleanName, imagesOf, MAX_IMAGE_BYTES, MAX_IMAGES, MAX_THUMB_BYTES, MAX_DOC_BYTES, validate, type Doc } from '../src/guestbook/doc';

const STAMPS = ['heart', 'star', 'plus'] as const;

export type { Env };

const schema = [
  `CREATE TABLE IF NOT EXISTS pages (id TEXT PRIMARY KEY, number INTEGER NOT NULL UNIQUE, name TEXT NOT NULL, paper TEXT NOT NULL, doc TEXT NOT NULL, thumb BLOB, thumb_type TEXT, country TEXT, ip TEXT NOT NULL, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, deleted INTEGER, reply TEXT, reports INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS pages_number ON pages(number)`,
  `CREATE INDEX IF NOT EXISTS pages_ip ON pages(ip, created)`,
  `CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, page TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stamps (page TEXT NOT NULL, kind TEXT NOT NULL, ip TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (page, kind, ip))`,
  `CREATE INDEX IF NOT EXISTS stamps_ip ON stamps(ip, created)`,
  `CREATE TABLE IF NOT EXISTS reports (page TEXT NOT NULL, ip TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (page, ip))`,
  `CREATE TABLE IF NOT EXISTS bells (ip TEXT PRIMARY KEY, created INTEGER NOT NULL)`,
  waterTable, waterIndex,
  `CREATE TABLE IF NOT EXISTS logins (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS modlog (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, page TEXT NOT NULL, detail TEXT)`,
];
let ready: Promise<unknown> | null = null;
const ensure = (db: D1Database) => (ready ??= db.batch(schema.map((s) => db.prepare(s))).then(() => empty(db)).catch((e) => { ready = null; throw e; }));

/** How long a deleted page can still be restored. */
const BIN = BIN_DAYS * 24 * HOUR;
/** What it takes to leave nothing of the pages that `which` picks: their pictures, stamps and reports, what the log quotes, and they themselves. */
const erase = (db: D1Database, which: string, value: string | number) => [
  ...['images', 'stamps', 'reports'].map((table) => `DELETE FROM ${table} WHERE page IN (SELECT id FROM pages WHERE ${which})`),
  `UPDATE modlog SET detail = NULL WHERE page IN (SELECT id FROM pages WHERE ${which})`,
  `DELETE FROM pages WHERE ${which}`,
].map((sql) => db.prepare(sql).bind(value));
/**
 * Erases what has been in the bin long enough. Nothing here runs by the clock, so it is done whenever a copy of
 * this server starts (many times a day) and when the desk is opened. It never stands in the way of the book.
 */
const empty = (db: D1Database) => db.batch(erase(db, 'deleted < ?', Date.now() - BIN)).catch((error) => console.error('guestbook bin', error));

/** What a file really is, by its first bytes (never by what the browser claims). */
function sniff(bytes: Uint8Array): string | null {
  if (bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  return null;
}
const picture = (data: ArrayBuffer, type: string, cache: string) =>
  new Response(data, { headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'content-disposition': 'inline' } });

// ---------- the admin's login: one long password, kept as a Cloudflare secret ----------
// Signed in, the browser holds a cookie its scripts cannot read: an expiry and a signature over it made
// with the password itself, so changing the password signs everyone out. Five wrong guesses from one
// place in 15 minutes and it stops listening for a while.
const COOKIE = 'hds_admin';
const WEEK = 7 * 24 * HOUR;
const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function signature(text: string, password: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode('hds-guestbook-admin|' + password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
/** Equal strings, compared without stopping at the first difference (so timing gives nothing away). */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
/** The password, if one is set and long enough to be worth having; otherwise the back office stays shut. */
const password = (env: Env) => (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 11 ? env.ADMIN_PASSWORD : null);

/** 'hassan' when the request carries a valid sign-in, otherwise null. */
export async function admin(request: Request, env: Env): Promise<string | null> {
  const secret = password(env);
  if (!secret) return null;
  const cookie = (request.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  const [exp, sig] = (cookie?.slice(COOKIE.length + 1) ?? '').split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return null;
  return same(sig, await signature(exp, secret)) ? 'hassan' : null;
}

async function login(request: Request, env: Env) {
  const secret = password(env);
  if (!secret) return fail(503, env.ADMIN_PASSWORD ? 'The back office password is shorter than 11 characters' : 'The back office has no password yet');
  const db = env.GUESTBOOK;
  const ip = await guest(request, env);
  const now = Date.now();
  await db.prepare('DELETE FROM logins WHERE at < ?').bind(now - HOUR).run();
  // Counted and written down in one go, before the guess is looked at: guesses sent all at once don't get past.
  const counted = await db.prepare('INSERT INTO logins (ip, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM logins WHERE ip = ? AND at > ?) < 5').bind(ip, now, ip, now - HOUR / 4).run();
  if (!counted.meta.changes) return fail(429, 'Too many tries. Wait a quarter of an hour');
  const body = await small<{ password?: string }>(request);
  const given = typeof body?.password === 'string' ? body.password : '';
  // Compared as digests, so both sides are the same length whatever was typed.
  const [a, b] = await Promise.all([given, secret].map(async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)))));
  if (!same(a, b)) return fail(401, 'That is not the password');
  await db.prepare('DELETE FROM logins WHERE ip = ?').bind(ip).run();
  const exp = String(now + WEEK);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=${exp}.${await signature(exp, secret)}; Path=/api/guestbook/admin; HttpOnly; SameSite=Strict; Max-Age=${WEEK / 1000}${secure}` },
  });
}
const logout = () => new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': `${COOKIE}=; Path=/api/guestbook/admin; HttpOnly; SameSite=Strict; Max-Age=0` } });

// ---------- reading ----------
type Row = { id: string; number: number; name: string; paper: string; country: string | null; created: number; reply: string | null; hidden: number; deleted: number | null; reports: number };
const fields = 'id, number, name, paper, country, created, reply, hidden, deleted, reports';
async function stampsFor(db: D1Database, ids: string[]) {
  const counts: Record<string, Record<string, number>> = {};
  if (!ids.length) return counts;
  // The ids go as one JSON value: D1 takes at most 100 bound values in a query.
  const { results } = await db.prepare('SELECT page, kind, COUNT(*) AS n FROM stamps WHERE page IN (SELECT value FROM json_each(?)) GROUP BY page, kind').bind(JSON.stringify(ids)).all<{ page: string; kind: string; n: number }>();
  for (const r of results) (counts[r.page] ??= {})[r.kind] = r.n;
  return counts;
}
const summary = (r: Row, stamps: Record<string, Record<string, number>>, isAdmin = false) => ({
  id: r.id, number: r.number, name: r.name, paper: r.paper, country: r.country, created: r.created, reply: r.reply,
  stamps: stamps[r.id] ?? {},
  ...(isAdmin ? { hidden: !!r.hidden, deleted: r.deleted, reports: r.reports } : {}),
});

/** A whole number from the address (SQLite refuses any other LIMIT). */
const whole = (url: URL, name: string, otherwise: number) => { const n = Math.ceil(Number(url.searchParams.get(name))); return Number.isSafeInteger(n) && n > 0 ? n : otherwise; };

async function list(url: URL, env: Env) {
  const before = whole(url, 'before', Number.MAX_SAFE_INTEGER);
  const limit = Math.min(whole(url, 'limit', 12), 48);
  const db = env.GUESTBOOK;
  const { results } = await db.prepare(`SELECT ${fields} FROM pages WHERE hidden = 0 AND deleted IS NULL AND number < ? ORDER BY number DESC LIMIT ?`).bind(before, limit).all<Row>();
  const total = await db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(number), 0) AS last FROM pages WHERE hidden = 0 AND deleted IS NULL').first<{ n: number; last: number }>();
  const stamps = await stampsFor(db, results.map((r) => r.id));
  return json({ pages: results.map((r) => summary(r, stamps)), total: total?.n ?? 0, last: total?.last ?? 0 }, 200, 'public, max-age=15');
}

async function one(pageId: string, env: Env) {
  const db = env.GUESTBOOK;
  const row = await db.prepare(`SELECT ${fields}, doc FROM pages WHERE id = ? AND hidden = 0 AND deleted IS NULL`).bind(pageId).first<Row & { doc: string }>();
  if (!row) return fail(404, 'No such page');
  const stamps = await stampsFor(db, [row.id]);
  return json({ ...summary(row, stamps), doc: JSON.parse(row.doc) }, 200, 'public, max-age=15');
}

/** A page's picture. In the back office (`any`) that of a hidden or deleted page too, kept by no cache. */
async function thumb(pageId: string, env: Env, any = false) {
  const row = await env.GUESTBOOK.prepare('SELECT thumb, thumb_type FROM pages WHERE id = ?' + (any ? '' : ' AND hidden = 0 AND deleted IS NULL')).bind(pageId).first<{ thumb: ArrayBuffer | number[] | null; thumb_type: string | null }>();
  if (!row?.thumb || !row.thumb_type) return fail(404, 'No picture');
  return picture(toBuffer(row.thumb), row.thumb_type, any ? 'private, no-store' : 'public, max-age=300');
}

async function image(imageId: string, env: Env) {
  const row = await env.GUESTBOOK.prepare('SELECT i.data, i.type FROM images i JOIN pages p ON p.id = i.page WHERE i.id = ? AND p.hidden = 0 AND p.deleted IS NULL').bind(imageId).first<{ data: ArrayBuffer | number[]; type: string }>();
  if (!row) return fail(404, 'No such picture');
  return picture(toBuffer(row.data), row.type, 'public, max-age=86400');
}
// D1 hands BLOBs back as arrays of numbers.
const toBuffer = (data: ArrayBuffer | number[]) => (data instanceof ArrayBuffer ? data : new Uint8Array(data).buffer);

// ---------- writing ----------
async function sign(request: Request, env: Env) {
  if (!sitekey(env)) return fail(503, 'The guest book is not open yet');
  const length = Number(request.headers.get('content-length') ?? 0);
  // Browsers always say how big a form is; a request that won't is not read at all.
  if (!length) return fail(411, 'Could not read the page');
  if (length > MAX_DOC_BYTES + MAX_IMAGES * MAX_IMAGE_BYTES + MAX_THUMB_BYTES + 64_000) return fail(413, 'That page is too heavy');
  let form: FormData;
  try { form = await request.formData(); } catch { return fail(400, 'Could not read the page'); }
  if (!(await human(form.get('turnstile'), request, env))) return fail(403, 'The person check didn’t pass. Tick the box again, then sign');

  const name = cleanName(form.get('name'));
  if (!name) return fail(400, 'Write your name (up to 40 characters)');
  const raw = form.get('doc');
  if (typeof raw !== 'string' || raw.length > MAX_DOC_BYTES) return fail(413, 'That page is too big');
  let doc: Doc;
  try { doc = JSON.parse(raw); } catch { return fail(400, 'Could not read the page'); }
  const problem = validate(doc);
  if (problem) return fail(400, 'This page could not be kept: ' + problem);
  if (!doc.items.length) return fail(400, 'The page is empty');

  const ip = await guest(request, env);
  const db = env.GUESTBOOK;
  const now = Date.now();
  const recent = await db.prepare('SELECT SUM(created > ?) AS hour, COUNT(*) AS day FROM pages WHERE ip = ? AND created > ?').bind(now - HOUR, ip, now - 24 * HOUR).first<{ hour: number | null; day: number }>();
  if ((recent?.hour ?? 0) >= 3 || (recent?.day ?? 0) >= 10) return fail(429, 'You have signed a lot today. Come back tomorrow');

  // The pictures: each one the page uses, sent alongside it, really a picture, not too heavy.
  // They get new names here, so one guest can never overwrite another's.
  const used = imagesOf(doc);
  const renamed = new Map<string, string>();
  const files: { id: string; type: string; data: Uint8Array }[] = [];
  for (const old of used) {
    const file = form.get('image:' + old);
    if (!(file instanceof File)) return fail(400, 'A picture on the page did not arrive');
    if (file.size > MAX_IMAGE_BYTES) return fail(413, 'A picture is too heavy');
    const data = new Uint8Array(await file.arrayBuffer());
    const type = sniff(data);
    if (!type) return fail(415, 'Pictures must be PNG, JPEG or WebP');
    const fresh = id(12);
    renamed.set(old, fresh);
    files.push({ id: fresh, type, data });
  }
  for (const it of doc.items) if (it.type === 'image') it.image = renamed.get(it.image)!;

  let thumbData: Uint8Array | null = null, thumbType: string | null = null;
  const t = form.get('thumb');
  if (t instanceof File && t.size <= MAX_THUMB_BYTES) {
    thumbData = new Uint8Array(await t.arrayBuffer());
    thumbType = sniff(thumbData);
    if (!thumbType) thumbData = null;
  }
  const country = form.get('postmark') === 'yes' ? ((request as Request & { cf?: { country?: string } }).cf?.country ?? null) : null;

  const pageId = id(10);
  const text = JSON.stringify(doc);
  await db.batch([
    db.prepare('INSERT INTO pages (id, number, name, paper, doc, thumb, thumb_type, country, ip, created) SELECT ?, COALESCE(MAX(number), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ? FROM pages')
      .bind(pageId, name, doc.paper, text, thumbData, thumbType, country && /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1' ? country : null, ip, now),
    ...files.map((f) => db.prepare('INSERT INTO images (id, page, type, data) VALUES (?, ?, ?, ?)').bind(f.id, pageId, f.type, f.data)),
  ]);
  const row = await db.prepare('SELECT number FROM pages WHERE id = ?').bind(pageId).first<{ number: number }>();
  return json({ id: pageId, number: row?.number ?? 0 }, 201);
}

async function stamp(pageId: string, request: Request, env: Env) {
  const body = await small<{ kind?: string }>(request);
  const kind = body?.kind;
  if (!kind || !(STAMPS as readonly string[]).includes(kind)) return fail(400, 'Unknown stamp');
  const db = env.GUESTBOOK;
  const page = await db.prepare('SELECT id FROM pages WHERE id = ? AND hidden = 0 AND deleted IS NULL').bind(pageId).first();
  if (!page) return fail(404, 'No such page');
  const ip = await guest(request, env);
  const now = Date.now();
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM stamps WHERE ip = ? AND created > ?').bind(ip, now - HOUR).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 60) return fail(429, 'Slow down a little');
  await db.prepare('INSERT OR IGNORE INTO stamps (page, kind, ip, created) VALUES (?, ?, ?, ?)').bind(pageId, kind, ip, now).run();
  const stamps = await stampsFor(db, [pageId]);
  return json({ stamps: stamps[pageId] ?? {} });
}

/** How many have rung the hall's doorbell. */
const rings = async (db: D1Database) => (await db.prepare('SELECT COUNT(*) AS n FROM bells').first<{ n: number }>())?.n ?? 0;
/** Somebody rings: they were here. Each is counted once, however often they ring. */
async function ring(request: Request, env: Env) {
  const { meta } = await env.GUESTBOOK.prepare('INSERT OR IGNORE INTO bells (ip, created) VALUES (?, ?)').bind(await guest(request, env), Date.now()).run();
  return json({ count: await rings(env.GUESTBOOK), first: meta.changes > 0 });
}

async function report(pageId: string, request: Request, env: Env) {
  const body = await small<{ reason?: string; turnstile?: string }>(request);
  if (!(await human(body?.turnstile, request, env))) return fail(403, 'The person check didn’t pass. Try once more');
  const reason = typeof body?.reason === 'string' ? body.reason.slice(0, 200) : '';
  const db = env.GUESTBOOK;
  const page = await db.prepare('SELECT id FROM pages WHERE id = ? AND deleted IS NULL').bind(pageId).first();
  if (!page) return fail(404, 'No such page');
  const ip = await guest(request, env);
  const now = Date.now();
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE ip = ? AND created > ?').bind(ip, now - 24 * HOUR).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 20) return fail(429, 'Thank you, that is plenty for today');
  // (A page Hassan has once put back, or called fine, is his decision: the log knows.)
  const due = "id = ? AND hidden = 0 AND reports >= 3 AND NOT EXISTS (SELECT 1 FROM modlog WHERE page = pages.id AND action = 'show')";
  // All of it or none; and the reports are counted, not added to, so a count that was ever wrong is put right.
  // The log comes before the hiding: once hidden, the page is no longer due.
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO reports (page, ip, reason, created) VALUES (?, ?, ?, ?)').bind(pageId, ip, reason, now),
    db.prepare('UPDATE pages SET reports = (SELECT COUNT(*) FROM reports WHERE page = pages.id) WHERE id = ?').bind(pageId),
    db.prepare(`INSERT INTO modlog (at, actor, action, page, detail) SELECT ?, 'reports', 'hide', id, 'Three people reported it' FROM pages WHERE ${due}`).bind(now, pageId),
    db.prepare(`UPDATE pages SET hidden = 1 WHERE ${due}`).bind(pageId),
  ]);
  return json({ ok: true });
}

// ---------- admin ----------
/** The newest pages, those that wait for a decision first; the desk asks for more (`limit`) to see older ones. */
async function adminList(url: URL, env: Env) {
  const db = env.GUESTBOOK;
  await empty(db);
  const { results } = await db.prepare(`SELECT ${fields} FROM pages ORDER BY (deleted IS NULL AND (reports > 0 OR hidden = 1)) DESC, number DESC LIMIT ?`).bind(Math.min(whole(url, 'limit', 200), 5000)).all<Row>();
  const total = await db.prepare('SELECT COUNT(*) AS n FROM pages').first<{ n: number }>();
  const stamps = await stampsFor(db, results.map((r) => r.id));
  const reasons = await db.prepare('SELECT page, reason, created FROM reports ORDER BY created DESC LIMIT 200').all<{ page: string; reason: string; created: number }>();
  return json({ pages: results.map((r) => summary(r, stamps, true)), total: total?.n ?? 0, reports: reasons.results });
}
async function adminAct(pageId: string, request: Request, env: Env, actor: string) {
  const body = (await request.json().catch(() => null)) as { action?: string; reply?: string } | null;
  const db = env.GUESTBOOK;
  const now = Date.now();
  const action = body?.action;
  if (action === 'erase') {
    // Only what is in the bin: a page is never lost at the first press. The log says so before the page is gone.
    const [written] = await db.batch([
      db.prepare("INSERT INTO modlog (at, actor, action, page) SELECT ?, ?, 'erase', id FROM pages WHERE id = ? AND deleted IS NOT NULL").bind(now, actor, pageId),
      ...erase(db, 'deleted IS NOT NULL AND id = ?', pageId),
    ]);
    return written.meta.changes ? json({ ok: true }) : fail(409, 'Only a deleted page can be erased');
  }
  const statements: Record<string, D1PreparedStatement> = {
    hide: db.prepare('UPDATE pages SET hidden = 1 WHERE id = ?').bind(pageId),
    show: db.prepare('UPDATE pages SET hidden = 0, reports = 0 WHERE id = ?').bind(pageId),
    delete: db.prepare('UPDATE pages SET deleted = ? WHERE id = ?').bind(now, pageId),
    restore: db.prepare('UPDATE pages SET deleted = NULL WHERE id = ?').bind(pageId),
    reply: db.prepare('UPDATE pages SET reply = ? WHERE id = ?').bind(typeof body?.reply === 'string' && body.reply.trim() ? body.reply.trim().slice(0, 280) : null, pageId),
  };
  if (!action || !statements[action]) return fail(400, 'Unknown action');
  if (!(await db.prepare('SELECT id FROM pages WHERE id = ?').bind(pageId).first())) return fail(404, 'No such page');
  // All of it or none: the log is not only read, it also keeps a page that was put back from being hidden again.
  await db.batch([
    statements[action],
    ...(action === 'show' ? [db.prepare('DELETE FROM reports WHERE page = ?').bind(pageId)] : []),
    db.prepare('INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, ?, ?, ?)').bind(now, actor, action, pageId, action === 'reply' ? (body?.reply ?? '').slice(0, 280) : null),
  ]);
  return json({ ok: true });
}
async function adminLog(env: Env) {
  const { results } = await env.GUESTBOOK.prepare('SELECT m.*, p.name FROM modlog m LEFT JOIN pages p ON p.id = m.page ORDER BY m.id DESC LIMIT 300').all();
  return json({ log: results });
}

// ---------- the router ----------
export async function handle(request: Request, env: Env): Promise<Response> {
  if (!env.GUESTBOOK) return fail(503, 'The guest book is not open yet');
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/guestbook\/?/, '').split('/').filter(Boolean);
  const method = request.method;
  // Writes only from this site's own pages.
  if (method !== 'GET' && method !== 'HEAD') {
    if (!fromHere(request)) return fail(403, 'Not from here');
  }
  try {
    await ensure(env.GUESTBOOK);
    // Awaited here, so that whatever goes wrong in any route is caught below.
    return await route(request, env, url, parts, method);
  } catch (error) {
    console.error('guestbook', error);
    return fail(500, 'The guest book couldn’t do that just now. Try again in a minute');
  }
}
async function route(request: Request, env: Env, url: URL, [a, b, c, d, e]: string[], method: string): Promise<Response> {
  if (method === 'GET' && a === 'config' && !b) return json({ sitekey: sitekey(env) }, 200, 'public, max-age=300');
  if (method === 'GET' && a === 'pages' && !b) return list(url, env);
  if (method === 'GET' && a === 'pages' && b && !c) return one(b, env);
  if (method === 'GET' && a === 'pages' && b && c === 'thumb') return thumb(b, env);
  if (method === 'GET' && a === 'images' && b) return image(b, env);
  if (a === 'bell' && !b && method === 'GET') return json({ count: await rings(env.GUESTBOOK) }, 200, 'public, max-age=60');
  if (a === 'bell' && !b && method === 'POST') return ring(request, env);
  if (a === 'water' && b && !c) return water(b, request, env);
  if (a === 'year' && !c) return year(b, request, env);
  if (method === 'POST' && a === 'pages' && !b) return sign(request, env);
  if (method === 'POST' && a === 'pages' && b && c === 'stamp') return stamp(b, request, env);
  if (method === 'POST' && a === 'pages' && b && c === 'report') return report(b, request, env);
  if (a === 'admin' && b === 'login' && method === 'POST') return login(request, env);
  if (a === 'admin' && b === 'logout' && method === 'POST') return logout();
  if (a === 'admin') {
    const actor = await admin(request, env);
    if (!actor) return fail(401, 'Sign in first');
    if (method === 'GET' && b === 'pages' && c && d === 'thumb') return thumb(c, env, true);
    if (method === 'GET' && b === 'pages') return adminList(url, env);
    if (method === 'POST' && b === 'pages' && c) return adminAct(c, request, env, actor);
    if (method === 'GET' && b === 'log') return adminLog(env);
    if (method === 'GET' && b === 'messages') return listMessages(env);
    if (method === 'POST' && b === 'messages' && c) {
      return actOnMessage(c, request, env, (action, detail) => env.GUESTBOOK.prepare('INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, ?, ?, ?)').bind(Date.now(), actor, action, c, detail).run());
    }
    if (b === 'rooms' && c) {
      return rooms([c, d, e], request, env, (detail) => env.GUESTBOOK.prepare("INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, 'room', ?, ?)").bind(Date.now(), actor, c, detail).run());
    }
  }
  return fail(404, 'Nothing here');
}
