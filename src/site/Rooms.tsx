import { workbench } from '../content/workbench';
import { books, notes, projects, topics } from '../content/house';
import { CopyButton, Hero } from './shared';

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
        {project.live && <a className="button-link" href={project.live}>Open live project</a>}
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
  return (
    <>
      <Hero title="Library"><p className="lead">Books I’ve read or want to spend time with.</p></Hero>
      <section className="page-column" aria-label="Books">
        <ul className="shelf">
          {books.map((book) => (
            <li key={book.slug}>
              <a className="book-link" href={'/library/' + book.slug}>
                {book.cover ? <img src={book.cover} alt="" width={200} height={300} loading="lazy" /> : <span className="book-placeholder" aria-hidden="true">{book.title.slice(0, 1)}</span>}
                <strong dir="auto">{book.title}</strong>
                <small dir="auto">{book.author}</small>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function Book({ book }: { book: typeof books[number] }) {
  return (
    <article className="page-column prose book-detail">
      {book.cover && <img className="book-detail-cover" src={book.cover} alt={`${book.title} cover`} width={200} height={300} />}
      <div>
        <h1 tabIndex={-1} dir="auto">{book.title}</h1>
        <p className="lead" dir="auto">{book.author}</p>
        {book.notes && <section><h2>Reading notes</h2><p>{book.notes}</p></section>}
        <p><a href="/library">Back to the library</a></p>
      </div>
    </article>
  );
}

export function Garden({ topic }: { topic?: string }) {
  const selected = topics.find((item) => item.slug === topic);
  const shown = selected ? notes.filter((note) => note.topicSlug === selected.slug) : notes;
  return (
    <>
      <Hero title={selected ? selected.title : 'Garden'}>
        {selected ? <p className="lead"><a href="/garden">All notes</a></p> : <p className="lead">Notes on things I’m learning, noticing, and following.</p>}
      </Hero>
      <section className="page-column" aria-label="Notes">
        {!shown.length ? <p>No notes here yet.</p> : <ul className="note-list">{shown.map((note) => (
          <li key={note.slug}>
            <a className="title-link" href={'/garden/' + note.slug}>{note.title}</a>
            <p>{note.summary}</p>
            {!selected && <p className="meta"><a href={'/garden/topics/' + note.topicSlug}>{note.topic}</a></p>}
          </li>
        ))}</ul>}
      </section>
    </>
  );
}

function PostText({ text }: { text: string }) {
  const markdownLink = /\[([^\]\n]+)\]\(((?:https?:\/\/|\/(?!\/))[^()\s\\]+)\)/g;
  const parts = [];
  let start = 0;
  for (const match of text.matchAll(markdownLink)) {
    parts.push(text.slice(start, match.index), <a key={match.index} href={match[2]}>{match[1]}</a>);
    start = match.index + match[0].length;
  }
  parts.push(text.slice(start));
  return <>{parts}</>;
}

export function Note({ note }: { note: typeof notes[number] }) {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>{note.title}</h1>
      <p className="lead">{note.summary}</p>
      {note.sections.map(([title, body], index) => (
        <section key={index}>
          {title && <h2>{title}</h2>}
          {body.split(/\r?\n\s*\n/).map((paragraph, paragraphIndex) => <p key={paragraphIndex}><PostText text={paragraph} /></p>)}
        </section>
      ))}
      <div className="inline-actions"><a href={'/garden/topics/' + note.topicSlug}>More in {note.topic}</a><CopyButton text={() => new URL('/garden/' + note.slug, location.origin).href} /></div>
    </article>
  );
}
