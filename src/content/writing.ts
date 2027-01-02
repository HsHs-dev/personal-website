/**
 * What can be written in the house's Markdown, with an example of each: the help at the desk (WritingHelp.tsx) shows
 * them beside what they become. `where` is the box that has it: every box, one for a whole page, or a note's.
 * A test sees to it that nothing the parser knows is left out.
 */
export type Mark = { what: string; write: string; says?: string; where: 'all' | 'page' | 'note' };

export const MARKS: Mark[] = [
  { what: 'Paragraph', write: 'The first one.\n\nThe second one.', says: 'An empty line between them. Without it, only a new line.', where: 'all' },
  { what: 'Bold', write: '**bold words**', says: 'Ctrl B', where: 'all' },
  { what: 'Italic', write: '*words with a lean*', says: 'Ctrl I', where: 'all' },
  { what: 'Link', write: '[these words](https://example.com)', says: 'Ctrl K. For a page of this site, start with a slash: (/work).', where: 'all' },
  { what: 'Note or book', write: '[[Another note]]', says: 'Its title. A note that isn’t planted yet is fine too.', where: 'all' },
  { what: 'The same, in your words', write: '[[Another note|as I said]]', where: 'all' },
  { what: 'Heading', write: '## A heading', says: 'In a note, headings make its contents.', where: 'page' },
  { what: 'Smaller heading', write: '### A smaller one', where: 'page' },
  { what: 'Quote', write: '> What was said.\n> — Who said it', says: 'The second line can be left out.', where: 'page' },
  { what: 'List', write: '- one thing\n- another', where: 'page' },
  { what: 'Numbered list', write: '1. first this\n2. then that', where: 'page' },
  { what: 'Tooltip', write: '[these words]{what pops up}', says: 'On one line. Bold, links and [[notes]] work on the card; { and } don’t.', where: 'note' },
  { what: 'Tooltip at a star', write: 'A sentence.[*]{a side note}', where: 'note' },
  { what: 'Icon', write: 'Pulled a :carrot: today.', says: 'Its name between colons, anywhere, headings too. The Icon button has them all.', where: 'note' },
  { what: 'Icons on their own', write: ':bee: :sunflower: :bee:', says: 'A line of nothing else shows them large.', where: 'note' },
  { what: 'Highlight', write: '==worth remembering==', where: 'note' },
  { what: 'Slip of paper', write: '> [!By the way]\n> What stands on it.', says: 'A quote whose first line is a heading in [! ].', where: 'note' },
  { what: 'Break', write: '---', says: 'Three dashes with an empty line around them: a small bed of plants.', where: 'note' },
  { what: 'Picture', write: '![What it shows](/garden/paint/snail.webp "A line under it")', says: 'Paste one, or drop it in, and this is written for you. What it shows is read to those who can’t see it.', where: 'note' },
  { what: 'Demo', write: '![Move the sliders.](demo:latency)', says: 'Something to play with: one of those in src/demos, where you can add your own. The Demo button has them all.', where: 'note' },
  { what: 'Code in a line', write: 'Call `main` first.', where: 'note' },
  { what: 'Code', write: '```c\nint main(void) { return 0; }\n```', says: 'The language after the marks gives it colours: c, cpp, java, js, ts, python, sh, sql, lua, asm, css, html, json.', where: 'note' },
];
