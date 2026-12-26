import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canFetchAhead } from '../src/connection.ts';

test('nothing is fetched ahead on a data saver or a slow connection', () => {
  assert.equal(canFetchAhead({ effectiveType: '4g', saveData: false }), true);
  assert.equal(canFetchAhead({}), true);
  assert.equal(canFetchAhead({ effectiveType: '4g', saveData: true }), false);
  for (const effectiveType of ['slow-2g', '2g', '3g']) assert.equal(canFetchAhead({ effectiveType }), false, effectiveType);
});
