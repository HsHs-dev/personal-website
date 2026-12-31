/**
 * The watering can at the end of a Garden note. One visitor can water a note ten times, which is what it takes to
 * flower; what the page shows is how many people have. What is kept is how many times, beside a salted hash of their address (visitor.ts), never the address.
 */
import { CANS } from '../src/content/water';
import { fail, guest, HOUR, json, small, type Env } from './visitor';

export const waterTable = 'CREATE TABLE IF NOT EXISTS waterings (note TEXT NOT NULL, ip TEXT NOT NULL, cans INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (note, ip))';
export const waterIndex = 'CREATE INDEX IF NOT EXISTS waterings_ip ON waterings(ip, created)';

const people = async (db: D1Database, note: string) => (await db.prepare('SELECT COUNT(*) AS n FROM waterings WHERE note = ?').bind(note).first<{ n: number }>())?.n ?? 0;

/** GET: how many people have watered a note. POST { cans }: so many more, from this visitor. */
export async function water(note: string, request: Request, env: Env & { ASSETS?: Fetcher }): Promise<Response> {
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(note)) return fail(404, 'No such note');
  const db = env.GUESTBOOK;
  if (request.method === 'GET') return json({ count: await people(db, note) }, 200, 'public, max-age=30');
  if (request.method !== 'POST') return fail(405, 'Not like that');
  const cans = (await small<{ cans?: number }>(request))?.cans;
  if (!Number.isInteger(cans) || cans! < 1 || cans! > CANS) return fail(400, 'That is no amount of water');
  const ip = await guest(request, env), now = Date.now();
  if (!(await db.prepare('SELECT cans FROM waterings WHERE note = ? AND ip = ?').bind(note, ip).first())) {
    // A first can: only for a note that there is, and not for sixty of them in an hour.
    const recent = await db.prepare('SELECT COUNT(*) AS n FROM waterings WHERE ip = ? AND created > ?').bind(ip, now - HOUR).first<{ n: number }>();
    if ((recent?.n ?? 0) >= 60) return fail(429, 'Slow down a little');
    if (env.ASSETS && !(await env.ASSETS.fetch(new URL(`/garden/${note}/`, request.url))).ok) return fail(404, 'No such note');
  }
  await db.prepare('INSERT INTO waterings (note, ip, cans, created) VALUES (?, ?, ?, ?) ON CONFLICT (note, ip) DO UPDATE SET cans = MIN(?, cans + excluded.cans)').bind(note, ip, cans, now, CANS).run();
  return json({ count: await people(db, note) });
}
