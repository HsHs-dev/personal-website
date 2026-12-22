/**
 * The guest book's back end: a Cloudflare Pages Function over a D1 database (functions/api/guestbook).
 *
 * Pages go up the moment they are signed (Hassan's choice), so the defences are in the doorway:
 *   - Turnstile proves a person is signing; without its secret configured, signing is closed.
 *   - A guest may sign 3 pages an hour, 10 a day; stamps and reports are limited too.
 *   - Everything a guest sends is checked against the page format (src/guestbook/doc.ts); pictures
 *     must really be WebP, PNG or JPEG, and are served back with headers that stop them being run.
 *   - Three reports from different people hide a page until Hassan looks at it.
 *   - The admin routes only answer to a Cloudflare Access login (verified here, not trusted from a
 *     header), and every admin or automatic action is written to a log that can undo it.
 * Guests are told apart by a salted hash of their address, never the address itself.
 */
import { cleanName, MAX_IMAGE_BYTES, MAX_IMAGES, MAX_THUMB_BYTES, MAX_DOC_BYTES, validate, type Doc } from '../src/guestbook/doc';

export interface Env {
  GUESTBOOK: D1Database;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITEKEY?: string;
  IP_SALT?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAIL?: string;
  /** "1" only in local development: allows Cloudflare's test Turnstile keys. */
  GUESTBOOK_DEV?: string;
}

const TEST_SITEKEY = '1x00000000000000000000AA';
const TEST_SECRET = '1x0000000000000000000000000000000AA';
const STAMPS = ['heart', 'star', 'plus'] as const;
const HOUR = 3600_000;

const schema = [
  `CREATE TABLE IF NOT EXISTS pages (id TEXT PRIMARY KEY, number INTEGER NOT NULL UNIQUE, name TEXT NOT NULL, paper TEXT NOT NULL, doc TEXT NOT NULL, thumb BLOB, thumb_type TEXT, country TEXT, ip TEXT NOT NULL, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, deleted INTEGER, reply TEXT, reports INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS pages_number ON pages(number)`,
  `CREATE INDEX IF NOT EXISTS pages_ip ON pages(ip, created)`,
  `CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, page TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stamps (page TEXT NOT NULL, kind TEXT NOT NULL, ip TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (page, kind, ip))`,
  `CREATE INDEX IF NOT EXISTS stamps_ip ON stamps(ip, created)`,
  `CREATE TABLE IF NOT EXISTS reports (page TEXT NOT NULL, ip TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (page, ip))`,
  `CREATE TABLE IF NOT EXISTS modlog (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, page TEXT NOT NULL, detail TEXT)`,
];
let ready: Promise<unknown> | null = null;
const ensure = (db: D1Database) => (ready ??= db.batch(schema.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; }));

// ---------- small helpers ----------
const json = (body: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
const fail = (status: number, error: string) => json({ error }, status);
const id = (n = 10) => {
  const abc = 'abcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => abc[b % abc.length]).join('');
};
async function hash(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const guest = (request: Request, env: Env) => hash((env.IP_SALT ?? 'hds-guestbook') + '|' + (request.headers.get('cf-connecting-ip') ?? 'local'));

/** What a file really is, by its first bytes (never by what the browser claims). */
function sniff(bytes: Uint8Array): string | null {
  if (bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  return null;
}
const picture = (data: ArrayBuffer, type: string, cache: string) =>
  new Response(data, { headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'content-disposition': 'inline' } });

// ---------- Turnstile ----------
function sitekey(env: Env) {
  if (env.TURNSTILE_SITEKEY) return env.TURNSTILE_SITEKEY;
  return env.GUESTBOOK_DEV === '1' ? TEST_SITEKEY : null;
}
async function human(token: unknown, request: Request, env: Env): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET ?? (env.GUESTBOOK_DEV === '1' ? TEST_SECRET : null);
  if (!secret || typeof token !== 'string' || !token || token.length > 2048) return false;
  // Cloudflare's test widget always hands out this token; in development it is all we check.
  if (secret === TEST_SECRET) return env.GUESTBOOK_DEV === '1' && token === 'XXXX.DUMMY.TOKEN.XXXX';
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const out = (await res.json()) as { success?: boolean; hostname?: string };
    if (!out.success) return false;
    // The token must have been made on this site, not lifted from another.
    if (secret !== TEST_SECRET && out.hostname !== new URL(request.url).hostname) return false;
    return true;
  } catch {
    return false;
  }
}

// ---------- Cloudflare Access (the admin's login) ----------
type Jwk = JsonWebKey & { kid?: string };
let certs: { at: number; keys: Jwk[] } | null = null;
const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
/** The signed-in admin's email, or null. Fails closed: with Access not configured, nobody is admin. */
export async function admin(request: Request, env: Env): Promise<string | null> {
  const team = env.ACCESS_TEAM_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (!team || !env.ACCESS_AUD || !env.ADMIN_EMAIL) return null;
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return null;
  const [head, body, sig] = token.split('.');
  if (!head || !body || !sig) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(head))) as { alg?: string; kid?: string };
    const claims = JSON.parse(new TextDecoder().decode(b64url(body))) as { aud?: string | string[]; exp?: number; nbf?: number; iss?: string; email?: string };
    if (header.alg !== 'RS256') return null;
    if (!certs || Date.now() - certs.at > HOUR) {
      const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
      certs = { at: Date.now(), keys: ((await res.json()) as { keys: Jwk[] }).keys };
    }
    const jwk = certs.keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(head + '.' + body));
    if (!ok) return null;
    const now = Date.now() / 1000;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(env.ACCESS_AUD) || !claims.exp || claims.exp < now || (claims.nbf && claims.nbf > now + 60)) return null;
    if (claims.iss !== `https://${team}`) return null;
    if (claims.email?.toLowerCase() !== env.ADMIN_EMAIL.toLowerCase()) return null;
    return claims.email;
  } catch {
    return null;
  }
}

// ---------- reading ----------
type Row = { id: string; number: number; name: string; paper: string; country: string | null; created: number; reply: string | null; hidden: number; deleted: number | null; reports: number };
const fields = 'id, number, name, paper, country, created, reply, hidden, deleted, reports';
async function stampsFor(db: D1Database, ids: string[]) {
  const counts: Record<string, Record<string, number>> = {};
  if (!ids.length) return counts;
  const { results } = await db.prepare(`SELECT page, kind, COUNT(*) AS n FROM stamps WHERE page IN (${ids.map(() => '?').join(',')}) GROUP BY page, kind`).bind(...ids).all<{ page: string; kind: string; n: number }>();
  for (const r of results) (counts[r.page] ??= {})[r.kind] = r.n;
  return counts;
}
const summary = (r: Row, stamps: Record<string, Record<string, number>>, isAdmin = false) => ({
  id: r.id, number: r.number, name: r.name, paper: r.paper, country: r.country, created: r.created, reply: r.reply,
  stamps: stamps[r.id] ?? {},
  ...(isAdmin ? { hidden: !!r.hidden, deleted: r.deleted, reports: r.reports } : {}),
});

async function list(url: URL, env: Env) {
  const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 12, 1), 48);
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

async function thumb(pageId: string, env: Env) {
  const row = await env.GUESTBOOK.prepare('SELECT thumb, thumb_type FROM pages WHERE id = ? AND hidden = 0 AND deleted IS NULL').bind(pageId).first<{ thumb: ArrayBuffer | number[] | null; thumb_type: string | null }>();
  if (!row?.thumb || !row.thumb_type) return fail(404, 'No picture');
  return picture(toBuffer(row.thumb), row.thumb_type, 'public, max-age=300');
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
  if (length > MAX_DOC_BYTES + MAX_IMAGES * MAX_IMAGE_BYTES + MAX_THUMB_BYTES + 64_000) return fail(413, 'That page is too heavy');
  let form: FormData;
  try { form = await request.formData(); } catch { return fail(400, 'Could not read the page'); }
  if (!(await human(form.get('turnstile'), request, env))) return fail(403, 'Please confirm you are a person and try again');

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
  const used = [...new Set(doc.items.flatMap((it) => (it.type === 'image' ? [it.image] : [])))];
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
  const body = (await request.json().catch(() => null)) as { kind?: string } | null;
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

async function report(pageId: string, request: Request, env: Env) {
  const body = (await request.json().catch(() => null)) as { reason?: string } | null;
  const reason = typeof body?.reason === 'string' ? body.reason.slice(0, 200) : '';
  const db = env.GUESTBOOK;
  const page = await db.prepare('SELECT id FROM pages WHERE id = ? AND deleted IS NULL').bind(pageId).first();
  if (!page) return fail(404, 'No such page');
  const ip = await guest(request, env);
  const now = Date.now();
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE ip = ? AND created > ?').bind(ip, now - 24 * HOUR).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 20) return fail(429, 'Thank you, that is plenty for today');
  const added = await db.prepare('INSERT OR IGNORE INTO reports (page, ip, reason, created) VALUES (?, ?, ?, ?)').bind(pageId, ip, reason, now).run();
  if (added.meta.changes) {
    await db.prepare('UPDATE pages SET reports = reports + 1 WHERE id = ?').bind(pageId).run();
    const hid = await db.prepare('UPDATE pages SET hidden = 1 WHERE id = ? AND hidden = 0 AND reports >= 3').bind(pageId).run();
    if (hid.meta.changes) await db.prepare('INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, ?, ?, ?)').bind(now, 'reports', 'hide', pageId, 'Three people reported it').run();
  }
  return json({ ok: true });
}

// ---------- admin ----------
async function adminList(env: Env) {
  const db = env.GUESTBOOK;
  const { results } = await db.prepare(`SELECT ${fields} FROM pages ORDER BY (hidden = 1 AND deleted IS NULL) DESC, number DESC LIMIT 200`).all<Row>();
  const stamps = await stampsFor(db, results.map((r) => r.id));
  const reasons = await db.prepare('SELECT page, reason, created FROM reports ORDER BY created DESC LIMIT 200').all<{ page: string; reason: string; created: number }>();
  return json({ pages: results.map((r) => summary(r, stamps, true)), reports: reasons.results });
}
async function adminAct(pageId: string, request: Request, env: Env, actor: string) {
  const body = (await request.json().catch(() => null)) as { action?: string; reply?: string } | null;
  const db = env.GUESTBOOK;
  const now = Date.now();
  const action = body?.action;
  const statements: Record<string, D1PreparedStatement> = {
    hide: db.prepare('UPDATE pages SET hidden = 1 WHERE id = ?').bind(pageId),
    show: db.prepare('UPDATE pages SET hidden = 0, reports = 0 WHERE id = ?').bind(pageId),
    delete: db.prepare('UPDATE pages SET deleted = ? WHERE id = ?').bind(now, pageId),
    restore: db.prepare('UPDATE pages SET deleted = NULL WHERE id = ?').bind(pageId),
    reply: db.prepare('UPDATE pages SET reply = ? WHERE id = ?').bind(typeof body?.reply === 'string' && body.reply.trim() ? body.reply.trim().slice(0, 280) : null, pageId),
  };
  if (!action || !statements[action]) return fail(400, 'Unknown action');
  const done = await statements[action].run();
  if (!done.meta.changes) return fail(404, 'No such page');
  if (action === 'show') await db.prepare('DELETE FROM reports WHERE page = ?').bind(pageId).run();
  await db.prepare('INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, ?, ?, ?)').bind(now, actor, action, pageId, action === 'reply' ? (body?.reply ?? '').slice(0, 280) : null).run();
  return json({ ok: true });
}
async function adminLog(env: Env) {
  const { results } = await env.GUESTBOOK.prepare('SELECT * FROM modlog ORDER BY id DESC LIMIT 300').all();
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
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) return fail(403, 'Not from here');
  }
  try {
    await ensure(env.GUESTBOOK);
    const [a, b, c] = parts;
    if (method === 'GET' && a === 'config' && !b) return json({ sitekey: sitekey(env) }, 200, 'public, max-age=300');
    if (method === 'GET' && a === 'pages' && !b) return list(url, env);
    if (method === 'GET' && a === 'pages' && b && !c) return one(b, env);
    if (method === 'GET' && a === 'pages' && b && c === 'thumb') return thumb(b, env);
    if (method === 'GET' && a === 'images' && b) return image(b, env);
    if (method === 'POST' && a === 'pages' && !b) return sign(request, env);
    if (method === 'POST' && a === 'pages' && b && c === 'stamp') return stamp(b, request, env);
    if (method === 'POST' && a === 'pages' && b && c === 'report') return report(b, request, env);
    if (a === 'admin') {
      const actor = await admin(request, env);
      if (!actor) return fail(401, 'Only Hassan can open this');
      if (method === 'GET' && b === 'pages') return adminList(env);
      if (method === 'POST' && b === 'pages' && c) return adminAct(c, request, env, actor);
      if (method === 'GET' && b === 'log') return adminLog(env);
    }
    return fail(404, 'Nothing here');
  } catch (error) {
    console.error('guestbook', error);
    return fail(500, 'Something went wrong in the guest book');
  }
}
