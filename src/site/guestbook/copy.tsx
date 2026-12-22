/**
 * The guest book's own words: its first two pages (what you can do, and the house rules).
 * DRAFT for Hassan to rewrite in his own voice: everything a visitor reads in the book is here.
 */
export const opening = {
  welcome: 'Welcome in.',
  intro: 'This book is for anyone who drops by. Sign it, draw in it, leave a little of yourself behind. Every page is yours, and it’s endless: zoom out and keep going.',
  can: [
    ['✎', 'Draw', 'with a pencil, pen, brush or marker. A stylus or Apple Pencil gives real pressure.'],
    ['⌫', 'Erase', 'anything you don’t like, or undo it.'],
    ['●', 'Pick any colour', 'or one from the house.'],
    ['Aa', 'Write', 'in handwriting fonts. Arabic works too.'],
    ['△', 'Shapes and arrows', 'drawn by hand, slightly wobbly on purpose.'],
    ['★', 'Stickers', 'of the house: the rug, the lamp, the doors, a firefly…'],
    ['▣', 'Paste a picture', 'or drop one in. It becomes a polaroid or gets taped on.'],
    ['▤', 'Choose your paper', 'lined, grid, dotted, blank, kraft, or black for gel pens.'],
    ['☺', 'Draw yourself', 'in the self-portrait frame.'],
    ['▶', 'Replay', 'any page and watch it being drawn, stroke by stroke.'],
  ] as const,
};

export const rules = {
  title: 'House rules',
  list: [
    'Be kind. Nothing hateful, sexual, violent or illegal.',
    'No ads, and no one’s private details (yours included).',
    'Only paste pictures you made or are free to share.',
  ],
  after: 'Pages go up the moment you sign. If one breaks the rules I take it down, and three reports from different people hide it until I’ve looked.',
  privacy: 'I keep your name, your page and, if you tick it, your country for the postmark. Not your email, and not your address: that’s only kept scrambled, to stop spam.',
  sign: 'Sign the book',
};
