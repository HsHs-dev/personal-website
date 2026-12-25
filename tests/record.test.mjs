import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { houseRecord, whatChanged } from '../scripts/record.ts';
// The house record on the colophon: read from git when the site is built (scripts/record.ts).

test('a change says what it is up to its explanation; the desk’s keep their room', () => {
  assert.equal(whatChanged('A doorbell beside my name: ring it, and you were here'), 'A doorbell beside my name');
  assert.equal(whatChanged('Garden: planted Moss'), 'Garden: planted Moss');
  assert.equal(whatChanged('Fix the lamp'), 'Fix the lamp');
});

test('the record has the first day, the changes since, and the last one; less of it from less history', async (t) => {
  const at = await mkdtemp(join(tmpdir(), 'hds-record-'));
  t.after(() => rm(at, { recursive: true, force: true }));
  assert.equal(houseRecord(at), null);
  const git = (day, ...args) => execFileSync('git', args, { cwd: at, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: day, GIT_COMMITTER_DATE: day } }).trim();
  const commit = (day, title) => git(day, '-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', title);
  git('', 'init', '-q');
  // (By my own clock: ten in the evening in London is already tomorrow.)
  commit('2026-11-21T22:30:00Z', 'First brick'); commit('2026-11-30T09:00:00Z', 'A door'); commit('2026-12-25T09:00:00Z', 'A bell: ring it');
  const commitNow = git('', 'rev-parse', 'HEAD'), last = { last: '2026-12-25', what: 'A bell', commit: commitNow };
  assert.deepEqual(houseRecord(at), { first: '2026-11-22', changes: 2, ...last });
  git('', 'clone', '-q', '--depth', '1', 'file://' + at, join(at, 'end'));
  assert.deepEqual(houseRecord(join(at, 'end')), last);
  assert.deepEqual(houseRecord(join(at, 'end'), true), { first: '2026-11-22', changes: 2, ...last });
});
