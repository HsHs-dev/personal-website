/**
 * What I did on GitHub on each day of the last twelve months, for the year's bed in the Garden: how much, and on which of
 * my projects, as anybody can see it on my profile there. A project that is private is never named. GitHub is asked once
 * an hour at most, whoever comes; if it doesn't answer, the Garden does without the bed.
 */
import { dayAfter, readYear, workOn, type DayOfWork, type YearOfWork } from '../src/content/year';
import { ask } from './repos';
import { fail, json, type Env } from './visitor';

const WHO = 'HsHs-dev', QUESTION = `{ user(login: "${WHO}") { contributionsCollection {
  contributionCalendar { weeks { contributionDays { date contributionCount } } }
  commitContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner isPrivate } contributions(first: 100) { nodes { occurredAt commitCount } } }
} } }`;
/** Where I am, for where a day begins (and which days there are: GitHub counts them by each commit's own clock). */
const ZONE = '+03:00', HOURS = 3, MOST = 100, LONGEST = 140;
const short = (words: string) => (words.length > LONGEST ? words.slice(0, LONGEST).replace(/\s+\S*$/, '') + '…' : words);

/** An answer that is kept at Cloudflare for as long as its own cache-control says. */
async function keep(request: Request, name: string, make: () => Promise<Response>) {
  const kept = (globalThis as { caches?: { default?: Cache } }).caches?.default, key = new URL('/api/guestbook/year/kept-3/' + name, request.url).href;
  const before = await kept?.match(key);
  if (before) return before;
  const answer = await make();
  await kept?.put(key, answer.clone());
  return answer;
}
const wrong = (error: unknown) => { console.error('GitHub, the year: ' + String(error)); return json({ error: 'GitHub does not answer' }, 200, 'public, max-age=60'); };

const wholeYear = (request: Request, env: Env) => keep(request, 'all', async () => {
  try {
    if (!env.GITHUB_KEY) throw new Error('there is no key');
    const res = await fetch('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query: QUESTION }), signal: AbortSignal.timeout(10_000), headers: { authorization: 'Bearer ' + env.GITHUB_KEY, 'content-type': 'application/json', 'user-agent': 'hshsdev-garden' } });
    if (!res.ok) throw new Error(String(res.status));
    const answer: unknown = await res.json(), found = readYear(answer);
    if (!found) throw new Error(JSON.stringify(answer).slice(0, 300));
    return json(found, 200, 'public, max-age=3600');
  } catch (error) { return wrong(error); }
});

/** GET year: all of it. GET year/2026-12-24: the commits of that day, in the projects that are public. */
export async function year(date: string | undefined, request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') return fail(405, 'Not like that');
  const all = await wholeYear(request, env);
  if (date === undefined) return all;
  const known = (await all.json()) as Partial<YearOfWork>, day = known.days?.findIndex((_, i) => dayAfter(known.from!, i) === date) ?? -1;
  if (day < 0) return fail(404, 'No such day in this year');
  return keep(request, date, async () => {
    try {
      const found: DayOfWork = await Promise.all(workOn(known as YearOfWork, day).slice(0, 8).map(async ({ repo, name, commits }) => {
        const hours = new URLSearchParams({ author: WHO, since: new Date(date + 'T00:00:00' + ZONE).toISOString(), until: new Date(Date.parse(date + 'T00:00:00' + ZONE) + 86_399_000).toISOString(), per_page: String(MOST) });
        const res = await ask(env, `repos/${repo}/commits?${hours}`).catch(() => null), list = res?.ok ? ((await res.json()) as { commit: { message: string; author: { date: string } } }[]) : [];
        const pushed = list.reverse().map(({ commit }) => ({ at: new Date(Date.parse(commit.author.date) + HOURS * 3_600_000).toISOString().slice(11, 16), words: short(commit.message.split('\n')[0].trim()) })).filter(({ words }) => words && !/^Merge (branch|pull|remote)/.test(words));
        return { name, url: `https://github.com/${repo}/commits?${new URLSearchParams({ author: WHO, since: date, until: date })}`, commits, pushed };
      }));
      // A day that is over stays as it was.
      return json(found, 200, 'public, max-age=' + (day < known.days!.length - 2 ? 86_400 : 600));
    } catch (error) { return wrong(error); }
  });
}
