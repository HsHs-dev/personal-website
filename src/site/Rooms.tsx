import { Reflection } from './library/Reflection';
import { LibraryShelf } from './library/LibraryShelf';
import { workbench } from '../content/workbench';
import { books, garden, projects } from '../content/house';
import { Hero } from './shared';

const list = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });
/** "Published application. React, State machines, and Web Audio." — a sentence, not a string of separators. */
function details(kind?: string, tech?: readonly string[]) {
  const parts = [kind?.replaceAll(' · ', ', '), tech?.length ? list.format(tech) : ''].filter(Boolean);
  return parts.length ? parts.join('. ') + '.' : '';
}
// Intrinsic sizes keep the layout still while screenshots load.
const shotSize: Record<string, [number, number]> = {
  'assembly-server': [1280, 643], 'brutal-tomato': [1280, 850], 'frontend-mentor-gallery': [1280, 850], 'memory-sequence': [1280, 625],
};

export function Work() {
  return (
    <>
      <Hero title="Work"><p className="lead">Games, web applications, and systems projects.</p></Hero>
      <section className="page-column" aria-label="Projects">
        <ul className="project-list">
          {projects.map((project) => (
            <li className="project-item" key={project.slug}>
              <div className="project-text">
                <h2><a className="title-link" href={'/work/' + project.slug}>{project.title}</a></h2>
                <p>{project.description}</p>
                <p className="meta">{details(project.kind, project.tech)}</p>
              </div>
              {project.detail?.screenshot && <img className="project-image" src={'/project-images/' + project.slug + '.webp'} alt="" width={shotSize[project.slug]?.[0]} height={shotSize[project.slug]?.[1]} loading="lazy" />}
            </li>
          ))}
        </ul>
      </section>
      <section className="page-column section-gap">
        <h2>Other projects</h2>
        <ul className="index-list">
          <li>
            <a className="title-link" href="https://github.com/oovaa/bro/pull/12">Bro: CLI progress and output</a>
            <span>Open source. A merged pull request with implementation and review.</span>
          </li>
          {workbench.map(([name, stack, summary, repo]) => (
            <li key={repo}><a className="title-link" href={'https://github.com/HsHs-dev/' + repo}>{name}</a><span>{stack.replaceAll(' · ', ', ')}. {summary}</span></li>
          ))}
        </ul>
        <p><a href="https://github.com/HsHs-dev?tab=repositories">All repositories on GitHub</a></p>
      </section>
    </>
  );
}

export function Project({ project }: { project: typeof projects[number] }) {
  const detail = project.detail;
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>{project.title}</h1>
      <p className="lead">{project.description}</p>
      <div className="inline-actions">
        {project.live && <a className="button-link" data-press="hi75-soft" href={project.live}>Open live project</a>}
        {project.source && <a href={project.source}>View source on GitHub</a>}
      </div>
      <p className="meta">{details(project.kind, project.tech)}</p>
      {project.challenge && <section><h2>The challenge</h2><p>{project.challenge}</p></section>}
      {detail && <section><h2>{detail.heading}</h2><p>{detail.explanation}</p>
        {detail.screenshot && <figure className="project-detail-image"><img src={'/project-images/' + project.slug + '.webp'} alt={detail.screenshot} width={shotSize[project.slug]?.[0]} height={shotSize[project.slug]?.[1]} /><figcaption>{detail.screenshot}</figcaption></figure>}
      </section>}
      <p className="back-link"><a href="/work">More work</a></p>
    </article>
  );
}

export function Library() {
  return <LibraryShelf />;
}

export function Book({ book }: { book: typeof books[number] }) {
  return (
    <article className="page-column prose book-detail">
      {book.cover && <img className="book-detail-cover" src={book.cover} alt={`${book.title} cover`} width={200} height={300} />}
      <div>
        <h1 tabIndex={-1} dir="auto">{book.title}</h1>
        <p className="lead" dir="auto">{book.author}</p>
        <p className="book-shelf">{{ read: 'On the Read shelf', reading: 'Reading it now', want: 'On the Want to read pile' }[book.status ?? 'read']}</p>
        {book.notes && <section><h2>Reading notes</h2><p dir="auto">{book.notes}</p></section>}
        {book.reflection && <Reflection text={book.reflection} />}
        {(garden.bookMentions.get(book.slug) ?? []).length > 0 && (
          <section className="book-mentions">
            <h2>In the garden</h2>
            <ul>{garden.bookMentions.get(book.slug)!.map((mention) => <li key={mention.slug}><a href={'/garden/' + mention.slug} dir="auto">{mention.title}</a></li>)}</ul>
          </section>
        )}
        <p><a href="/library">Back to the library</a></p>
      </div>
    </article>
  );
}

