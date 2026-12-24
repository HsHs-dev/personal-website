import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseAbout } from '../src/content/aboutModel.ts';
import { drawKeepsake, findArt, readAbout } from '../scripts/about.ts';

const page = (...stops) => ['# Hi.', '', 'Walk with me.', '', ...stops, '## Where to next?', '', '🧭', '', 'Who knows.'].join('\n');
const one = (keepsakes, story = 'A story.') => page('## 2003: Najran', '', ...keepsakes, '', story, '');
const kept = (...lines) => { const { stops, problems } = parseAbout(one(lines), findArt); assert.deepEqual(problems, []); return stops[0].keepsakes; };
const wrong = (source) => parseAbout(source, findArt).problems.join('\n');

test('the About room is read from its file: greeting, stops with their years, and the open end', () => {
  const about = parseAbout(page('## 2003: Najran', '', '🎮 A game controller', '⚽', '', 'Born in **Najran**.', '', 'And more.', ''), findArt);
  assert.deepEqual(about.problems, []);
  assert.equal(about.greeting, 'Hi.');
  assert.equal(about.intro, 'Walk with me.');
  assert.deepEqual(about.stops.map(({ year, place }) => [year, place]), [['2003', 'Najran'], [undefined, 'Where to next?']]);
  assert.equal(about.stops[0].story.length, 2);
  assert.deepEqual(about.stops[0].keepsakes, [{ art: '/about/keepsakes/video-game.svg', label: 'A game controller' }, { art: '/about/keepsakes/soccer-ball.svg', label: 'Soccer ball' }]);
});

test('a keepsake is an emoji (flags and people too), several, a drawing by name, a picture of my own, or a note', () => {
  assert.deepEqual(kept('🇸🇩 Home', '🧑🏽‍💻 Me', '🖥️ A computer').map(({ art }) => art), ['flag-sudan', 'technologist-medium-skin-tone', 'desktop-computer'].map((name) => `/about/keepsakes/${name}.svg`));
  assert.equal(kept('🎮 ⚽⛵ 🎒').length, 4);
  assert.deepEqual(kept(':desk-lamp: A reading lamp'), [{ art: '/about/keepsakes/desk-lamp.svg', label: 'A reading lamp' }]);
  assert.deepEqual(kept('~~done in 2 years~~', '"again"').map(({ note, crossed }) => [note, crossed]), [['done in 2 years', true], ['again', false]]);
  const mine = parseAbout(one(['camel.png My uncle’s camel']), (what) => ('file' in what ? { src: '/about/keepsakes/' + what.file, name: '' } : findArt(what)));
  assert.deepEqual(mine.stops[0].keepsakes, [{ art: '/about/keepsakes/camel.png', label: 'My uncle’s camel' }]);
});

test('a stop may have no keepsakes, and a story may be in Arabic', () => {
  const { stops, problems } = parseAbout(page('## 2025: الرياض', '', 'كتبت أول خادم لي.', ''), findArt);
  assert.deepEqual(problems, []);
  assert.deepEqual(stops[0].keepsakes, []);
});

test('what is wrong in the file is said in words, with its line', () => {
  assert.match(wrong(page('## 2024 Riyadh', '', 'A story.', '')), /line 5: a stop is its year and its name, as "## 2003: Najran"/);
  assert.match(wrong('# Hi.\n\n## 2003: Najran\n\nA story.'), /end the file with a heading that has no year/);
  assert.match(wrong(one(['🎮 A game', 'I was born in Najran.'])), /line 8: the keepsakes and the story need an empty line between them/);
  assert.match(wrong(one(['🎉 I graduated from medical school that summer, and then I did something else entirely.'])), /put an empty line before it/);
  assert.match(wrong(one([':flying-camel: Mine'])), /OpenMoji has no drawing called flying-camel/);
  assert.match(wrong(one(['camel.png My uncle’s camel'])), /there is no camel\.png in public\/about\/keepsakes/);
  assert.match(wrong(page('## 2003: Najran', '', '🎮', '')), /"2003: Najran" has no story yet/);
  assert.match(wrong(one([], '### A part')), /only "## " headings/);
  assert.match(wrong('## 2003: Najran\n\nA story.\n\n## Next\n\nMore.'), /begins with the greeting/);
  assert.match(parseAbout(page('## 2010: Later', '', 'One.', '', '## 2003: Earlier', '', 'Two.', ''), findArt).warnings.join(), /2003 comes after 2010/);
});

test('my own file has nothing wrong in it, and every drawing it asks for can be drawn', () => {
  const { stops, problems } = readAbout();
  assert.deepEqual(problems, []);
  const own = readdirSync('public/about/keepsakes');
  for (const { keepsakes } of stops) for (const { art } of keepsakes) {
    const name = art?.split('/').at(-1);
    if (name && !own.includes(name)) assert.match(drawKeepsake(name.replace('.svg', '')), /^<svg /, name);
  }
});

test('a keepsake is drawn in blue ink, a little unsteady, and the same way every time', () => {
  const drawing = drawKeepsake('laptop');
  assert.equal(drawing, drawKeepsake('laptop'));
  assert.match(drawing, /feDisplacementMap/);
  assert.match(drawing, /#25307a/);
  assert.doesNotMatch(drawing, /#000\b/);
  assert.match(readFileSync('public/about/keepsakes/LICENSE.txt', 'utf8'), /CC BY-SA 4\.0/);
});
