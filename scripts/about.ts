import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { parseAbout } from '../src/content/aboutModel.ts';
import type { FindArt } from '../src/content/aboutModel.ts';

/**
 * The About room's pipeline: content/about.md in, the room out. An emoji there becomes a keepsake, drawn in
 * the notebook's ink. The drawings are OpenMoji's (https://openmoji.org, CC BY-SA 4.0), out of the package
 * @iconify-json/openmoji, so nothing is fetched and none of them is kept in the project: they are made
 * while the site is built, only the ones in use.
 */
const FOLDER = '/about/keepsakes/';
const load = (file: string) => JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@iconify-json/openmoji/' + file), 'utf8'));
type Set = { icons: Record<string, { body: string }>; aliases: Record<string, { parent: string }> };
let set: Set | undefined, names: Record<string, string> | undefined;
const icon = (name: string) => { set ??= load('icons.json') as Set; return set.icons[name] ?? set.icons[set.aliases[name]?.parent]; };

/** The set's black, greys and white-greys in blue ink on warm paper; its colours stay. */
const inks: Record<string, string> = { '#000': '#25307a', '#3f3f3f': '#3a3f6b', '#9b9b9a': '#a8a49a', '#d0cfce': '#ddd6c8' };

/** A drawing of the set, as if drawn by hand in the notebook: recoloured, and its lines a little unsteady. */
export function drawKeepsake(name: string) {
  const drawn = icon(name);
  if (!drawn) return undefined;
  // Every drawing trembles its own way, and always the same way.
  const seed = 3 + [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 97, 7) % 20;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">' +
    `<filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${seed}"/>` +
    '<feDisplacementMap in="SourceGraphic" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    `<g filter="url(#w)"><g fill="${inks['#000']}">${drawn.body.replace(/#[0-9a-f]{3,6}\b/gi, (colour) => inks[colour.toLowerCase()] ?? colour)}</g></g></svg>`;
}

export const findArt: FindArt = (what) => {
  if ('file' in what) return existsSync('public' + FOLDER + what.file) ? { src: FOLDER + what.file, name: '' } : undefined;
  names ??= load('chars.json') as Record<string, string>;
  const name = 'name' in what ? what.name : names[Array.from(what.emoji, (part) => part.codePointAt(0)!.toString(16)).filter((code) => code !== 'fe0f').join('-')];
  if (!name || !icon(name)) return undefined;
  const words = name.replaceAll('-', ' ');
  return { src: FOLDER + name + '.svg', name: words[0].toUpperCase() + words.slice(1) };
};

export const readAbout = () => parseAbout(readFileSync('content/about.md', 'utf8'), findArt);

/** Lets the site import content/about.md as the finished room, and serves its drawings beside it. */
export function aboutRoom(): Plugin {
  return {
    name: 'about-room',
    transform(source, id) {
      if (!/[\\/]content[\\/]about\.md$/.test(id.split('?')[0])) return;
      const { problems, warnings, ...room } = parseAbout(source, findArt);
      if (problems.length) this.error(problems.join('\n'));
      if (this.environment.mode === 'dev') warnings.forEach((warning) => this.warn(warning));
      if (this.environment.mode === 'build')
        for (const stop of room.stops) for (const keepsake of stop.keepsakes) {
          const name = 'art' in keepsake && /([\w-]+)\.svg$/.exec(keepsake.art)?.[1], svg = name && !existsSync('public' + FOLDER + name + '.svg') && drawKeepsake(name);
          if (svg) this.emitFile({ type: 'asset', fileName: FOLDER.slice(1) + name + '.svg', source: svg });
        }
      return { code: 'export default ' + JSON.stringify(room), map: null, moduleType: 'js' };
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.startsWith(FOLDER) && /([\w-]+)\.svg/.exec(request.url)?.[1], svg = name && !existsSync('public' + FOLDER + name + '.svg') && drawKeepsake(name);
        if (!svg) return next();
        response.setHeader('content-type', 'image/svg+xml');
        response.end(svg);
      });
    },
  };
}
