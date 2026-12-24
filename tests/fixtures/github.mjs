// Stands in for GitHub in the node tests: one repository in memory, with commits, and the few questions that
// server/rooms.ts asks. `meanwhile` runs once, just before main is moved: somebody else's push.
import { createHash } from 'node:crypto';

const sha = (text) => createHash('sha1').update(text).digest('hex');
/** (A file is called what git would call it: the desk works that out for itself, too.) */
const blob = (bytes) => sha(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes]));
export function fakeGitHub(files) {
  const blobs = new Map(), trees = new Map(), commits = new Map();
  const keep = (content) => { const bytes = Buffer.from(content), id = blob(bytes); blobs.set(id, bytes); return id; };
  const commit = (tree, message, parent) => { const id = sha(tree + message + parent); commits.set(id, { tree, message, parent, at: new Date(commits.size * 60_000).toISOString() }); return id; };
  const plant = (entries) => { const id = sha(JSON.stringify([...entries].sort())); trees.set(id, new Map(entries)); return id; };
  const git = {
    key: 'the-key', head: '', meanwhile: null, asked: [],
    push(changes, message) { const tree = new Map(trees.get(commits.get(git.head)?.tree)); for (const [path, text] of Object.entries(changes)) tree.set(path, keep(text)); git.head = commit(plant(tree), message, git.head); },
    read: (path) => blobs.get(trees.get(commits.get(git.head).tree).get(path)),
    log() { const out = []; for (let at = git.head; at; at = commits.get(at).parent) out.push(commits.get(at).message); return out; },
    async fetch(url, { method = 'GET', headers = {}, body } = {}) {
      const { pathname, searchParams } = new URL(url), path = pathname.replace('/repos/HsHs-dev/personal-website/', ''), sent = body && JSON.parse(body);
      git.asked.push(method + ' ' + path);
      const answer = (json, status = 200) => Response.json(json, { status });
      if (headers.authorization !== 'Bearer ' + git.key) return answer({ message: 'Bad credentials' }, 401);
      const at = (ref) => (ref === 'main' ? git.head : ref);
      let m;
      if (path === 'git/ref/heads/main') return answer({ object: { sha: git.head } });
      if ((m = /^contents\/(.+)$/.exec(path))) { const id = trees.get(commits.get(at(searchParams.get('ref')))?.tree)?.get(m[1]); return id ? answer({ sha: id, content: blobs.get(id).toString('base64').replace(/.{60}/g, '$&\n') }) : answer({ message: 'Not Found' }, 404); }
      if (method === 'GET' && (m = /^git\/commits\/(.+)$/.exec(path))) return answer({ tree: { sha: commits.get(m[1]).tree } });
      if (method === 'GET' && (m = /^git\/trees\/(.+)$/.exec(path))) return answer({ tree: [...trees.get(commits.get(at(m[1])).tree)].map(([path, sha]) => ({ path, type: 'blob', sha })) });
      if (path === 'git/blobs') return answer({ sha: keep(Buffer.from(sent.content, sent.encoding)) }, 201);
      if (path === 'git/trees') { const tree = new Map(trees.get(sent.base_tree)); for (const entry of sent.tree) if (entry.sha === null) { if (!tree.delete(entry.path)) return answer({ message: 'GitRPC::BadObjectState' }, 422); } else tree.set(entry.path, entry.sha ?? keep(entry.content)); return answer({ sha: plant(tree) }, 201); }
      if (path === 'git/commits') return answer({ sha: commit(sent.tree, sent.message, sent.parents[0]) }, 201);
      if (method === 'PATCH' && path === 'git/refs/heads/main') {
        git.meanwhile?.(); git.meanwhile = null;
        if (commits.get(sent.sha).parent !== git.head) return answer({ message: 'Update is not a fast forward' }, 422);
        git.head = sent.sha; return answer({});
      }
      if (path === 'commits') { const out = []; for (let id = git.head; id; id = commits.get(id).parent) if (trees.get(commits.get(id).tree).get(searchParams.get('path')) !== trees.get(commits.get(commits.get(id).parent)?.tree)?.get(searchParams.get('path'))) out.push({ sha: id, commit: { message: commits.get(id).message, author: { date: commits.get(id).at } } }); return answer(out); }
      return answer({ message: 'Not Found' }, 404);
    },
  };
  git.push(files, 'First');
  return git;
}
