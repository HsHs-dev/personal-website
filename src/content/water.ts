/** How many cans of water bring a note's plant from a speck to a flower: the page and the server agree on it. */
export const CANS = 10;
/** What is said at the watering can, until the room says something else. Without the first there is no can. */
export const WATER_WORDS = { water: 'Water this note', watered: 'It’s in flower. Thank you.' };

/** The meter's number wheels: tens of thousands of cans down to single ones, and tenths. */
export const WHEELS = [4, 3, 2, 1, 0, -1];
/** Where each wheel stands, in figures: the last turns all the time, and each of the others only as the one after it goes from 9 to 0. */
export function wheelsAt(cans: number) {
  const places: number[] = [];
  let carry = 0;
  for (const power of [...WHEELS].reverse()) {
    const place = power < 0 ? (Math.max(0, cans) * 10) % 10 : Math.floor(Math.max(0, cans) / 10 ** power + 1e-9) % 10 + carry;
    places.unshift(place);
    carry = Math.max(0, place - 9);
  }
  return places;
}
