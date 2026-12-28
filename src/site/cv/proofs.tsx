import type { ReactNode } from 'react';
import { History } from '../work/figures/History';
import { KeyPad } from '../work/figures/KeyPad';
import { Digits } from '../work/figures/Digits';
import { Notes } from '../work/figures/ladder';
import { RequestTrace } from '../work/figures/RequestTrace';
import { Rows } from '../work/Rows';
import { Clock, Dots, Ink, Sha } from './Answers';
import type { Cv, Lens, Sheet } from './model';

type Proof = { title: string; text?: ReactNode; show?: ReactNode };

const lenses: Record<Lens, (sheet: Sheet, cv: Cv) => Proof> = {
  tags: () => ({ title: 'Semantic HTML', text: 'This page isn’t a picture of a CV. It is real headings, lists and links, and these are their names.' }),
  layers: () => ({ title: 'CSS', text: 'The same sheet, taken apart: every line lifted by what it is. No images, no 3D library.' }),
  motion: (sheet) => ({ title: 'Motion', text: 'Every line in its turn, in the order you would read them.', show: <button type="button" className="pill" data-press="hi75-soft" onClick={sheet.replay}>Again</button> }),
  width: (sheet) => ({
    title: 'Responsive design', text: 'Make the sheet narrower. At the width of a phone it stops being a page and becomes a column, with the same words in the same order.',
    show: <label className="cv-field">Width <input type="range" min={320} max={820} step={1} value={sheet.width} onChange={(event) => sheet.setWidth(+event.target.value)} /> <output>{sheet.width}px</output></label>,
  }),
  type: (_, { sizes }) => ({ title: 'Typography', text: `One family, two weights and ${sizes.length} sizes: ${sizes.slice(0, -1).join(', ')} and ${sizes.at(-1)} points. The lines are where the letters stand.` }),
  order: (sheet) => ({
    title: 'Accessibility', text: 'The numbers are the order a screen reader takes it in. Everything here works from a keyboard too.',
    show: <ul className="cv-key"><li>Text on paper: {sheet.contrast[0].toFixed(1)} to 1</li><li>Links on paper: {sheet.contrast[1].toFixed(1)} to 1</li><li>The guidelines ask for 4.5</li></ul>,
  }),
};

/** What a mark opens. */
export function proofOf(cv: Cv, id: string, sheet: Sheet): Proof {
  const { evidence, found, speed } = cv;
  if (id in lenses) return lenses[id as Lens](sheet, cv);
  if (id in evidence) {
    const { name, projects } = evidence[id];
    return { title: name, text: projects.length === 1 ? 'Where I used it.' : `Where I used it: ${projects.length} projects.`, show: <><Rows projects={projects} />{/risc-v/i.test(name) && <Digits />}</> };
  }
  if (id in speed) {
    const { title, live } = speed[id];
    return { title: 'Don’t take my word for it', text: `Google’s own test, run on ${title} while you wait. It takes about half a minute.`, show: <a className="pill" data-press="hi75-soft" href={'https://pagespeed.web.dev/analysis?form_factor=desktop&url=' + encodeURIComponent(live!)}>Test it now</a> };
  }
  switch (id) {
    case 'clock': return { title: 'My time and yours', show: <Clock /> };
    case 'keypad': return { title: 'Four states', text: 'Play a round, and watch the words underneath: the game is only ever in one of them.', show: <KeyPad /> };
    case 'notes': return { title: 'Nine notes', text: 'No recordings. Your browser makes each one as you press.', show: <Notes /> };
    case 'ink': return { title: 'One variable', text: 'It works on this sheet too. Pick a colour, and watch the headings and links.', show: <Ink sheet={sheet} /> };
    case 'request': return { title: 'Follow one request', text: 'This is the code that runs.', show: <RequestTrace /> };
    case 'history': return { title: 'Branch and merge', text: 'Try the commands.', show: <History /> };
    case 'sha': return { title: 'Named by what it holds', text: 'Change one letter, and it is a different file with a different name.', show: <Sha /> };
    case 'dots': return { title: `${found.dots[1]}+ challenges`, show: <Dots said={found.dots} /> };
  }
  return { title: '' };
}
