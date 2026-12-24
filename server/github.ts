import type { Env } from './visitor';

/**
 * This project on GitHub, as the back office reads and writes it: with a key that can do nothing else. What it
 * writes is one commit on main, whole or not at all, and the site rebuilds itself from it as from any other.
 */
const REPO = 'HsHs-dev/personal-website';
export const BRANCH = 'main';
/** The words of a commit begin with its room; whoever is signed in is Hassan. */
const AUTHOR = { name: 'hshs-dev', email: 'officialhassansmail@gmail.com' };

export const encode = (bytes: Uint8Array) => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
export const decode = (base64: string) => Uint8Array.from(atob(base64.replace(/\s/g, '')), (letter) => letter.charCodeAt(0));
/** A picture is what its first bytes say, not its name. */
export const pictureKind = (bytes: Uint8Array) => {
  const first = String.fromCharCode(...bytes.subarray(0, 12));
  return first.startsWith('RIFF') && first.slice(8) === 'WEBP' ? 'webp' : first.startsWith('\x89PNG\r\n\x1a\n') ? 'png' : /^GIF8[79]a/.test(first) ? 'gif' : first.startsWith('\xff\xd8\xff') ? 'jpg' : null;
};

export class GitHubError extends Error { status: number; constructor(status: number, words: string) { super(words); this.status = status; } }
/** One question to GitHub about this project. */
export async function github<T>(env: Env, path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000),
    headers: { authorization: 'Bearer ' + env.GITHUB_KEY, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'hshsdev-back-office', ...(body ? { 'content-type': 'application/json' } : {}) },
  });
  if (!res.ok) throw new GitHubError(res.status, `GitHub ${method} ${path}: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return (await res.json()) as T;
}
type File = { sha: string; content: string };
export const fileAt = async (env: Env, file: string, ref: string) => {
  const { sha, content } = await github<File>(env, `contents/${file}?ref=${ref}`);
  return { sha, text: new TextDecoder().decode(decode(content)) };
};
export const there = (env: Env, file: string, ref: string) => github<File>(env, `contents/${file}?ref=${ref}`).then(() => true, (error) => { if (error instanceof GitHubError && error.status === 404) return false; throw error; });
/** Everything there is at a commit: each file's path, and what git calls its contents. */
export const listing = async (env: Env, commit: string) => new Map((await github<{ tree: { path: string; type: string; sha: string }[] }>(env, `git/trees/${commit}?recursive=1`)).tree.flatMap(({ path, type, sha }) => (type === 'blob' ? [[path, sha] as const] : [])));

/** A file as it will be: its words, or a picture (base64, or what git calls it if git has it already), or nothing any more. */
export type Change = { path: string } & ({ text: string } | { picture: string } | { sha: string } | { gone: true });
/**
 * Puts one commit on main. `make` looks at main as it is and says what to change, or why not. Somebody else's
 * commit may come in between (a book added on GitHub, say): then once more, on top of it.
 */
export async function commit(env: Env, make: (head: string) => Promise<{ message: string; changes: Change[] } | Response>): Promise<{ commit: string } | Response> {
  for (let again = 1; ; again--) {
    const { object: head } = await github<{ object: { sha: string } }>(env, `git/ref/heads/${BRANCH}`);
    const made = await make(head.sha);
    if (made instanceof Response) return made;
    const { tree: old } = await github<{ tree: { sha: string } }>(env, 'git/commits/' + head.sha);
    const entries = await Promise.all(made.changes.map(async (change) => ({
      path: change.path, mode: '100644', type: 'blob',
      ...('text' in change ? { content: change.text } : { sha: 'gone' in change ? null : 'sha' in change ? change.sha : (await github<{ sha: string }>(env, 'git/blobs', { content: change.picture, encoding: 'base64' })).sha }),
    })));
    const tree = await github<{ sha: string }>(env, 'git/trees', { base_tree: old.sha, tree: entries });
    const { sha } = await github<{ sha: string }>(env, 'git/commits', { message: made.message, tree: tree.sha, parents: [head.sha], author: AUTHOR });
    try { await github(env, `git/refs/heads/${BRANCH}`, { sha, force: false }, 'PATCH'); return { commit: sha }; }
    catch (error) { if (again && error instanceof GitHubError && error.status === 422) continue; throw error; }
  }
}
export type Version = { id: string; at: number; words: string };
/** The commits that touched a file, newest first. */
export const versionsOf = async (env: Env, file: string): Promise<Version[]> => (await github<{ sha: string; commit: { message: string; author: { date: string } } }[]>(env, `commits?path=${file}&sha=${BRANCH}&per_page=30`))
  .map(({ sha, commit }) => ({ id: sha, at: Date.parse(commit.author.date), words: commit.message.split('\n')[0].slice(0, 200) }));
