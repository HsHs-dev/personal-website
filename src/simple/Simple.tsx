import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import about from '../../content/about.md';
import { books, cvFile, garden, hallRoom, libraryRoom, projects, rooms, shelfLabel, workGroups, type Project as ProjectItem } from '../content/house';
import { lettersOf, longDate, type GardenNote } from '../content/gardenModel';
import { parseMarkdown } from '../content/markdown';
import { langOf, me } from '../content/me';
import { metadata } from '../content/metadata';
import { wayTo } from '../content/workModel';
import { countryName, getPage, listPages, longDay, thumbUrl, type PageSummary } from '../guestbook/api';
import { checkCard, MAX_EMAIL, MAX_MESSAGE, MAX_NAME, type Card } from '../site/contact/card';
import { Markdown, type Picture } from '../site/Markdown';
import { toggleTheme, useTheme } from '../site/theme';
import { personCheck } from '../site/turnstile';
import { useRoute } from '../site/useRoute';
import { pages, span } from '../site/work/pages';
import { setSimple } from './mode';

const rebuild = () => { setSimple(false); location.reload(); };
const Title = ({ children, of }: { children: ReactNode; of?: string }) => <h1 tabIndex={-1} dir="auto" lang={of && langOf(of)}>{children}</h1>;

function Home() {
  return (
    <>
      <Title>{me.name}</Title>
      <p>I’m a self-taught full-stack developer and medical student. This is where I keep the things I make, the books I read, and the ideas I’m still thinking through.</p>
      <ul className="rooms">
        {rooms.map((room) => <li key={room.id}><a href={'/' + room.id}>{room.name}</a><br />{room.caption}</li>)}
        <li><a href="/guestbook">Guest book</a><br />Read who came before you, and sign it.</li>
        <li><a href="/contact">Contact</a><br />A question, an idea, or just a hello.</li>
      </ul>
      <h2>Now</h2>
      <ul>{garden.room.now.items.map(({ label, text }) => <li key={label}>{label}: {text}</li>)}</ul>
    </>
  );
}

function About() {
  return (
    <>
      <Title>About</Title>
      <p>{rooms[0].caption}</p>
      {about.stops.map((stop, i) => <section key={i}><h2 dir="auto">{stop.year && stop.year + ', '}{stop.place}</h2><Markdown blocks={stop.story} links={{ resolve: garden.resolve }} /></section>)}
      <p><a href="/cv">My CV</a>, and <a href="/uses">what’s on my desk</a></p>
    </>
  );
}

const nameOf = (p: ProjectItem) => <a href={wayTo(p)}>{p.title}</a>;
function Work() {
  return (
    <>
      <Title>Work</Title>
      <p>{rooms[1].caption} <a href="/cv">My CV</a> has the short version.</p>
      {workGroups.map((group) => (
        <section key={group.id}>
          <h2>{group.name}</h2>
          <ul>{group.projects.map((p) => <li key={p.slug}>{nameOf(p)}: {p.description}</li>)}</ul>
        </section>
      ))}
    </>
  );
}
const still: Picture = ({ src, alt }) => (/^(figure|demo):/.test(src) ? <>{src.startsWith('demo:') && alt && <p className="quiet">{alt} (On the full site.)</p>}</> : undefined);
function Project({ project }: { project: ProjectItem }) {
  const { slug, title, description, tech, live, open, source, first, last } = project;
  return (
    <>
      <Title>{title}</Title>
      <p>{description}</p>
      <p>{live && <a href={live}>{open ?? 'Open it'}</a>}{live && source && ', '}{source && <a href={source}>{live ? 'source' : 'Source'}</a>}</p>
      <p className="quiet">{tech.join(', ')}{first && last && <>. {span(first, last)}</>}</p>
      {/* (The working drawings stay with the full site; pictures are still pictures.) */}
      {pages[slug] && <Markdown blocks={pages[slug]} links={{ resolve: garden.resolve }} picture={still} />}
      <p><a href="/work">All work</a></p>
    </>
  );
}

const BookLine = ({ book }: { book: typeof books[number] }) => <li dir="auto"><a href={'/library/' + book.slug} lang={langOf(book.title)}>{book.title}</a>, <bdi>{book.author}</bdi></li>;
function Library() {
  const [wanted, setWanted] = useState('');
  const [group, setGroup] = useState('');
  const words = wanted.trim().toLowerCase(), groups = [...new Set(books.map((book) => book.group))].sort((a, b) => a.localeCompare(b));
  const found = books.filter((book) => (!group || book.group === group) && (book.title + ' ' + book.author).toLowerCase().includes(words));
  return (
    <>
      <Title>Library</Title>
      <p>{rooms[2].caption}</p>
      {libraryRoom.shelves.map(({ id, label, about }) => about && <Fragment key={id}><h2>{label}</h2><Markdown blocks={parseMarkdown(about)} /></Fragment>)}
      <label htmlFor="find">Find a book</label>
      <input id="find" type="search" value={wanted} onChange={(e) => setWanted(e.target.value)} />
      <label htmlFor="category">Category</label>
      <select id="category" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Every category</option>{groups.map((name) => <option key={name}>{name}</option>)}</select>
      {libraryRoom.shelves.map(({ id, label }) => {
        const shelf = found.filter(({ status }) => status === id);
        return shelf.length > 0 && <section key={id}><h2>{label}</h2><ul>{shelf.map((book) => <BookLine key={book.slug} book={book} />)}</ul></section>;
      })}
      <p role="status">{!found.length && 'No book here by that name.'}</p>
    </>
  );
}
function Book({ book }: { book: typeof books[number] }) {
  const mentions = garden.bookMentions.get(book.slug) ?? [];
  return (
    <>
      <Title of={book.title}>{book.title}</Title>
      <p><bdi lang={langOf(book.author)}>{book.author}</bdi>. {shelfLabel(book.status)}.</p>
      {book.notes && <p dir="auto">{book.notes}</p>}
      {book.reflection?.split(/\n{2,}/).map((part, i) => <p key={i} dir="auto">{part}</p>)}
      {mentions.length > 0 && <><h2>In the garden</h2><ul>{mentions.map((note) => <li key={note.slug}><a href={'/garden/' + note.slug} dir="auto">{note.title}</a></li>)}</ul></>}
      <p><a href="/library">All books</a></p>
    </>
  );
}

function Garden({ topic }: { topic?: string }) {
  const about = garden.topics.find((t) => t.id === topic);
  const notes = about ? garden.notes.filter((note) => note.topics.some((t) => t.id === topic)) : garden.notes;
  return (
    <>
      <Title>{about ? about.name : 'Garden'}</Title>
      <p>{about ? <a href="/garden">All notes</a> : rooms[3].caption}</p>
      <ul className="rooms">{notes.map((note) => <li key={note.slug} dir="auto"><a href={'/garden/' + note.slug}>{note.title}</a><br />{note.summary}</li>)}</ul>
      {!about && <>
        <h2>Topics</h2>
        <ul>{garden.topics.map((t) => <li key={t.id}><a href={'/garden/topics/' + t.id}>{t.name}</a></li>)}</ul>
        {!!garden.room.now.letters?.length && <p><a href="/now">What I’m doing now</a></p>}
        <p><a href="/garden/feed.xml">Follow it in a feed reader</a></p>
      </>}
    </>
  );
}
function Uses() {
  const { title, things, inside } = hallRoom.desk!, list = (rows: { label: string; text: string }[]) => <dl>{rows.map(({ label, text }) => <Fragment key={label}><dt>{label}</dt><dd>{text}</dd></Fragment>)}</dl>;
  return <><Title>{title}</Title>{list(things.map(({ name, text }) => ({ label: name, text })))}<h2>{inside.title}</h2>{list(inside.rows)}</>;
}
function Apart() {
  const { title, layers } = hallRoom.apart!;
  return <><Title>{title}</Title><p>The hall of the full site is a pile of layers. From the front to the back:</p>{layers.map(({ id, name, text, fact }) => <section key={id}><h2 dir="auto">{name}</h2><p dir="auto">{text}</p>{fact && <p className="quiet" dir="auto">{fact}</p>}</section>)}</>;
}
function Now() {
  const [letter] = lettersOf(garden.room.now);
  return letter ? <><Title>Now</Title><p className="quiet">Written {longDate(letter.date)}.</p><Markdown blocks={parseMarkdown(letter.text)} links={{ resolve: garden.resolve }} /><p><a href="/garden">The Garden</a></p></> : <Lost />;
}
function Note({ note }: { note: GardenNote }) {
  return (
    <>
      <Title of={note.title}>{note.title}</Title>
      <p className="quiet">{note.kind.name}, {note.stage.name.toLowerCase()}. Planted {longDate(note.planted)}{note.tended !== note.planted && <>, tended {longDate(note.tended)}</>}.</p>
      <Markdown blocks={note.blocks} links={{ resolve: garden.resolve }} picture={still} />
      {note.topics.length > 0 && <p>About {note.topics.map((t, i) => <Fragment key={t.id}>{i > 0 && ', '}<a href={'/garden/topics/' + t.id}>{t.name}</a></Fragment>)}</p>}
      {note.backlinks.length > 0 && <><h2>Linked from</h2><ul>{note.backlinks.map((from) => <li key={from.slug}><a href={'/garden/' + from.slug}>{from.title}</a></li>)}</ul></>}
      <p><a href="/garden">All notes</a></p>
    </>
  );
}

const Guest = ({ page }: { page: PageSummary }) => (
  <>
    <b dir="auto">{page.name}</b> <span className="quiet">{page.country && countryName(page.country) + ', '}{longDay(page.created)}</span>
    <img src={thumbUrl(page.id)} alt={`${page.name}’s page`} loading="lazy" />
    {page.reply && <p dir="auto">Hassan: {page.reply}</p>}
  </>
);
const SignIt = () => <p><a href="/guestbook/sign" target="_self">Sign it</a> <span className="quiet">(this opens the drawing desk)</span></p>;
function GuestBook() {
  const [list, setList] = useState<PageSummary[]>([]);
  const [state, setState] = useState<'reading' | 'more' | 'done' | string>('reading');
  const read = (before?: number) => listPages(before).then(
    ({ pages: next }) => { setList((had) => [...had, ...next.filter((p) => !had.some((h) => h.id === p.id))]); setState(next.length < 12 ? 'done' : 'more'); },
    (error: Error) => setState(error.message + '.'),
  );
  useEffect(() => { void read(); }, []);
  return (
    <>
      <Title>Guest book</Title>
      <SignIt />
      <ul className="guests">{list.map((page) => <li key={page.id}><Guest page={page} /></li>)}</ul>
      <p role="status">{state === 'reading' ? 'Reading…' : state === 'done' ? !list.length && 'Nobody has signed it yet.' : state !== 'more' && state}</p>
      {state !== 'reading' && state !== 'done' && <button type="button" onClick={() => { setState('reading'); void read(list.at(-1)?.number); }}>{state === 'more' ? 'Older pages' : 'Try again'}</button>}
    </>
  );
}
function GuestPage({ id }: { id: string }) {
  const [page, setPage] = useState<PageSummary | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { getPage(id).then(setPage, (e: Error & { status?: number }) => setError(e.status === 404 ? 'That page is not in the book any more.' : e.message + '.')); }, [id]);
  return <><Title>Guest book</Title>{page && <Guest page={page} />}<p role="status">{error || (!page && 'Reading…')}</p><p><a href="/guestbook">All pages</a></p></>;
}

function Contact() {
  const [card, setCard] = useState<Card>({ message: '', name: '', email: '', stamp: '' });
  const [problems, setProblems] = useState<Partial<Record<keyof Card, string>>>({});
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing');
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null), form = useRef<HTMLFormElement>(null);
  const check = useRef<ReturnType<typeof personCheck> | null>(null);
  const person = () => (check.current ??= personCheck(() => box.current, {
    shut: 'The form is closed for now. Email me instead.',
    failed: 'The person check didn’t work. Try again in a moment.',
    silent: 'The form isn’t answering right now. Try again in a minute, or email me.',
  }));
  useEffect(() => () => { check.current?.remove(); check.current = null; }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state === 'sending') return;
    const checked = checkCard(card);
    setProblems(checked.problems); setError('');
    const wrong = (['name', 'email', 'message'] as const).find((key) => checked.problems[key]);
    if (wrong) { form.current?.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus(); return; }
    setState('sending');
    try {
      const turnstile = await person().token();
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...checked.card, turnstile }) });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Your message couldn’t be sent just now. Try again in a minute, or email me.');
      setState('sent');
    } catch (e) {
      setError(e instanceof TypeError ? 'You seem to be offline. Your message is still here.' : (e as Error).message);
      setState('writing');
      check.current?.again();
    }
  }
  const field = (key: 'name' | 'email' | 'message') => ({ id: key, name: key, value: card[key], onChange: (e: { target: { value: string } }) => setCard({ ...card, [key]: e.target.value }), ...(problems[key] && { 'aria-invalid': true, 'aria-describedby': key + '-wrong' }) });
  const wrong = (key: keyof Card) => problems[key] && <span className="wrong" id={key + '-wrong'}>{problems[key]}</span>;
  return (
    <>
      <Title>Contact</Title>
      <p>A question, an idea, or just a hello. Or write to <a href={'mailto:' + me.email}>{me.email}</a>.</p>
      {state === 'sent' ? <p role="status">Sent. I read every message{card.email && ', and I’ll write back'}.</p> : (
        <form ref={form} noValidate onSubmit={(event) => void submit(event)} onFocus={() => person().start()}>
          <label htmlFor="name">Your name</label><input {...field('name')} dir="auto" autoComplete="name" maxLength={MAX_NAME} />{wrong('name')}
          <label htmlFor="email">Your email, if you’d like a reply</label><input {...field('email')} type="email" autoComplete="email" maxLength={MAX_EMAIL} />{wrong('email')}
          <label htmlFor="message">Your message</label><textarea {...field('message')} dir="auto" maxLength={MAX_MESSAGE} />{wrong('message')}
          <button type="submit" aria-disabled={state === 'sending' || undefined}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
          <div ref={box} />
          <p className="wrong" role="alert">{error}</p>
        </form>
      )}
      <h2>Elsewhere</h2>
      <ul><li><a href={me.links.github}>GitHub</a></li><li><a href={me.links.linkedin}>LinkedIn</a></li><li><a href={me.links.x}>X</a></li><li><a href={me.links.instagram}>Instagram</a></li></ul>
    </>
  );
}

const Cv = () => <><Title>CV</Title><p><a href="/cv.pdf">Read it (PDF)</a> or <a href="/cv.pdf" download={cvFile}>download it</a>.</p></>;
const Gone = ({ name }: { name: string }) => <><Title>{name}</Title><p>This page is about the full website, and there isn’t one right now. <button type="button" onClick={rebuild}>Rebuild it</button></p></>;
const Lost = () => <><Title>Nothing here</Title><p>There is no page at this address. <a href="/">Start from the beginning</a>.</p></>;

function page(path: string) {
  switch (path) {
    case '': return <Home />;
    case '/about': return <About />;
    case '/work': return <Work />;
    case '/library': return <Library />;
    case '/garden': case '/garden/follow': case '/garden/paintbox': return <Garden />;
    case '/now': return <Now />;
    case '/uses': return <Uses />;
    case '/apart': return <Apart />;
    case '/guestbook': return <GuestBook />;
    case '/contact': return <Contact />;
    case '/cv': return <Cv />;
    case '/colophon': return <Gone name="Colophon" />;
    case '/accessibility': return <Gone name="Accessibility" />;
  }
  const [, room, name = '', deeper] = path.split('/');
  if (room === 'work') { const project = projects.find((p) => p.slug === name); if (project) return <Project project={project} />; }
  if (room === 'library') { const book = books.find((b) => b.slug === name); if (book) return <Book book={book} />; }
  if (room === 'garden' && name === 'topics' && garden.topics.some((t) => t.id === deeper)) return <Garden topic={deeper} />;
  if (room === 'garden') { const note = garden.notes.find((n) => n.slug === name); if (note) return <Note note={note} />; }
  if (room === 'guestbook' && /^[a-z0-9]{6,24}$/.test(name) && !deeper) return <GuestPage key={name} id={name} />;
  return <Lost />;
}

const menu = [['', 'Home'], ['/about', 'About'], ['/work', 'Work'], ['/library', 'Library'], ['/garden', 'Garden'], ['/guestbook', 'Guest book'], ['/contact', 'Contact']];
export function Simple() {
  const place = useRoute(), [path] = place.url.split('?'), theme = useTheme();
  const main = useRef<HTMLElement>(null), last = useRef(place);
  useEffect(() => {
    document.title = metadata(path).title;
    if (last.current === place) return;
    last.current = place;
    window.scrollTo(0, place.scroll ?? 0);
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [place, path]);
  return (
    <>
      <nav className="top" aria-label="Main">{menu.map(([href, name]) => <a key={name} href={href || '/'} aria-current={path === href ? 'page' : undefined}>{name}</a>)}</nav>
      <main ref={main} key={path}>{page(path)}</main>
      <footer className="foot">
        <p className="quiet">This website was nuked. This is all of it, minus the fuss.</p>
        <button type="button" onClick={rebuild}>Rebuild it</button>
        <button type="button" onClick={toggleTheme}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
      </footer>
    </>
  );
}
