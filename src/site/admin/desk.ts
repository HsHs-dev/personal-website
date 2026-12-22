/** What the back office reads and does (server/guestbook.ts and server/contact.ts answer). */
export type AdminPage = { id: string; number: number; name: string; created: number; reply: string | null; hidden: boolean; deleted: number | null; reports: number; country: string | null };
export type Report = { page: string; reason: string; created: number };
export type Letter = { id: string; name: string; email: string | null; message: string; stamp: string; country: string | null; created: number; mailed: number; seen: number | null; answered: number | null; answer: string | null };
export type LogEntry = { id: number; at: number; actor: string; action: string; page: string; detail: string | null; name: string | null };
export type Desk = { letters: Letter[]; canSend: boolean; pages: AdminPage[]; reports: Report[]; log: LogEntry[] };

export async function ask<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch('/api/guestbook/admin/' + path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw Object.assign(new Error(answer.error ?? 'The back office isn’t answering right now'), { status: res.status });
  return answer as T;
}
export async function readDesk(): Promise<Desk> {
  const [post, book, history] = await Promise.all([ask<{ messages: Letter[]; canSend: boolean }>('messages'), ask<{ pages: AdminPage[]; reports: Report[] }>('pages'), ask<{ log: LogEntry[] }>('log')]);
  return { letters: post.messages, canSend: post.canSend, pages: book.pages, reports: book.reports, log: history.log };
}

const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
/** "5 minutes ago", "yesterday"; the date itself after a week. */
export function ago(at: number, now = Date.now()) {
  const minutes = Math.round((at - now) / 60_000);
  if (minutes > -1) return 'just now';
  if (minutes > -60) return relative.format(minutes, 'minute');
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), 'hour');
  if (minutes > -60 * 24 * 7) return relative.format(Math.round(minutes / 1440), 'day');
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export const exactly = (at: number) => new Date(at).toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' });

/** One line of the history, in words. */
export function told({ actor, action, name, detail }: LogEntry) {
  const page = name ? `${name}’s page` : 'a page', who = actor === 'reports' ? 'The book' : 'You';
  switch (action) {
    case 'hide': return actor === 'reports' ? `${page} was hidden by itself: three people reported it` : `${who} hid ${page}`;
    case 'show': return `${who} put ${page} back in the book`;
    case 'delete': return `${who} deleted ${page}`;
    case 'restore': return `${who} restored ${page}`;
    case 'reply': return detail?.trim() ? `${who} left a note on ${page}: “${detail.trim()}”` : `${who} took the note off ${page}`;
    case 'letter:answer': return `${who} answered ${detail ?? 'somebody'}’s letter`;
    case 'letter:delete': return `${who} deleted ${detail ?? 'somebody'}’s letter`;
    default: return `${who}: ${action} ${page}`;
  }
}

/** How an answer begins and ends, in the language the letter was written in. */
export function greeting(letter: Pick<Letter, 'name' | 'message'>) {
  const first = letter.name.trim().split(/\s+/)[0], arabic = (letter.message.match(/\p{Script=Arabic}/gu)?.length ?? 0) > letter.message.length / 3;
  return arabic ? `مرحبًا ${first}،\n\n\n\nحسن` : `Hi ${first},\n\n\n\nHassan`;
}

/**
 * Gmail's own "new message" window with everything filled in. What they wrote goes under the answer, as
 * they have no copy of it; an address can only be so long, so a long letter is cut short there.
 */
export function gmailLink(letter: Pick<Letter, 'email' | 'message' | 'created'>, text: string) {
  const day = new Date(letter.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const build = (quote: string) => 'https://mail.google.com/mail/?' + new URLSearchParams({ authuser: 'officialhassansmail@gmail.com', view: 'cm', fs: '1', to: letter.email ?? '', su: 'Re: your letter', body: text + (quote ? `\n\nOn ${day} you wrote:\n` + quote.split('\n').map((line) => '> ' + line).join('\n') : '') });
  for (let keep = letter.message.length; keep > 0; keep = Math.floor(keep * 0.7)) {
    const url = build(keep < letter.message.length ? letter.message.slice(0, keep).trimEnd() + '…' : letter.message);
    if (url.length < 7000) return url;
  }
  return build('');
}
