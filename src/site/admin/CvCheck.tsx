import { useMemo } from 'react';
import type { Sections } from '../../content/workModel';
import saved from '../cv/cv.json';
import { understand } from '../cv/model';
import type { CvFile } from '../cv/read';
import { changesOf } from './cvChanges';

const things = (n: number) => (n === 1 ? 'one thing' : n + ' things');
/** What the page at /cv gains and loses with a new CV. */
export default function CvCheck({ file, groups }: { file: CvFile; groups: Sections }) {
  const { now, was, gone, fresh, could, strangers, phone } = useMemo(() => changesOf(understand(saved as CvFile, groups), understand(file, groups)), [file, groups]);
  return (
    <div className="cv-check" role="status">
      <p>The page can be made from it. {now === was ? `As before, ${things(now)} on it can be clicked.` : `${things(now).replace(/^o/, 'O')} on it can be clicked, ${was} on the one online.`}</p>
      {phone && <p className="room-wrong">A telephone number would be on the page: {phone}. In the PDF, make it a link to tel:, and the page leaves it out.</p>}
      {gone.length > 0 && <div><h4>No longer there</h4><ul>{gone.map((name) => <li key={name} dir="auto">{name}</li>)}</ul><p className="desk-hint">What is in quotation marks has to be on the CV in exactly these words. A skill has to be written in a project’s technologies here in Work.</p></div>}
      {fresh.length > 0 && <div><h4>New</h4><ul>{fresh.map((name) => <li key={name} dir="auto">{name}</li>)}</ul></div>}
      {strangers.length > 0 && <div><h4>Projects that Work doesn’t have</h4><ul>{strangers.map((name) => <li key={name} dir="auto">{name}</li>)}</ul><p className="desk-hint">They are found by their link to GitHub, which has to be the same on both.</p></div>}
      {could.length > 0 && <p className="desk-hint">Would wake one more: {could.map((words) => `“${words}”`).join(', ')}.</p>}
    </div>
  );
}
