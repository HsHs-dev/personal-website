// The letters of an old character generator: five columns of seven dots each, the top dot the lowest bit.
const font: Record<string, string> = {
  A: '7C1211127C', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F',
  N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543',
  0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E',
  '!': '00005F0000', '?': '0201510906', ':': '0000360000', '.': '0060600000', '-': '0808080808', '’': '0005030000', '>': '0041221408', '/': '2010080402',
};
const dots = (letter: string) => (font[letter] ?? '').match(/../g)?.map((column) => parseInt(column, 16)) ?? [];
/** Where a letter's dots are, in columns and rows. */
export const dotsOf = (letter: string) => dots(letter).flatMap((column, x) => [0, 1, 2, 3, 4, 5, 6].filter((y) => column & (1 << y)).map((y) => ({ x, y })));
/** How wide a line is, in pixels. */
export const width = (words: string, size = 1) => (words.length * 6 - 1) * size;
/** Writes a line with its top left corner at x, y (or its middle at x), in the context's own colour. */
export function write(c: CanvasRenderingContext2D, words: string, x: number, y: number, size = 1, centred = false) {
  let at = Math.round(centred ? x - width(words, size) / 2 : x);
  for (const letter of words) {
    dots(letter).forEach((column, i) => { for (let row = 0; row < 7; row++) if (column & (1 << row)) c.fillRect(at + i * size, Math.round(y) + row * size, size, size); });
    at += 6 * size;
  }
}
