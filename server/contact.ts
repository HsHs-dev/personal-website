/**
 * The letterbox: letters written on the contact page. Each one is kept in the database first and then
 * emailed to Hassan, so a letter is never lost because a mail didn't go; he can read them all in the back
 * office too. A person must be writing it (Turnstile), and one visitor can post 3 an hour, 10 a day.
 *
 * The emails go through Resend. Its shared sender delivers only to the address the account was opened
 * with, which is all this needs: every letter is to Hassan. Replying to one answers whoever wrote it.
 */
import { countryName, findStamp, smallPicture, stampsFrom } from '../src/site/contact/stamps';
import { MAX_EMAIL, MAX_MESSAGE, checkCard, type Card } from '../src/site/contact/card';
import { fail, fromHere, guest, hash, HOUR, human, id, json, sitekey, type Env } from './visitor';

const HASSAN = 'officialhassansmail@gmail.com', SITE = 'https://hshsdev.pages.dev';

let ready: Promise<unknown> | null = null;
const ensure = (db: D1Database) => (ready ??= db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT, message TEXT NOT NULL, stamp TEXT NOT NULL, country TEXT, ip TEXT NOT NULL, created INTEGER NOT NULL, mailed INTEGER NOT NULL DEFAULT 0)'),
  db.prepare('CREATE INDEX IF NOT EXISTS messages_ip ON messages(ip, created)'),
]).then(async () => {
  // What came later: when a letter was read, and what was answered.
  const { results } = await db.prepare("SELECT name FROM pragma_table_info('messages')").all<{ name: string }>();
  const has = new Set(results.map((r) => r.name));
  for (const column of ['seen INTEGER', 'answered INTEGER', 'answer TEXT']) if (!has.has(column.split(' ')[0])) await db.prepare('ALTER TABLE messages ADD COLUMN ' + column).run();
}).catch((e) => { ready = null; throw e; }));

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** The card as an email. Everything a visitor wrote goes in as text, never as markup. */
export function letter(card: Card, country: string | null, key = '') {
  const from = country ? `${card.name}, ${countryName(country)}` : card.name, stamp = findStamp(card.stamp);
  const about = stamp ? `The stamp: ${stamp.name}, ${countryName(stamp.country)}, ${stamp.year}` : '';
  const answer = card.email ? 'Reply to this email and it goes to them: ' + card.email : 'They left no address, so there is no way to write back.', desk = `${SITE}/admin/${key ? '#' + key : ''}`;
  const first = card.message.replace(/\s+/g, ' ').trim();
  return {
    from: 'Hassan’s letterbox <onboarding@resend.dev>',
    to: [HASSAN],
    ...(card.email ? { reply_to: card.email } : {}),
    subject: `Letter from ${card.name}: ${first.length > 60 ? first.slice(0, 59).trimEnd() + '…' : first}`,
    text: `${card.message}\n\n${from}${about ? '\n\n' + about : ''}\n\n${answer}\n\nIn the back office: ${desk}`,
    html: `<div style="max-width:560px;padding:24px;background:#f7f0df;color:#1f3a6b;font:18px/1.6 Georgia,serif"><p dir="auto" style="margin:0 0 24px;white-space:pre-wrap">${escape(card.message)}</p><p dir="auto" style="margin:0">${escape(from)}</p>${stamp ? `<p style="margin:24px 0 0"><img src="${SITE}${smallPicture(stamp.id)}" alt="" width="96"><br><small>${escape(about)}</small></p>` : ''}</div><p style="max-width:560px;color:#666;font:14px/1.5 Arial,sans-serif">${escape(answer)}<br><a href="${desk}">Open it in the back office</a></p>`,
  };
}

async function mail(card: Card, country: string | null, key: string, env: Env): Promise<boolean> {
  if (!env.RESEND_API_KEY) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // (The same letter sent twice by a shaky connection is one email.)
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json', 'idempotency-key': 'card-' + key },
      body: JSON.stringify(letter(card, country, key)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error('letterbox: the email was refused', res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (error) {
    console.error('letterbox: the email did not go', error);
    return false;
  }
}

async function post(request: Request, env: Env) {
  if (!sitekey(env)) return fail(503, 'The letterbox is shut for now. Email me instead');
  const length = Number(request.headers.get('content-length') ?? 0);
  if (!length) return fail(411, 'Could not read the letter');
  if (length > MAX_MESSAGE * 4 + MAX_EMAIL + 4000) return fail(413, 'That letter is too long');
  const body = (await request.json().catch(() => null)) as (Partial<Record<keyof Card | 'turnstile', unknown>>) | null;
  const { card, problems } = checkCard(body ?? {});
  if (!card) return fail(400, Object.values(problems)[0]);
  if (!(await human(body?.turnstile, request, env))) return fail(403, 'The person check didn’t pass. Try once more');

  const db = env.GUESTBOOK, ip = await guest(request, env), now = Date.now(), key = id(12);
  const recent = await db.prepare('SELECT SUM(created > ?) AS hour, COUNT(*) AS day FROM messages WHERE ip = ? AND created > ?').bind(now - HOUR, ip, now - 24 * HOUR).first<{ hour: number | null; day: number }>();
  if ((recent?.hour ?? 0) >= 3 || (recent?.day ?? 0) >= 10) return fail(429, 'You have posted a few already. Try again later, or email me');
  const country = whereFrom(request);
  // A letter goes with a stamp of the country it is posted from. (The page offers no other.)
  const own = stampsFrom(country);
  if (card.stamp && !own.some(({ id }) => id === card.stamp)) card.stamp = own[0].id;
  await db.prepare('INSERT INTO messages (id, name, email, message, stamp, country, ip, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(key, card.name, card.email || null, card.message, card.stamp, country, ip, now).run();
  if (await mail(card, country, key, env)) await db.prepare('UPDATE messages SET mailed = 1 WHERE id = ?').bind(key).run();
  return json({ ok: true }, 201);
}

/** The country Cloudflare says a request comes from (not kept, unless a letter is posted). */
function whereFrom(request: Request) {
  const at = (request as Request & { cf?: { country?: string } }).cf?.country;
  return at && /^[A-Z]{2}$/.test(at) && at !== 'XX' && at !== 'T1' ? at : null;
}

/** GET /api/contact: which country's stamp to put on the envelope. POST: one letter. */
export async function handleContact(request: Request, env: Env): Promise<Response> {
  if (request.method === 'GET') return json({ country: whereFrom(request) });
  if (request.method !== 'POST') return fail(405, 'Only letters here');
  if (!fromHere(request)) return fail(403, 'Not from here');
  if (!env.GUESTBOOK) return fail(503, 'The letterbox is shut for now. Email me instead');
  try {
    await ensure(env.GUESTBOOK);
    return await post(request, env);
  } catch (error) {
    console.error('letterbox', error);
    return fail(500, 'The letter couldn’t be posted just now. Try again in a minute, or email me');
  }
}

// ---------- the back office (its routes, and the password in front of them, are in guestbook.ts) ----------
const canSend = (env: Env) => !!(env.RESEND_API_KEY && env.MAIL_FROM);
export async function listMessages(env: Env) {
  await ensure(env.GUESTBOOK);
  const { results } = await env.GUESTBOOK.prepare('SELECT id, name, email, message, stamp, country, created, mailed, seen, answered, answer FROM messages ORDER BY created DESC LIMIT 500').all();
  return json({ messages: results, canSend: canSend(env) });
}

const MAX_ANSWER = 10_000;
/**
 * One letter: seen, unseen, delete, or answer. With `send` the answer is emailed from here (it needs
 * MAIL_FROM); without, Hassan sent it himself from Gmail and it is only written down.
 */
export async function actOnMessage(key: string, request: Request, env: Env, note: (action: string, detail: string) => Promise<unknown>) {
  await ensure(env.GUESTBOOK);
  const body = (await request.json().catch(() => null)) as { action?: string; text?: string; send?: boolean } | null;
  const db = env.GUESTBOOK, now = Date.now();
  const row = await db.prepare('SELECT name, email, message FROM messages WHERE id = ?').bind(key).first<{ name: string; email: string | null; message: string }>();
  if (!row) return fail(404, 'No such letter');
  switch (body?.action) {
    case 'seen': await db.prepare('UPDATE messages SET seen = COALESCE(seen, ?) WHERE id = ?').bind(now, key).run(); break;
    case 'unseen': await db.prepare('UPDATE messages SET seen = NULL WHERE id = ?').bind(key).run(); break;
    case 'delete': await db.prepare('DELETE FROM messages WHERE id = ?').bind(key).run(); await note('letter:delete', row.name); break;
    case 'answer': {
      const text = typeof body.text === 'string' ? body.text.replace(/\r\n?/g, '\n').trim() : '';
      if (!text) return fail(400, 'The answer is still empty');
      if (text.length > MAX_ANSWER) return fail(413, 'That answer is too long');
      if (body.send) {
        if (!canSend(env)) return fail(503, 'Answers can’t be sent from here yet');
        if (!row.email) return fail(400, 'They left no address');
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json', 'idempotency-key': `answer-${key}-${await hash(text)}` },
          body: JSON.stringify({ from: env.MAIL_FROM, to: [row.email], reply_to: HASSAN, bcc: [HASSAN], subject: 'Re: your letter', text: `${text}\n\n${row.message.split('\n').map((l) => '> ' + l).join('\n')}` }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
        if (!res?.ok) { console.error('letterbox: an answer was refused', res?.status); return fail(502, 'The answer didn’t go. It is still here: try again in a minute'); }
      }
      await db.prepare('UPDATE messages SET answered = ?, answer = ?, seen = COALESCE(seen, ?) WHERE id = ?').bind(now, text, now, key).run();
      await note('letter:answer', row.name);
      break;
    }
    default: return fail(400, 'Unknown action');
  }
  return json({ ok: true, at: now });
}
