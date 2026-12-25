import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateOf, dayOf, turns, worn } from '../src/content/dress.ts';
import { hallFaults } from '../src/content/hallModel.ts';
import { readFileSync } from 'node:fs';

// The hall's dress (src/content/dress.ts), by the Umm al-Qura calendar: in 2027 Ramadan begins on 8 February, its Eid on
// 9 March, and Eid al-Adha on 16 May.
const at = (words) => new Date(words + '+03:00'), dress = (more) => ({ wear: 'calendar', moon: {}, ...more });
const iso = (day) => dateOf(day).toISOString().slice(0, 10);

test('Ramadan and the Eids are found in the calendar', () => {
  assert.deepEqual(turns(dayOf(at('2026-12-25T12:00')), 400, {}).map(({ key, from, to }) => [key, iso(from), iso(to)]), [
    ['1448-ramadan', '2027-02-08', '2027-03-09'], ['1448-fitr', '2027-03-09', '2027-03-12'], ['1448-adha', '2027-05-16', '2027-05-20'], ['1449-ramadan', '2028-01-28', '2028-02-27'],
  ]);
});

test('the hall is dressed from the evening before, and undressed after', () => {
  for (const [when, what] of [
    ['2026-12-25T12:00', null], ['2027-02-07T17:59', null], ['2027-02-07T18:00', 'ramadan'], ['2027-02-20T03:00', 'ramadan'], ['2027-03-08T17:59', 'ramadan'], ['2027-03-08T18:00', 'fitr'],
    ['2027-03-11T17:59', 'fitr'], ['2027-03-11T18:00', null], ['2027-05-15T18:00', 'adha'], ['2027-05-19T17:59', 'adha'], ['2027-05-19T18:00', null],
  ]) assert.equal(worn(dress(), at(when)), what, when);
});

test('the moon moves a beginning by a day, and the desk can overrule the calendar', () => {
  const later = dress({ moon: { '1448-ramadan': 1, '1448-fitr': 1 } });
  assert.equal(worn(later, at('2027-02-08T12:00')), null);
  assert.equal(worn(later, at('2027-02-09T12:00')), 'ramadan');
  assert.equal(worn(later, at('2027-03-09T12:00')), 'ramadan');
  assert.equal(worn(later, at('2027-03-12T12:00')), 'fitr');
  assert.equal(worn(dress({ moon: { '1448-ramadan': -1 } }), at('2027-02-07T12:00')), 'ramadan');
  assert.equal(worn(dress({ wear: 'nothing' }), at('2027-02-20T12:00')), null);
  assert.equal(worn(dress({ wear: 'adha' }), at('2027-08-01T12:00')), 'adha');
  const room = JSON.parse(readFileSync('content/hall.json', 'utf8')), wrong = (dressed) => hallFaults({ ...room, dress: dressed }).join();
  assert.equal(wrong(later), '');
  assert.match(wrong(dress({ wear: 'halloween' })), /nothing like that/);
  assert.match(wrong(dress({ moon: { '1448-fitr': 3 } })), /one day/);
});
