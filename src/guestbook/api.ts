import type { Doc } from './doc';

/** The guest book's API, from the browser (server/guestbook.ts answers). */
export type Stamp = 'heart' | 'star' | 'plus';
export type PageSummary = { id: string; number: number; name: string; paper: string; country: string | null; created: number; reply: string | null; stamps: Partial<Record<Stamp, number>> };
export type PageFull = PageSummary & { doc: Doc };
export type PageList = { pages: PageSummary[]; total: number; last: number };

async function ask<T>(url: string, init?: RequestInit): Promise<T> {
  const silent = 'The guest book is not answering right now';
  const res = await fetch(url, init).catch(() => { throw new Error(silent); });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((body as { error?: string }).error ?? silent), { status: res.status });
  return body as T;
}

export const listPages = (before?: number, limit = 12) => ask<PageList>(`/api/guestbook/pages?limit=${limit}${before ? `&before=${before}` : ''}`);
export const getPage = (id: string) => ask<PageFull>(`/api/guestbook/pages/${encodeURIComponent(id)}`);
export const config = () => ask<{ sitekey: string | null }>('/api/guestbook/config');
export const thumbUrl = (id: string) => `/api/guestbook/pages/${encodeURIComponent(id)}/thumb`;
export const imageUrl = (id: string) => `/api/guestbook/images/${encodeURIComponent(id)}`;

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
export const stampPage = (id: string, kind: Stamp) => ask<{ stamps: PageSummary['stamps'] }>(`/api/guestbook/pages/${encodeURIComponent(id)}/stamp`, json({ kind }));
export const reportPage = (id: string, reason: string, turnstile: string) => ask<{ ok: true }>(`/api/guestbook/pages/${encodeURIComponent(id)}/report`, json({ reason, turnstile }));

export function signPage(form: FormData) {
  return ask<{ id: string; number: number }>('/api/guestbook/pages', { method: 'POST', body: form });
}

// Which stamps this visitor has pressed (so the buttons show it): kept in this browser only.
const KEY = 'hds-guestbook-stamps';
export function myStamps(): Record<string, Stamp[]> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}
export function rememberStamp(id: string, kind: Stamp) {
  try {
    const all = myStamps();
    all[id] = [...new Set([...(all[id] ?? []), kind])];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* private mode: forget it */ }
}

export const guestNumber = (n: number) => '№ ' + String(n).padStart(4, '0');
export const countryName = (code: string) => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code; } catch { return code; }
};
export const longDay = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
