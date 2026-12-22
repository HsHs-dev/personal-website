import shots from './shots.json';

/**
 * What the Work room says about each project, beyond its record in content/projects. Every number here
 * was counted in the project's own repository (dates and commits from git, lines with wc), so change
 * one only by counting again. A project with no entry here still gets a page, from its record alone.
 */
export type Facts = {
  /** One line, set large. */
  claim: string;
  /** Two sentences at most, under it. */
  summary: string;
  /** What its main button says, when it can be opened. */
  open?: string;
  /** For "Side by side" and its own page. */
  made: string; written: string; runs: string; why: string;
  specs: [string, string][];
};

export const facts: Record<string, Facts> = {
  'memory-sequence': {
    claim: 'How far can you remember?',
    summary: 'It plays you a sequence, one key longer every round. This one works, so go ahead.',
    open: 'Open the full game',
    made: 'Aug to Oct 2026', written: 'React 19', runs: 'In your browser', why: 'My React capstone',
    specs: [
      ['Written in', 'React 19 and JavaScript, with Motion for the animation and Tailwind CSS for the styling'],
      ['Sound', 'Web Audio. No sound files.'],
      ['Pages', 'The game and a public leaderboard, with React Router'],
      ['Built', '30 August to 14 October 2026, in 55 commits'],
      ['Ships with', 'Vite, then GitHub Actions to GitHub Pages'],
      ['Licence', 'MIT'],
    ],
  },
  'brutal-tomato': {
    claim: 'Focus, at full volume.',
    summary: 'A Pomodoro timer drawn in thick borders and hard shadows. You can read it from across the room.',
    open: 'Open the timer',
    made: 'Oct to Nov 2026', written: 'React 19', runs: 'In your browser', why: 'To design loudly',
    specs: [
      ['Written in', 'React 19 and JavaScript, with Tailwind CSS'],
      ['Type', 'Archivo Black for the digits, Space Grotesk for the words'],
      ['Sessions', 'Focus, short break and long break, with lengths you can change'],
      ['Built', '11 October to 12 November 2026, in 34 commits'],
      ['Ships with', 'Vite and a small prerender script, on Netlify'],
      ['Still to come', 'Reports and signing in'],
    ],
  },
  'assembly-server': {
    claim: '482 lines. No libraries.',
    summary: 'A web server in x86-64 assembly. There is nothing between it and the Linux kernel.',
    made: 'Apr to Jun 2026', written: 'x86-64 assembly', runs: 'On Linux', why: 'To see what is underneath',
    specs: [
      ['Written in', 'x86-64 assembly, Intel syntax'],
      ['Uses', 'Linux system calls only. No libc.'],
      ['Speaks', 'HTTP, with GET to read a file and POST to write one'],
      ['Many visitors', 'One process each, made with fork'],
      ['Built', '11 April to 9 June 2026, in 24 commits'],
      ['Good for', 'Learning. It is not hardened for the open internet.'],
    ],
  },
  gitlet: {
    claim: 'Git, from the inside.',
    summary: 'Commits, branches and merges, built from scratch in Java for Berkeley’s CS61B.',
    made: 'Mar 2026', written: 'Java', runs: 'In a terminal', why: 'Coursework, CS61B',
    specs: [
      ['Written in', 'Java, with only its standard library and the course’s helper classes'],
      ['Commands', '13'],
      ['Stores', 'Every version of every file once, named by its SHA-1 hash'],
      ['Built', '20 to 27 March 2026, in 13 commits'],
      ['Still to come', 'Marking conflicts when both branches change the same file'],
    ],
  },
  'frontend-mentor-gallery': {
    claim: 'Eleven designs, matched by eye.',
    summary: 'Frontend Mentor hands you a picture. Everything after that is up to you.',
    open: 'Open the gallery',
    made: 'Jun to Nov 2026', written: 'HTML and CSS', runs: 'In your browser', why: 'Practice',
    specs: [
      ['Written in', 'HTML, CSS and a little JavaScript. No frameworks.'],
      ['Holds', 'Eleven finished challenges, each with its source'],
      ['Built', '26 June to 1 November 2026, in 36 commits'],
      ['Ships with', 'GitHub Pages'],
    ],
  },
  'typescript-applications': {
    claim: 'Only the right shape fits.',
    summary: 'My way through Full Stack Open’s TypeScript part. The first app is done, and the next is on the bench.',
    made: 'Since Nov 2026', written: 'TypeScript', runs: 'On Node.js', why: 'Coursework, in progress',
    specs: [
      ['Written in', 'TypeScript, with Express'],
      ['Done', 'The Health App: a small API for body mass index and exercise targets, eight exercises'],
      ['Checked by', 'The course’s own Playwright tests'],
      ['Next', 'Patientor, a patient record with a React front end'],
    ],
  },
};

/** The objects in the line-up photo: where each stands, as fractions of the picture (measured by scripts/work-shots.py). */
export const familySpots = shots.family.spots as unknown as Record<string, readonly [left: number, top: number, width: number, height: number]>;

/** Projects photographed in one light only, because their own page is that colour. */
export const oneLight: Record<string, string> = { 'brutal-tomato': 'brutal', 'assembly-server': 'server' };
/** The rest have a day and a night photo. */
export const twoLights: Record<string, string> = {
  'memory-sequence': 'memory', gitlet: 'gitlet', 'frontend-mentor-gallery': 'gallery', 'typescript-applications': 'types',
};

export const hasShot = (slug: string) => slug in oneLight || slug in twoLights;

/** The eleven challenges, in the order they stand in the photo. */
export const challenges: readonly [folder: string, title: string][] = [
  ['qr-code-component', 'QR code'],
  ['blog-preview-card', 'Blog preview card'],
  ['recipe-page-main', 'Recipe page'],
  ['social-links-profile-main', 'Social links'],
  ['testimonials-grid-section-main', 'Testimonials grid'],
  ['time-tracking-dashboard-main', 'Time tracking dashboard'],
  ['product-preview-card-component-main', 'Product card'],
  ['meet-landing-page', 'Meet landing page'],
  ['newsletter-sign-up-with-success-message-main', 'Newsletter sign-up'],
  ['four-card-feature-section-master', 'Four card section'],
  ['article-preview-component-master', 'Article preview'],
];

export const commands: readonly [name: string, does: string][] = [
  ['init', 'Start a history in this folder.'],
  ['add', 'Set a file aside for the next commit.'],
  ['rm', 'Take a file out of it.'],
  ['commit', 'Save a snapshot, with a message.'],
  ['log', 'Walk back from here to the first commit.'],
  ['global-log', 'Every commit ever made.'],
  ['find', 'Commits with a given message.'],
  ['status', 'What is staged, and which branch you are on.'],
  ['checkout', 'Bring back a file, or a whole branch.'],
  ['branch', 'Start a second line of work.'],
  ['rm-branch', 'Forget one.'],
  ['reset', 'Move the branch back to a commit.'],
  ['merge', 'Bring two lines together.'],
];
