/**
 * What I did on GitHub on each day of the last twelve months, for the year's bed in the Garden: only how much, as on my
 * profile there, never what or where. GitHub is asked once an hour at most, whoever comes; if it doesn't answer, the
 * Garden does without the bed.
 */
import { readYear } from '../src/content/year';
import { fail, json, type Env } from './visitor';

const WHO = 'HsHs-dev', QUESTION = `{ user(login: "${WHO}") { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`;

export async function year(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') return fail(405, 'Not like that');
  const kept = (globalThis as { caches?: { default?: Cache } }).caches?.default, key = new URL('/api/guestbook/year', request.url).href;
  const before = await kept?.match(key);
  if (before) return before;
  const ask = async () => {
    if (!env.GITHUB_KEY) return null;
    const res = await fetch('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query: QUESTION }), signal: AbortSignal.timeout(10_000), headers: { authorization: 'Bearer ' + env.GITHUB_KEY, 'content-type': 'application/json', 'user-agent': 'hshsdev-garden' } });
    if (!res.ok) { console.error('GitHub, the year: ' + res.status); return null; }
    const answer: unknown = await res.json(), found = readYear(answer);
    if (!found) console.error('GitHub, the year: ' + JSON.stringify(answer).slice(0, 300));
    return found;
  };
  const found = await ask().catch((error: unknown) => { console.error('GitHub, the year: ' + String(error)); return null; });
  // (That it didn't answer is remembered too, for a minute.)
  const answer = found ? json(found, 200, 'public, max-age=3600') : json({ error: 'GitHub does not answer' }, 200, 'public, max-age=60');
  await kept?.put(key, answer.clone());
  return answer;
}
