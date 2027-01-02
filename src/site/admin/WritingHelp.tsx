import { garden } from '../../content/house';
import { parseMarkdown } from '../../content/markdown';
import { MARKS } from '../../content/writing';
import { Markdown } from '../Markdown';

const links = { resolve: garden.resolve };

/** Everything that can be written in a box of words: what to type, and beside it what it becomes (it is the real thing, so its cards open too). */
export function WritingHelp({ id, page, rich }: { id: string; page: boolean; rich: boolean }) {
  // The example is a note there is, so that its link is one.
  const example = garden.notes[0]?.title ?? 'Another note';
  const all = rich && garden.notes.find(({ slug }) => slug === 'about-this-garden');
  return (
    <dl id={id} className="writing-help">
      {MARKS.filter(({ where }) => where === 'all' || (where === 'page' ? page : rich)).map(({ what, write, says }) => {
        const text = write.replace('Another note', example);
        return (
          <div key={what}>
            <dt>{what}</dt>
            <dd><pre tabIndex={0} aria-label={'To write: ' + what}>{text}</pre></dd>
            <dd className="garden-prose"><Markdown blocks={parseMarkdown(text)} links={links} /></dd>
            {says && <dd className="writing-says">{says}</dd>}
          </div>
        );
      })}
      {all && <div><dt>All of it, in one note</dt><dd><a href={'/garden/' + all.slug} target="_blank" rel="noopener">{all.title}</a></dd><dd className="writing-says">Open it here at the desk to see how it is written.</dd></div>}
    </dl>
  );
}
