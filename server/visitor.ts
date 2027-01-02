/**
 * What the guest book and the letterbox (the contact page) share: their settings, their answers, how a
 * visitor is told apart from others, and the check that they are a person.
 */
export interface Env {
  GUESTBOOK: D1Database;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITEKEY?: string;
  IP_SALT?: string;
  /** The back office's password (a secret, at least 11 characters; without it the back office is shut). */
  ADMIN_PASSWORD?: string;
  /** Resend's key (a secret, allowed to send only): the postcards from the contact page become emails. */
  RESEND_API_KEY?: string;
  /**
   * Who answers from the back office are from, once Hassan has a domain of his own that Resend knows
   * ("Hassan Siddig <hello@…>"). Without it Resend may write only to himself, so answers go through Gmail.
   */
  MAIL_FROM?: string;
  /**
   * GitHub's key (a secret; a fine-grained token that can write the contents of this one repository, and nothing
   * else): what is written in the back office's rooms is published with it. Without it the rooms can only be tried,
   * and the Garden has no year's bed (year.ts asks for what anybody can see on my profile).
   */
  GITHUB_KEY?: string;
  /** Google Books' free key (optional): without it Google answers the desk's searches only now and then. */
  GOOGLE_BOOKS_KEY?: string;
  /** "1" only in local development: allows Cloudflare's test Turnstile keys. */
  GUESTBOOK_DEV?: string;
}

const TEST_SITEKEY = '1x00000000000000000000AA';
const TEST_SECRET = '1x0000000000000000000000000000000AA';
export const HOUR = 3600_000;

// ---------- small helpers ----------
export const json = (body: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
export const fail = (status: number, error: string) => json({ error }, status);
export const id = (n = 10) => {
  const abc = 'abcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => abc[b % abc.length]).join('');
};
export async function hash(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}
/**
 * What tells one visitor from another in an address: all of an IPv4 one, the first half (the /64) of an
 * IPv6 one. A home is given at least a whole /64, and could otherwise be a new person with every request.
 */
export function network(ip: string) {
  if (!ip.includes(':')) return ip;
  // An IPv4 address at the end (::ffff:203.0.113.9) is two groups like the others.
  const hex = ip.toLowerCase().replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) => (a * 256 + +b).toString(16) + ':' + (c * 256 + +d).toString(16));
  // "::" stands for as many zero groups as are missing.
  const [head, tail] = hex.split('::').map((half) => (half ? half.split(':') : []));
  const groups = (tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head).map((group) => group.replace(/^0+(?=.)/, ''));
  if (groups.length === 8 && groups.slice(0, 6).join(':') === '0:0:0:0:0:ffff') return groups.slice(6).map((group) => parseInt(group, 16)).map((n) => (n >> 8) + '.' + (n & 255)).join('.');
  return groups.slice(0, 4).join(':') + '::/64';
}
// The salt must be secret, or every IPv4 address could be hashed and matched in minutes: IP_SALT, else
// the Turnstile secret (always set where signing is open), and a fixed one only in local development.
export const guest = (request: Request, env: Env) => hash((env.IP_SALT ?? env.TURNSTILE_SECRET ?? 'hds-guestbook-dev') + '|' + network(request.headers.get('cf-connecting-ip') || 'local'));

// ---------- Turnstile ----------
export function sitekey(env: Env) {
  if (env.TURNSTILE_SITEKEY) return env.TURNSTILE_SITEKEY;
  return env.GUESTBOOK_DEV === '1' ? TEST_SITEKEY : null;
}
export async function human(token: unknown, request: Request, env: Env): Promise<boolean> {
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
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form, signal: AbortSignal.timeout(10_000) });
    const out = (await res.json()) as { success?: boolean; hostname?: string; 'error-codes'?: string[] };
    if (!out.success) {
      // A stale or made-up token is the visitor's; anything else (a wrong secret, say) is this site's to put right.
      const ours = (out['error-codes'] ?? []).filter((code) => code !== 'timeout-or-duplicate' && code !== 'invalid-input-response');
      if (ours.length) console.error('turnstile', ours.join(', '));
      return false;
    }
    // The token must have been made on this site, not lifted from another.
    if (secret !== TEST_SECRET && out.hostname !== new URL(request.url).hostname) return false;
    return true;
  } catch (error) {
    console.error('turnstile', error);
    return false;
  }
}

/** Writes come only from this site's own pages. ("null", from a sandboxed frame, is not a URL: refused, not a crash.) */
export function fromHere(request: Request) {
  const origin = request.headers.get('origin');
  return !!origin && URL.canParse(origin) && new URL(origin).host === new URL(request.url).host;
}

/** A guess, a stamp or a report with its person check: the longest is the check itself, 2 KB. */
const MAX_SMALL_BYTES = 4096;
/** What a request says, as JSON. Null if that is nothing, or more than this site ever sends (a small one, unless said otherwise). */
export async function small<T>(request: Request, most = MAX_SMALL_BYTES): Promise<T | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    const reader = request.body?.getReader();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > most) { await reader.cancel(); return null; }
      parts.push(value);
    }
    return JSON.parse(await new Blob(parts).text()) as T;
  } catch { return null; }
}
