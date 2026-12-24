import { isbnForms } from '../../content/libraryModel';

// The bars of a digit (EAN-13): on the left in one of two hands, on the right in a third. Which hand the left six
// are written in says the first digit, which has no bars of its own.
const LEFT = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const OTHER = LEFT.map((bars) => [...bars].reverse().map((bar) => (bar === '1' ? '0' : '1')).join(''));
const RIGHT = LEFT.map((bars) => [...bars].map((bar) => (bar === '1' ? '0' : '1')).join(''));
const HANDS = ['LLLLLL', 'LLOLOO', 'LLOOLO', 'LLOOOL', 'LOLLOO', 'LOOLLO', 'LOOOLL', 'LOLOLO', 'LOLOOL', 'LOOLOL'];

/** The barcode of a book, as it is printed on its back: 95 bars, dark (1) or light, and its number. Null without an ISBN. */
export function barcode(isbn?: string): { bars: string; number: string } | null {
  const number = isbnForms(isbn).at(-1);
  if (!number || number.length !== 13) return null;
  const [first, ...rest] = [...number].map(Number);
  const left = rest.slice(0, 6).map((digit, i) => (HANDS[first][i] === 'L' ? LEFT : OTHER)[digit]).join(''), right = rest.slice(6).map((digit) => RIGHT[digit]).join('');
  return { bars: '101' + left + '01010' + right + '101', number };
}
/** The dark bars as one line to draw, each as high as `height`. */
export const barsPath = (bars: string, height: number) => [...bars.matchAll(/1+/g)].map(({ index, 0: { length } }) => `M${index} 0h${length}v${height}h${-length}z`).join('');
