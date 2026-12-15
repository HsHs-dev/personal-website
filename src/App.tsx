import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { books, notes, projects, topics } from './content/house';
import { metadata } from './content/metadata';
import { HouseHeader } from './site/HouseHeader';
import { DoorGallery } from './components/doors';
import { About } from './site/Notebook';
import { Contact } from './site/Postcard';
import { Book, Garden, Library, Note, Project, Work } from './site/Rooms';
import { Accessibility, Colophon, Missing } from './site/Utilities';
import { navigate, useRoute } from './site/useRoute';

const themeKey = 'hds-theme';

function initialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  // index.html already chose the theme before first paint; reuse its decision.
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Theme preference is optional. */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App({ initialPath }: { initialPath?: string } = {}) {
  const place = useRoute(initialPath);
  const [path] = place.url.split('?');
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const main = useRef<HTMLElement>(null);
  const last = useRef(place.url);

  useEffect(() => {
    // The theme lives on <html> so the page edges, scrollbars and browser chrome match it too.
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#122b34' : '#f5f0e2');
    try { localStorage.setItem(themeKey, theme); } catch { /* Theme still applies for this visit. */ }
  }, [theme]);

  useLayoutEffect(() => {
    const meta = metadata(path, document.documentElement.dataset.imageOrigin);
    document.title = meta.title;
    document.head.querySelectorAll('[data-page-meta]').forEach((element) => element.remove());
    for (const attributes of meta.tags) {
      const tag = document.createElement('meta');
      tag.dataset.pageMeta = '';
      for (const [key, value] of Object.entries(attributes)) tag.setAttribute(key, value);
      document.head.append(tag);
    }
    if (meta.canonical) {
      const link = document.createElement('link');
      link.dataset.pageMeta = '';
      link.rel = 'canonical';
      link.href = meta.canonical;
      document.head.append(link);
    }

    if (last.current === place.url) return;
    last.current = place.url;
    window.scrollTo(0, place.scroll);
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [place, path]);

  function page() {
    if (!path) return <Home theme={theme} />;
    switch (path) {
      case '/about': return <About />;
      case '/work': return <Work />;
      case '/library': return <Library />;
      case '/garden': return <Garden />;
      case '/contact': return <Contact />;
      case '/accessibility': return <Accessibility />;
      case '/colophon': return <Colophon />;
    }
    const project = projects.find((item) => path === '/work/' + item.slug);
    if (project) return <Project project={project} />;
    const book = books.find((item) => path === '/library/' + item.slug);
    if (book) return <Book book={book} />;
    const note = notes.find((item) => path === '/garden/' + item.slug);
    if (note) return <Note note={note} />;
    const topic = topics.find((item) => path === '/garden/topics/' + item.slug);
    return topic ? <Garden topic={topic.slug} /> : <Missing />;
  }

  return (
    <div className="site">
      <a className="skip-link" href="#content">Skip to content</a>
      <HouseHeader path={path} theme={theme} toggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')} />
      <main ref={main} key={place.url} id="content" className="page-shell" tabIndex={-1}>
        {page()}
      </main>
    </div>
  );
}

function Home({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <div className="home-page">
      <section className="home-intro" aria-labelledby="home-title">
        <h1 id="home-title" tabIndex={-1}>Hassan’s Digital Space</h1>
        <p className="intro-copy">A little about me, the things I make, the things I read, and the ideas I’m still thinking through.</p>
      </section>
      <DoorGallery
        className="home-doors"
        mood={theme === 'dark' ? 'night' : 'day'}
        hrefForDoor={(door) => '/' + door}
        onEnter={(door) => navigate('/' + door)}
        style={{ background: 'transparent' }}
      />
      <p className="home-contact">Have a question or an idea? <a href="/contact">Get in touch</a>. <a href="/colophon">About this site</a>.</p>
    </div>
  );
}
