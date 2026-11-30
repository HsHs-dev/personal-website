import { useRef } from 'react';
import {workbench} from '../content/workbench';
import { books, projects, notes, topics } from '../content/house';
import { DeskScene, LibraryScene, PondScene, ProjectArt } from '../design-preview/Scenes';
import { CopyButton, Eyebrow, Hero } from './shared';

export function Work() {
  return <><Hero title="Selected work" art={<DeskScene />}>
    <p className="dp-lead">Games, interfaces, and systems projects in React, Java, and assembly.</p>
    <div className="dp-actions"><a className="dp-button primary" href="#projects">Explore the projects ↓</a><a href="/contact">Get in touch</a>
    <a href="https://drive.google.com/file/d/1QQOJm9m1mNcCCCr9Xm8IQejK1jASoPrP/view">CV ↗</a></div>
  </Hero><section id="projects" aria-label="Projects">{projects.map(p =>
    <article className="dp-project-row" key={p.slug}>{p.detail?.screenshot
      ? <img className="project-thumbnail" src={'/project-images/' + p.slug + '.webp'} alt="" loading="lazy"/>
      : p.visual ? <ProjectArt kind={p.visual}/> : null}<div>
      {p.kind && <Eyebrow>{p.kind}</Eyebrow>}<h2><a href={'/work/' + p.slug}>{p.title}</a></h2><p>{p.description}</p>
      <div className="dp-tags">{p.tech?.map(t => <span key={t}>{t}</span>)}</div></div></article>)}</section>
    <section className="dp-section"><h2>From my repositories</h2><div className="project-archive">{workbench.map(([name,stack,summary,repo])=>
      <a key={repo} href={'https://github.com/HsHs-dev/'+repo}><small>{stack}</small><strong>{name} ↗</strong><span>{summary}</span></a>)}</div>
      <p><a href="https://github.com/HsHs-dev?tab=repositories">All repositories ↗</a></p></section>
    <section className="dp-section"><Eyebrow>Open source</Eyebrow><h2>Contributing to Bro</h2>
    <p>CLI progress and output improvements, with the implementation and review in the pull request.</p>
    <a href="https://github.com/oovaa/bro/pull/12">Read the contribution ↗</a></section></>;
}

export function Project({project: p}: { project: typeof projects[number] }) {
  const detail = p.detail;
  const dialog = useRef<HTMLDialogElement>(null);
  const image = '/project-images/' + p.slug + '.webp';
  return <><Hero eyebrow={p.kind} title={p.title} art={p.visual && <ProjectArt kind={p.visual} />}>
    <p className="dp-lead">{p.description}</p><div className="dp-actions">
      {p.live && <a className="dp-button primary" href={p.live}>Open live app ↗</a>}
      {p.source && <a className="dp-text-link" href={p.source}>Explore source ↗</a>}</div></Hero>
    {(p.challenge || Boolean(p.tech?.length)) && <article className="dp-prose"><h2>Inside the project</h2>{p.challenge && <p>{p.challenge}</p>}
    <div className="dp-tags">{p.tech?.map(t => <span key={t}>{t}</span>)}</div></article>}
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
  return <><Hero title="Library" art={<LibraryScene />}>
    </Hero>
    <section className="dp-library-catalog"><div className="dp-section-heading">
    <nav className="house-filters" aria-label="Book categories">{['All books', ...new Set(books.map(b => b.group))].map(g =>
      <a key={g} aria-current={category === g ? 'true' : undefined} href={href(g,list)}>{g}</a>)}</nav>
    <nav className="house-filters" aria-label="Book display">{['Shelf','List'].map(v =>
      <a key={v} aria-current={list === (v === 'List') ? 'true' : undefined} href={href(category,v === 'List')}>{v}</a>)}</nav></div>
    <div className={list ? 'dp-book-list' : 'dp-bookshelf'}>{shown.map(b =>
      <a className="dp-book" href={'/library/' + b.slug} key={b.slug}>{b.cover && <img className="edition" src={b.cover} alt="" loading="lazy"/>}<div><h2>{b.title}</h2><p>{b.author}</p></div></a>)}</div>
    <p className="dp-meta" role="status">{shown.length} books on this shelf. {!shown.length && <a href="/library">Show all books</a>}</p></section></>;
}

export function Book({book}: {book: typeof books[number]}) {
  const next = books[(books.indexOf(book) + 1) % books.length];
  return <><div className="dp-book-intro">{book.cover && <img className="edition" src={book.cover} alt={book.title+' cover'}/>}<div><Eyebrow>On the shelf / {book.group}</Eyebrow>
    <h1 tabIndex={-1}>{book.title}</h1><p className="dp-lead">{book.author}</p><a href="/library">Back to the bookshelf</a></div></div>
    {book.notes && <article className="dp-reading-sheet dp-prose"><h2>Reading notes</h2><p>{book.notes}</p></article>}
    <nav className="dp-book-pagination" aria-label="Other books"><a href={'/library/' + next.slug}>Next on the shelf · {next.title} ↗</a></nav></>;
}

export function Garden({topic}: {topic?: string}) {
  const shown = notes.filter(n => !topic || topic === n.topicSlug);
  return <><Hero title={topic ? topics.find(t=>t.slug===topic)?.title || 'Garden' : 'Garden'}>
    <p className="dp-lead">Notes on design and software.</p></Hero><PondScene/>
    <section className="dp-section garden-index"><nav className="house-filters" aria-label="Garden topics">
    <a href="/garden" aria-current={!topic ? 'page' : undefined}>All notes</a>{topics.map(t =>
      <a key={t.slug} aria-current={topic === t.slug ? 'page' : undefined} href={'/garden/topics/' + t.slug}>{t.title}</a>)}</nav>
    {!shown.length && <p>No posts in this category yet.</p>}<div className="dp-note-list">{shown.map(n => <article key={n.slug}><Eyebrow>{n.topic}</Eyebrow>
      <h2><a href={'/garden/' + n.slug}>{n.title}</a></h2><p>{n.summary}</p></article>)}</div></section></>;
}

function PostText({text}: {text:string}) {
  const links = /\[([^\]\n]+)\]\(((?:https?:\/\/|\/(?!\/))[^()\s\\]+)\)/g;
  const parts = [];
  let start = 0;
  for (const match of text.matchAll(links)) {
    parts.push(text.slice(start,match.index), <a key={match.index} href={match[2]}>{match[1]}</a>);
    start = match.index + match[0].length;
  }
  return <>{parts}{text.slice(start)}</>;
}

export function Note({note}: {note: typeof notes[number]}) {
  return <><Hero eyebrow={'Garden / ' + note.topic} title={note.title}><p className="dp-lead">{note.summary}</p></Hero>
    <article className="dp-garden-paper dp-prose">{note.sections.map(([title, body], index) =>
      <section key={index}>{title && <h2>{title}</h2>}{body.split(/\r?\n\s*\n/).map((paragraph,i)=><p key={i}><PostText text={paragraph}/></p>)}</section>)}
      <div className="dp-actions"><a href={'/garden/topics/' + note.topicSlug}>More in {note.topic}</a>

      <CopyButton text={() => new URL('/garden/' + note.slug, location.origin).href}/></div></article></>;
}
