import { workbench } from '../content/workbench';
import { books, notes, projects, topics } from '../content/house';
import { CopyButton, Eyebrow, Hero } from './shared';

export function Work() {
  return (
    <>
      <Hero title="Selected work"><p className="lead">Games, web applications, and systems projects.</p></Hero>
      <section className="content-section" aria-label="Projects">
        {projects.map((project) => (
          <article className="project-item" key={project.slug}>
            {project.detail?.screenshot && <img className="project-image" src={'/project-images/' + project.slug + '.webp'} alt={project.detail.screenshot} loading="lazy" />}
            <div>
              {project.kind && <Eyebrow>{project.kind}</Eyebrow>}
              <h2><a href={'/work/' + project.slug}>{project.title}</a></h2>
              <p>{project.description}</p>
              {project.tech?.length ? <p className="meta">{project.tech.join(' · ')}</p> : null}
            </div>
          </article>
        ))}
      </section>
      <section className="content-section">
        <h2>More from GitHub</h2>
        <ul className="plain-list">
          {workbench.map(([name, stack, summary, repo]) => (
            <li key={repo}><a href={'https://github.com/HsHs-dev/' + repo}>{name}</a><span>{stack} · {summary}</span></li>
          ))}
        </ul>
        <p><a href="https://github.com/HsHs-dev?tab=repositories">All repositories on GitHub</a></p>
      </section>
      <section className="content-section">
        <h2>Open source</h2>
        <p>CLI progress and output improvements for Bro, with implementation and review in the pull request.</p>
        <a href="https://github.com/oovaa/bro/pull/12">Read the contribution</a>
      </section>
    </>
  );
}

export function Project({ project }: { project: typeof projects[number] }) {
  const detail = project.detail;
  return (
    <article className="reading-column prose">
      <Eyebrow>{project.kind || 'Project'}</Eyebrow>
      <h1 tabIndex={-1}>{project.title}</h1>
      <p className="lead">{project.description}</p>
      <div className="inline-actions">
        {project.live && <a className="button-link" href={project.live}>Open live project</a>}
        {project.source && <a href={project.source}>View source on GitHub</a>}
      </div>
      {project.challenge && <section><h2>The challenge</h2><p>{project.challenge}</p></section>}
      {project.tech?.length ? <section><h2>Built with</h2><p>{project.tech.join(' · ')}</p></section> : null}
      {detail && <section><h2>{detail.heading}</h2><p>{detail.explanation}</p>
        {detail.screenshot && <figure className="project-detail-image"><img src={'/project-images/' + project.slug + '.webp'} alt={detail.screenshot} /><figcaption>{detail.screenshot}</figcaption></figure>}
      </section>}
      <p><a href="/work">← All projects</a></p>
    </article>
  );
}

export function Library() {
  const groups = [...new Set(books.map((book) => book.group))];
  return (
    <>
      <Hero title="Library"><p className="lead">Books I’ve read or want to spend time with.</p></Hero>
      {groups.map((group) => (
        <section className="content-section" key={group}>
          <h2>{group}</h2>
          <ul className="book-list">
            {books.filter((book) => book.group === group).map((book) => (
              <li key={book.slug}>
                <a className="book-link" href={'/library/' + book.slug}>
                  {book.cover ? <img src={book.cover} alt="" loading="lazy" /> : <span className="book-placeholder" aria-hidden="true">{book.title.slice(0, 1)}</span>}
                  <span><strong>{book.title}</strong><small>{book.author}</small></span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Book({ book }: { book: typeof books[number] }) {
  return (
    <article className="reading-column prose">
      <Eyebrow>Library · {book.group}</Eyebrow>
      <h1 tabIndex={-1}>{book.title}</h1>
      <p className="lead">{book.author}</p>
      {book.cover && <img className="book-detail-cover" src={book.cover} alt={`${book.title} cover`} />}
      {book.notes && <section><h2>Reading notes</h2><p>{book.notes}</p></section>}
      <p><a href="/library">← Back to the library</a></p>
    </article>
  );
}

export function Garden({ topic }: { topic?: string }) {
  const selected = topics.find((item) => item.slug === topic);
  const shownTopics = selected ? [selected] : topics;
  return (
    <>
      <Hero title={selected?.title || 'Garden'}><p className="lead">Notes on things I’m learning, noticing, and following.</p></Hero>
      {shownTopics.map((item) => {
        const topicNotes = notes.filter((note) => note.topicSlug === item.slug);
        return (
          <section className="content-section" key={item.slug}>
            <h2>{item.title}</h2>
            {!topicNotes.length ? <p>No notes here yet.</p> : <ul className="note-list">{topicNotes.map((note) => (
              <li key={note.slug}><a href={'/garden/' + note.slug}>{note.title}</a><p>{note.summary}</p></li>
            ))}</ul>}
          </section>
        );
      })}
      {selected && <p className="content-section"><a href="/garden">← All garden notes</a></p>}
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
    <article className="reading-column prose">
      <Eyebrow><a href="/garden">Garden</a> · {note.topic}</Eyebrow>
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
