import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]; // (run from a git hook, these would point at this project)
// The workflows that publish (.github/workflows): their own git commands, tried on repositories made here.
const folder = '.github/workflows/', publishing = readdirSync(folder).map((name) => [name, readFileSync(folder + name, 'utf8')]).filter(([, text]) => text.includes('git push'));

test('a workflow looks for its own changes only, not for what the build has rewritten', () => {
  for (const [name, text] of publishing) for (const line of text.split('\n')) if (/git diff\b/.test(line)) assert.match(line, /git diff --cached\b|git diff --quiet -- \S/, `${name}: ${line.trim()}`);
});

test('a workflow publishes even when the build has rewritten a file, and somebody else has pushed meanwhile', () => {
  assert.equal(publishing.length, 3);
  const here = mkdtempSync(join(tmpdir(), 'publishing-'));
  const git = (at, ...args) => execFileSync('git', ['-C', at, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', stdio: 'pipe' });
  try {
    for (const [name, text] of publishing) {
      const at = join(here, name), main = join(at, 'main.git'), mine = join(at, 'mine'), other = join(at, 'other');
      mkdirSync(at); execFileSync('git', ['init', '-q', '--bare', '-b', 'main', main]);
      execFileSync('git', ['clone', '-q', main, other], { stdio: 'pipe' });
      const save = (where, file, content) => { writeFileSync(join(where, file), content); git(where, 'add', file); git(where, 'commit', '-q', '-m', file); };
      git(other, 'checkout', '-q', '-B', 'main'); save(other, 'cv.json', 'made from the old CV\n'); git(other, 'push', '-q', 'origin', 'main');
      execFileSync('git', ['clone', '-q', main, mine], { stdio: 'pipe' });
      save(other, 'words.txt', 'pushed meanwhile\n'); git(other, 'push', '-q', 'origin', 'main');
      // The build writes cv.json again; the workflow commits only its own files.
      writeFileSync(join(mine, 'cv.json'), 'made from the new CV\n'); save(mine, 'book.json', '{}\n');
      const steps = text.split('\n').map((line) => line.trim()).filter((line) => /^git (pull|push) /.test(line));
      assert.equal(steps.length, 2, name);
      for (const step of steps) assert.doesNotThrow(() => git(mine, ...step.split(' ').slice(1)), `${name}: ${step}`);
      assert.deepEqual(git(main, 'ls-tree', '--name-only', 'main').trim().split('\n'), ['book.json', 'cv.json', 'words.txt'], name);
      assert.equal(git(main, 'show', 'main:cv.json'), 'made from the old CV\n', name);
    }
  } finally { rmSync(here, { recursive: true, force: true, maxRetries: 5 }); }
});

test('the workflows run only the Actions they were written with, and no step is handed a key that it has no use for', () => {
  for (const name of readdirSync(folder)) {
    const text = readFileSync(folder + name, 'utf8'), [top, ...steps] = text.split(/^ {6}- /m);
    // A tag can be moved to other code; a commit cannot.
    for (const [, action] of text.matchAll(/uses: (.*)/g)) assert.match(action.trim(), /^[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, name);
    for (const step of steps) if (/uses: actions\/checkout@/.test(step)) assert.match(step, /persist-credentials: false/, name);
    // Not for the whole job, where installing packages would have them too.
    assert.doesNotMatch(top, /github\.token|secrets\./, name);
    for (const step of steps) if (/secrets\./.test(step)) assert.match(step, /npm run (book|books|cover) /, name);
    const keyed = steps.filter((step) => /github\.token|secrets\.GITHUB_TOKEN/.test(step));
    assert.equal(keyed.length, text.includes('git push') ? 1 : 0, name);
    for (const step of keyed) { assert.match(step, /^name: Publish/, name); assert.doesNotMatch(step, /\bnpm\b|\bnpx\b/, name); }
  }
});
