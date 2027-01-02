import type { Repo, RepoDetails } from '../src/content/workModel';
import type { Env } from './visitor';

/** My projects on GitHub, read for the desk: which there are, and what one of them says of itself. Public ones only. */
const ME = 'HsHs-dev';
export const isRepo = (name: string) => /^[\w.-]{1,40}\/[\w.-]{1,100}$/.test(name) && !name.includes('..');

/** Asks GitHub. (The desk's key is for one project; if it does not open another, a public one opens without.) */
export async function ask(env: Env, path: string): Promise<Response> {
  const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'hshsdev-back-office' };
  const go = (key?: string) => fetch('https://api.github.com/' + path, { headers: { ...headers, ...(key && { authorization: 'Bearer ' + key }) }, signal: AbortSignal.timeout(12_000) });
  const res = await go(env.GITHUB_KEY);
  return env.GITHUB_KEY && [401, 403, 404].includes(res.status) ? go() : res;
}
type Raw = { full_name: string; description: string | null; language: string | null; pushed_at: string; homepage: string | null; fork: boolean; archived: boolean; private: boolean };
const homeOf = (repo: Raw) => (/^https:\/\//.test(repo.homepage ?? '') ? repo.homepage! : '');

export async function myRepos(env: Env): Promise<Repo[] | null> {
  const out: Repo[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await ask(env, `users/${ME}/repos?per_page=100&sort=pushed&page=${page}`);
    if (!res.ok) return null;
    const some = (await res.json()) as Raw[];
    out.push(...some.filter((repo) => !repo.private).map((repo) => ({ name: repo.full_name, about: repo.description ?? '', language: repo.language, pushed: Date.parse(repo.pushed_at), home: homeOf(repo), fork: repo.fork, archived: repo.archived })));
    if (some.length < 100) break;
  }
  return out;
}

/** One of them, or a folder in it: what it is, how long it took, and its README. Null if there is none that everybody can see. */
export async function aRepo(env: Env, name: string, folder: string): Promise<RepoDetails | null> {
  const found = await ask(env, 'repos/' + name);
  if (!found.ok) { if (found.status === 404) return null; throw new Error('GitHub: ' + found.status); }
  const repo = (await found.json()) as Raw;
  if (repo.private) return null;
  const inside = folder ? '&path=' + encodeURIComponent(folder) : '', within = folder && folder.split('/').map(encodeURIComponent).join('/');
  const [languages, newest, page] = await Promise.all([ask(env, `repos/${name}/languages`), ask(env, `repos/${name}/commits?per_page=1${inside}`), ask(env, `repos/${name}/readme${within && '/' + within}`)]);
  type Commit = { commit: { author: { date: string } } };
  const dayOf = (commits: Commit[]) => commits[0]?.commit.author.date.slice(0, 10), out: Pick<RepoDetails, 'commits' | 'first' | 'last'> = {};
  if (newest.ok) {
    // The last page of a list with one on each: its number is how many there are, and what is on it is the first.
    out.last = dayOf((await newest.json()) as Commit[]);
    const count = Number(/[?&]page=(\d+)[^>]*>; rel="last"/.exec(newest.headers.get('link') ?? '')?.[1] ?? 1), oldest = count > 1 ? await ask(env, `repos/${name}/commits?per_page=1&page=${count}${inside}`) : null;
    const first = oldest ? (oldest.ok ? dayOf((await oldest.json()) as Commit[]) : undefined) : out.last;
    if (out.last && first) { out.commits = count; out.first = first <= out.last ? first : out.last; } else delete out.last;
  }
  const readme = page.ok ? ((await page.json()) as { content: string; path: string }) : null, at = readme ? readme.path.split('/').slice(0, -1).map((part) => part + '/').join('') : '';
  const sizes = languages.ok ? Object.entries((await languages.json()) as Record<string, number>) : [], total = sizes.reduce((sum, [, size]) => sum + size, 0);
  return {
    name: repo.full_name, about: repo.description ?? '', home: homeOf(repo), languages: sizes.filter(([, size]) => size > total * 0.08).slice(0, 4).map(([language]) => language), ...out,
    readme: readme && new TextDecoder().decode(Uint8Array.from(atob(readme.content.replace(/\s/g, '')), (letter) => letter.charCodeAt(0))),
    base: `https://github.com/${repo.full_name}/blob/HEAD/${at}`, raw: `https://raw.githubusercontent.com/${repo.full_name}/HEAD/${at}`,
  };
}
