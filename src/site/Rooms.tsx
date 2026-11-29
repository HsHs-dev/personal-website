import { useRef, useState } from 'react';
import { details } from '../content/projectDetails';
import { books, projects, notes, topics } from '../content/house';
import { AboutScene, DeskScene, LibraryScene, PondScene, ProjectArt } from '../design-preview/Scenes';
import { BookCover, CopyButton, Eyebrow, Hero } from './shared';

export function About() {
  const objects = [
    ['Notebook', 'The little drawings and handwritten labels give this room its diary-like feel.'],
    ['Working desk', 'On the desk are projects in React, Java, and assembly. Each has a page in Work.'],
    ['Bookshelf', 'Six books have a place in the reading loft. Open a cover to visit its reading sheet.'],
  ];
  const [selected, select] = useState(0);
  return <><Hero eyebrow="01 / About" title="Hi, I’m Hassan." art={<AboutScene />}>
    <p className="dp-lead">Welcome to my little home on the internet.</p>
    <a className="dp-text-link" href="#notebook">Open the notebook ↓</a>
  </Hero><section id="notebook" className="dp-about-story">
    <aside><span className="dp-handwritten">Around the room</span>
      <div className="dp-chips" role="group" aria-label="Objects in the room">{objects.map(([name], i) =>
        <button key={name} aria-pressed={selected === i} onClick={() => select(i)}>{name}</button>)}</div>
      <p aria-live="polite">{objects[selected][1]}</p></aside>
    <article className="dp-notebook"><Eyebrow>From my notebook</Eyebrow><h2>Learning by making</h2>
      <p>My projects range from a memory game in React to a version-control system in Java and an HTTP server in assembly. You can play the game, browse the code, or follow a project from the working desk.</p>
      <a href="/work">Visit my desk ↗</a><h2>On the table now</h2>
      <p>This home is a project too. Its entrance is drawn in Three.js, its rooms are illustrated in code, and its Garden holds notes on how the pieces fit together.</p>
      <a href="/garden/four-doors-one-canvas">Read about the doors ↗</a></article>
  </section></>;
}

export function Work() {
  return <><Hero eyebrow="02 / The working desk" title="Selected work" art={<DeskScene />}>
    <p className="dp-lead">Interfaces to try, systems to take apart, and the code behind them.</p>
    <div className="dp-actions"><a className="dp-button primary" href="#projects">Explore the projects ↓</a><a href="/contact">Get in touch</a>
    <a href="https://drive.google.com/file/d/1QQOJm9m1mNcCCCr9Xm8IQejK1jASoPrP/view">CV ↗</a></div>
  </Hero><section id="projects" aria-label="Projects">{projects.map(p =>
    <article className="dp-project-row" key={p.slug}>{details[p.slug]?.screenshot
      ? <img className="project-thumbnail" src={'/project-images/' + p.slug + '.webp'} alt="" loading="lazy"/>
      : <ProjectArt kind={p.visual}/>}<div>
      <Eyebrow>{p.kind}</Eyebrow><h2><a href={'/work/' + p.slug}>{p.title}</a></h2><p>{p.description}</p>
      <div className="dp-tags">{p.tech.map(t => <span key={t}>{t}</span>)}</div></div></article>)}</section>
    <section className="dp-section"><Eyebrow>Open source</Eyebrow><h2>Contributing to Bro</h2>
    <p>CLI progress and output improvements, with the implementation and review in the pull request.</p>
    <a href="https://github.com/oovaa/bro/pull/12">Read the contribution ↗</a></section></>;
}

export function Project({project: p}: { project: typeof projects[number] }) {
  const detail = details[p.slug];
  const dialog = useRef<HTMLDialogElement>(null);
  const image = '/project-images/' + p.slug + '.webp';
  return <><Hero eyebrow={p.kind} title={p.title} art={p.visual && <ProjectArt kind={p.visual} />}>
    <p className="dp-lead">{p.description}</p><div className="dp-actions">
      {p.live && <a className="dp-button primary" href={p.live}>Open live app ↗</a>}
      {p.source && <a className="dp-text-link" href={p.source}>Explore source ↗</a>}</div></Hero>
    <article className="dp-prose"><h2>Inside the project</h2>{p.challenge && <p>{p.challenge}</p>}
    <div className="dp-tags">{p.tech.map(t => <span key={t}>{t}</span>)}</div></article>
    {detail && <section className="dp-section dp-prose"><h2>{detail.heading}</h2><p>{detail.explanation}</p>
      {detail.screenshot && <figure className="project-figure">
        <button aria-label={'Enlarge screenshot of ' + p.title} onClick={() => dialog.current?.showModal()}>
          <img src={image} loading="lazy" alt={detail.screenshot}/></button><figcaption>{detail.screenshot}</figcaption>
        <dialog ref={dialog} className="dp-dialog project-zoom" aria-label={p.title + ' screenshot'}>
          <form method="dialog"><button className="dp-button">Close image</button></form><img src={image} alt={detail.screenshot}/>
        </dialog></figure>}</section>}
    <a className="dp-text-link" href="/work">← All projects</a></>;
}

export function Library({params}: {params: URLSearchParams}) {
  const category = params.get('category') || 'All books';
  const list = params.get('view') === 'list';
  function href(group: string, listView: boolean) {
    const query = new URLSearchParams();
    if (group !== 'All books') query.set('category', group);
    if (listView) query.set('view', 'list');
    return '/library' + (query.size ? '?' + query : '');
  }
  const shown = books.filter(b => category === 'All books' || category === b.group);
  return <><Hero eyebrow="03 / The reading loft" title="A shelf to linger by." art={<LibraryScene />}>
    <p className="dp-lead">Pull a book from the shelf and open its reading sheet.</p></Hero>
    <section className="dp-library-catalog"><div className="dp-section-heading">
    <nav className="house-filters" aria-label="Book categories">{['All books', ...new Set(books.map(b => b.group))].map(g =>
      <a key={g} aria-current={category === g ? 'true' : undefined} href={href(g,list)}>{g}</a>)}</nav>
    <nav className="house-filters" aria-label="Book display">{['Shelf','List'].map(v =>
      <a key={v} aria-current={list === (v === 'List') ? 'true' : undefined} href={href(category,v === 'List')}>{v}</a>)}</nav></div>
    <div className={list ? 'dp-book-list' : 'dp-bookshelf'}>{shown.map(b =>
      <a className="dp-book" href={'/library/' + b.slug} key={b.slug}><BookCover book={b}/><div><h2>{b.title}</h2><p>{b.author}</p></div></a>)}</div>
    <p className="dp-meta" role="status">{shown.length} books on this shelf. {!shown.length && <a href="/library">Show all books</a>}</p></section></>;
}

export function Book({book}: {book: typeof books[number]}) {
  const next = books[(books.indexOf(book) + 1) % books.length];
  return <><div className="dp-book-intro"><BookCover book={book}/><div><Eyebrow>On the shelf / {book.group}</Eyebrow>
    <h1 tabIndex={-1}>{book.title}</h1><p className="dp-lead">{book.author}</p><a href="/library">Back to the bookshelf</a></div></div>
    <article className="dp-reading-sheet dp-prose"><Eyebrow>In the margins</Eyebrow><h2>Reading notes</h2>
    <p>No reading notes have been added for this book yet.</p></article>
    <nav className="dp-book-pagination" aria-label="Other books"><a href={'/library/' + next.slug}>Next on the shelf · {next.title} ↗</a></nav></>;
}

export function Garden({topic}: {topic?: string}) {
  const shown = notes.filter(n => !topic || topic === n.topicSlug);
  return <><Hero eyebrow="04 / Beside the pond" title={topic ? shown[0].topic : 'Things with room to grow.'}>
    <p className="dp-lead">Field notes from building this little home.</p></Hero><PondScene/>
    <section className="dp-section"><nav className="house-filters" aria-label="Garden topics">
    <a href="/garden" aria-current={!topic ? 'page' : undefined}>All notes</a>{topics.map(t =>
      <a key={t.slug} aria-current={topic === t.slug ? 'page' : undefined} href={'/garden/topics/' + t.slug}>{t.title}</a>)}</nav>
    <div className="dp-note-list">{shown.map(n => <article key={n.slug}><Eyebrow>Field note / {n.topic}</Eyebrow>
      <h2><a href={'/garden/' + n.slug}>{n.title}</a></h2><p>{n.summary}</p></article>)}</div></section></>;
}

export function Note({note}: {note: typeof notes[number]}) {
  return <><Hero eyebrow={'Garden / ' + note.topic} title={note.title}><p className="dp-lead">{note.summary}</p></Hero>
    <article className="dp-garden-paper dp-prose">{note.sections.map(([title, body]) =>
      <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
      <div className="dp-actions"><a href={'/garden/topics/' + note.topicSlug}>More in {note.topic}</a>
      <CopyButton text={() => new URL('/garden/' + note.slug, location.origin).href}/></div></article></>;
}
