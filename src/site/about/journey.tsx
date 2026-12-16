import type { ReactNode } from 'react';

/** A checkpoint's outline on the path. The shapes only vary the walk, like the sketch it came from. */
export type Shape = 'flag' | 'dome' | 'circle' | 'triangle' | 'square' | 'diamond' | 'x';

/** A drawing from the keepsake set (public/about/keepsakes), or a little handwritten note. */
export type Keepsake = { icon: string; label: string } | { note: string; label: string };

export type Stop = {
  year: string;
  place: string;
  shape: Shape;
  story: ReactNode;
  keepsakes: Keepsake[];
};

export const stops: Stop[] = [
  {
    year: '2003',
    place: 'Najran',
    shape: 'flag',
    story: (
      <>
        I was born in Najran, a small town in Saudi Arabia where nothing interesting ever happened. The only cure
        for boredom was letting my imagination sail. Childhood was school, football and a PlayStation 2: Resident
        Evil 4 and GTA San Andreas, over and over.
      </>
    ),
    keepsakes: [
      { icon: 'video-game', label: 'A game controller' },
      { icon: 'soccer-ball', label: 'A football' },
      { icon: 'sailboat', label: 'A little boat' },
      { icon: 'backpack', label: 'A school bag' },
    ],
  },
  {
    year: '2010',
    place: 'The first computer',
    shape: 'dome',
    story: (
      <>
        A computer arrived at our house. I wasn’t making anything yet; I was a kid who ate up games and videos.
        Flash games on Friv, and Saudi YouTube:{' '}
        <span lang="ar" dir="rtl" className="journey-arabic">ايش اللي، صاحي، دحومي 999، ماينكرافت</span>
      </>
    ),
    keepsakes: [
      { icon: 'desktop-computer', label: 'A desktop computer' },
      { icon: 'computer-mouse', label: 'A mouse' },
      { icon: 'joystick', label: 'A joystick' },
      { icon: 'play-button', label: 'A play button' },
    ],
  },
  {
    year: '2014',
    place: 'Sakaka',
    shape: 'circle',
    story: (
      <>
        My father’s job moved us to Sakaka. It felt like leaving my childhood and friends behind for a city I knew
        nothing about. But I met new people there and found my love for reading, and books became my best
        companions.
      </>
    ),
    keepsakes: [
      { icon: 'package', label: 'A moving box' },
      { icon: 'books', label: 'A stack of books' },
      { icon: 'desk-lamp', label: 'A reading lamp' },
    ],
  },
  {
    year: '2018',
    place: 'Sudan',
    shape: 'triangle',
    story: <>We left Saudi Arabia for Sudan: a whole new country, and a hard step down in how we lived.</>,
    keepsakes: [
      { icon: 'luggage', label: 'A suitcase' },
      { icon: 'airplane-departure', label: 'A plane taking off' },
    ],
  },
  {
    year: '2022',
    place: 'Med school',
    shape: 'square',
    story: <>I started medical school. Honestly, I still don’t know why.</>,
    keepsakes: [
      { icon: 'stethoscope', label: 'A stethoscope' },
      { icon: 'anatomical-heart', label: 'A heart, from the anatomy book' },
      { icon: 'white-question-mark', label: 'A question mark' },
    ],
  },
  {
    year: '2023',
    place: 'Code',
    shape: 'diamond',
    story: (
      <>
        I found programming and computer science. The plan was to finish in two years, then start working and
        making money. I didn’t know enough, started from the wrong resource (OSSU), and made a lot of mistakes.
        But I learned, I came to understand CS, and I’m still learning. 2026 was my web year; 2027 will be operating
        systems and networking.
      </>
    ),
    keepsakes: [
      { icon: 'laptop', label: 'A laptop' },
      { icon: 'hot-beverage', label: 'A cup of coffee' },
      { note: 'done in 2 years', label: 'A note saying “done in 2 years”, crossed out' },
    ],
  },
];

/** The dashed line runs on to the X. */
export const ending = {
  shape: 'x' as Shape,
  title: 'Where to next?',
  story: <>And the journey’s still going… Where to? I don’t know, but let’s find out!</>,
  keepsakes: [
    { icon: 'compass', label: 'A compass' },
    { icon: 'world-map', label: 'A map' },
  ] as Keepsake[],
};
