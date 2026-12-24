import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { parseAbout } from '../src/content/aboutModel.ts';
import type { FindArt } from '../src/content/aboutModel.ts';
import { bare, HUNDRED, inInk, KEEPSAKES, spoken } from '../src/content/ink.ts';
import type { DrawingSet } from '../src/content/ink.ts';

/**
 * The About room's pipeline: content/about.md in, the room out. An emoji there becomes a keepsake, drawn in
 * the notebook's ink. The drawings are OpenMoji's (https://openmoji.org, CC BY-SA 4.0), out of the package
 * @iconify-json/openmoji, so nothing is fetched and none of them is kept in the project: they are made
 * while the site is built. The page gets only those in use; the whole set, a hundred to a file, is there
 * for the back office to choose from, and nobody else ever asks for it.
 */
const load = (file: string) => JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@iconify-json/openmoji/' + file), 'utf8'));
type Icons = { icons: Record<string, { body: string }>; aliases: Record<string, { parent: string }> };
let set: Icons | undefined, names: Record<string, string> | undefined;
const icon = (name: string) => { set ??= load('icons.json') as Icons; return set.icons[name] ?? set.icons[set.aliases[name]?.parent]; };
const emojis = () => (names ??= load('chars.json') as Record<string, string>);

export function drawKeepsake(name: string) {
  const drawn = icon(name);
  return drawn && inInk(name, drawn.body);
}

export const findArt: FindArt = ({ kind, what }) => {
  if (kind === 'file') return existsSync('public' + KEEPSAKES + what) ? { src: KEEPSAKES + what, name: '' } : undefined;
  const name = kind === 'name' ? what : emojis()[Array.from(bare(what), (part) => part.codePointAt(0)!.toString(16).padStart(4, '0')).join('-')];
  return name && icon(name) ? { src: KEEPSAKES + name + '.svg', name: spoken(name) } : undefined;
};

export const readAbout = () => parseAbout(readFileSync('content/about.md', 'utf8'), findArt);

/** The groups the back office shows them in; the last only answers a search. */
const groups: [string, string][] = [['Smileys Emotion', 'Faces'], ['People Body', 'People'], ['Animals Nature', 'Nature'], ['Food Drink', 'Food'], ['Travel Places', 'Places'], ['Activities', 'Play'], ['Objects', 'Things'],
  ['Extras Openmoji', 'Tech and brands'], ['Flags', 'Flags'], ['Symbols', 'Signs'], ['Extras Unicode', 'More'], ['', 'Skin tones']];
let chosen: DrawingSet | undefined;
export function drawingSet(): DrawingSet {
  if (chosen) return chosen;
  const { categories } = load('metadata.json') as { categories: Record<string, string[]> };
  // (A code point of OpenMoji's own, for a drawing that is no emoji, says nothing on a keyboard.)
  const emoji: Record<string, string> = {};
  for (const [code, name] of Object.entries(emojis())) { const text = String.fromCodePoint(...code.split('-').map((part) => parseInt(part, 16))); if (!/\p{Co}/u.test(text) && /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(text)) emoji[name] ??= text; }
  // (A few are in two groups: the first keeps them.)
  const seen = new Set<string>(), once = (name: string) => !seen.has(name) && !!seen.add(name);
  const all = groups.flatMap(([category], group) => (category ? categories[category].filter((name) => !name.endsWith('skin-tone')) : Object.values(categories).flat().filter((name) => name.endsWith('skin-tone')))
    .filter((name) => icon(name) && once(name)).map((name): DrawingSet['drawings'][number] => [name, emoji[name] ?? '', group]));
  return (chosen = { groups: groups.map(([, name]) => name), drawings: all });
}
/** A file of the set: `list`, or the shapes of one hundred by its number. */
function setFile(name: string) {
  const { drawings } = drawingSet();
  if (name === 'list') return JSON.stringify(drawingSet());
  const hundred = drawings.slice(Number(name) * HUNDRED, (Number(name) + 1) * HUNDRED);
  return hundred.length ? JSON.stringify(Object.fromEntries(hundred.map(([drawing]) => [drawing, icon(drawing).body]))) : undefined;
}

/** Lets the site import content/about.md as the finished room, and serves its drawings beside it. */
export function aboutRoom(): Plugin {
  const drawn = (name: string) => (existsSync('public' + KEEPSAKES + name + '.svg') ? undefined : drawKeepsake(name));
  return {
    name: 'about-room',
    transform(source, id) {
      // (?raw is the file as it is written: the back office asks for that.)
      const [path, query = ''] = id.split('?');
      if (!/[\\/]content[\\/]about\.md$/.test(path) || /(?:^|&)raw\b/.test(query)) return;
      const { problems, warnings, ...room } = parseAbout(source, findArt);
      if (problems.length) this.error(problems.join('\n'));
      if (this.environment.mode === 'dev') warnings.forEach((warning) => this.warn(warning));
      if (this.environment.mode === 'build')
        for (const { keepsakes } of room.stops) for (const keepsake of keepsakes) {
          const name = 'art' in keepsake && /([\w-]+)\.svg$/.exec(keepsake.art)?.[1], svg = name && drawn(name);
          if (svg) this.emitFile({ type: 'asset', fileName: KEEPSAKES.slice(1) + name + '.svg', source: svg });
        }
      return { code: 'export default ' + JSON.stringify(room), map: null, moduleType: 'js' };
    },
    generateBundle() {
      const hundreds = Math.ceil(drawingSet().drawings.length / HUNDRED);
      for (const name of ['list', ...Array(hundreds).keys()].map(String)) this.emitFile({ type: 'asset', fileName: KEEPSAKES.slice(1) + 'set/' + name + '.json', source: setFile(name)! });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const [, folder, name, end] = request.url?.startsWith(KEEPSAKES) ? /^(set\/)?([\w-]+)\.(svg|json)/.exec(request.url.slice(KEEPSAKES.length)) ?? [] : [];
        const file = !name ? undefined : folder ? end === 'json' && setFile(name) : end === 'svg' && drawn(name);
        if (!file) return next();
        response.setHeader('content-type', folder ? 'application/json' : 'image/svg+xml');
        response.end(file);
      });
    },
  };
}
