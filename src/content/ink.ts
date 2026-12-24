/** The set's black, greys and white-greys in blue ink on warm paper; its colours stay. */
const inks: Record<string, string> = { '#000': '#25307a', '#3f3f3f': '#3a3f6b', '#9b9b9a': '#a8a49a', '#d0cfce': '#ddd6c8' };

/**
 * A drawing of OpenMoji's (its shapes, as `body`) as if drawn by hand in the notebook: recoloured, and its
 * lines a little unsteady. Every drawing trembles its own way, and always the same way.
 */
export function inInk(name: string, body: string) {
  const seed = 3 + ([...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 97, 7) % 20);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">' +
    `<filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${seed}"/>` +
    '<feDisplacementMap in="SourceGraphic" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    `<g filter="url(#w)"><g fill="${inks['#000']}">${body.replace(/#[0-9a-f]{3,6}\b/gi, (colour) => inks[colour.toLowerCase()] ?? colour)}</g></g></svg>`;
}

/** Where the drawings are, and the whole set of them (scripts/about.ts makes both). */
export const KEEPSAKES = '/about/keepsakes/';
/** The set, for choosing from: [name, emoji or nothing, group]. A drawing's shapes are in the file of its hundred. */
export type DrawingSet = { groups: string[]; drawings: [name: string, emoji: string, group: number][] };
export const HUNDRED = 100;
/** "video-game" → "Video game". */
export const spoken = (name: string) => name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ');
/** An emoji as the set lists it: without the mark that only asks for colour. */
export const bare = (emoji: string) => emoji.replaceAll('\uFE0F', '');
