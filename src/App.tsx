import { metadata } from './content/metadata';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DoorGallery, DOOR_IDS } from './components/doors';
import { useSystemReducedMotion } from './components/doors/useSystemReducedMotion';
import { books, notes, projects, rooms, topics } from './content/house';
import {HouseHeader} from './site/HouseHeader';
import {Konami} from './site/Konami';
import {Notebook} from './site/Notebook';
import {Materials} from './site/Materials';
import {Postcard} from './site/Postcard';
import {useLatch} from './site/useLatch';
import fire from './design-preview/assets/fireplace.mp3';
import { Book, Garden, Library, Note, Project, Work } from './site/Rooms';
import { Accessibility, Missing } from './site/Utilities';
import { HomeDesk } from './site/HomeDesk';
import { loadPreferences, savePreferences } from './site/preferences';
import { navigate, useRoute } from './site/useRoute';

export default function App({initialPath}: {initialPath?: string} = {}) {
  const place = useRoute(initialPath);
  const [path, query] = place.url.split('?');
  const params = new URLSearchParams(query);
  const room = path.split('/')[1] || '';
  const [prefs, setPrefs] = useState(loadPreferences);
  const [sound, setSound] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const systemReduced = useSystemReducedMotion();
  const reduced = prefs.reduced || systemReduced;
  const mood = prefs.night ? 'night' : 'day';
  const theme = rooms.some(r => r.id === room) ? room : room ? 'utility' : mood;
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const last = useRef(place.url);
  const audio = useRef<HTMLAudioElement | null>(null);
  const play = useLatch(sound, prefs.volume);
  const source = room === 'garden' ? '/brand/garden.mp3' : room === 'library' ? fire : undefined;
  useEffect(() => savePreferences(prefs), [prefs]);
  useEffect(() => {
    if (!sound || !source) return;
    const player = new Audio(source);
    let active = true;
    audio.current = player;
    player.loop = true;
    player.volume = 0;
    function sync() {
      if (document.hidden) player.pause();
      else void player.play().catch(() => { if (active && !document.hidden) setAudioError(true); });
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      active = false;
      player.pause();
      player.removeAttribute('src');
      player.load();
      audio.current = null;
      document.removeEventListener('visibilitychange', sync);
    };
  }, [source, sound]);
  useEffect(() => {
    if (audio.current) audio.current.volume = prefs.volume * (room === 'garden' ? 0.6 : 0.14);
  }, [prefs.volume, source, sound, room]);
  useLayoutEffect(() => {
    const heading = main.current?.querySelector('h1');
    const meta = metadata(path, document.documentElement.dataset.imageOrigin);
    document.title = meta.title;
    document.head.querySelectorAll('[data-page-meta]').forEach(el => el.remove());
    for (const attributes of meta.tags) {
      const tag = document.createElement('meta');
      tag.dataset.pageMeta = '';
      for (const [key,value] of Object.entries(attributes)) tag.setAttribute(key,value);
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
    heading?.focus({preventScroll: true});
    if (!path && place.door) {
      const gallery = main.current?.querySelector<HTMLElement>('.hds-gallery');
      if (!gallery) return;
      const restore = () => {
        if (gallery.dataset.status !== 'ready') return;
        observer.disconnect();
        if (document.activeElement === heading || document.activeElement === document.body) {
          gallery.querySelector<HTMLElement>('[data-door="' + place.door + '"]')?.focus({preventScroll: true});
        }
      };
      const observer = new MutationObserver(restore);
      observer.observe(gallery, {attributes: true, attributeFilter: ['data-status']});
      restore();
      return () => observer.disconnect();
    }
  }, [place, path]);

  function toggleSound() {
    setAudioError(false);
    setSound(!sound);
  }
  function page() {
    if (!path) return <>
      <section className="home-intro" aria-labelledby="home-title">
        <div className="home-copy">
          <p className="home-kicker">A view from my desk</p>
          <h1 id="home-title" tabIndex={-1}>Most days start at this desk.</h1>
          <p>I keep the work I make, books I read, and ideas I’m still following here.</p>
          <a className="home-action" href="#rooms">Explore the rooms <span aria-hidden="true">↓</span></a>
        </div>
        <HomeDesk />
      </section>
      <section className="home-rooms" id="rooms" aria-labelledby="rooms-title">
        <div className="home-rooms-heading">
          <p className="home-kicker">Four ways in</p>
          <h2 id="rooms-title">Choose a room</h2>
        </div>
        <DoorGallery className="home-gallery" hrefForDoor={id => "/" + id} mood={mood} sound={sound} reducedMotion={reduced || prefs.paused} onDoorSound={id => play(250 + DOOR_IDS.indexOf(id)*30)}
          onEnter={id => { history.replaceState({...history.state, door: id}, ''); navigate('/' + id); }}/>
      </section>
      <Konami/>
    </>;
    switch (path) {
      case '/about': return <Notebook turn={()=>play(410)}/>;
      case '/work': return <Work/>;
      case '/library': return <Library params={params}/>;
      case '/garden': return <Garden/>;
      case '/contact': return <Postcard/>;
      case '/accessibility': return <Accessibility preferences={() => dialog.current?.showModal()}/>;
      case '/colophon': return <Materials/>;
    }
    const project = projects.find(p => path === '/work/' + p.slug);
    if (project) return <Project project={project}/>;
    const book = books.find(b => path === '/library/' + b.slug);
    if (book) return <Book book={book}/>;
    const note = notes.find(n => path === '/garden/' + n.slug);
    if (note) return <Note note={note}/>;
    const topic = topics.find(t => path === '/garden/topics/' + t.slug);
    return topic ? <Garden topic={topic.slug}/> : <Missing/>;
  }

  return <div className={'dp-app house theme-' + theme} data-room={theme} data-reduced={reduced} data-paused={prefs.paused} data-paper={prefs.paper}
    data-night={prefs.night}>
    <a className="dp-skip" href="#content">Skip to content</a>
    <HouseHeader path={path} night={prefs.night} sound={sound} changeMood={()=>setPrefs({...prefs,night:!prefs.night})} toggleSound={toggleSound} preferences={()=>dialog.current?.showModal()}/>
    <main ref={main} key={place.url} tabIndex={-1} id="content" className={'dp-main ' + (path ? 'door-demo-room' : 'dp-home')}>
      {page()}</main>
    <dialog ref={dialog} className="dp-dialog" aria-labelledby="preferences-title"><form method="dialog" className="dp-dialog-top">
      <h2 id="preferences-title">Preferences</h2><button aria-label="Close preferences">×</button></form>
      <label className="dp-setting">Environmental sound<input type="checkbox" checked={sound} onChange={toggleSound}/></label>
      {audioError && <p role="status">Ambience could not play. Toggle sound to try again.</p>}
      <label className="dp-setting">Volume<input type="range" min="0" max="1" step=".05" value={prefs.volume} onChange={e => setPrefs({...prefs, volume: Number(e.target.value)})}/></label>
      <label className="dp-setting">Reduce motion<input type="checkbox" disabled={systemReduced} checked={reduced} onChange={e => setPrefs({...prefs, reduced: e.target.checked})}/></label>
      <label className="dp-setting">Pause animated scenery<input type="checkbox" checked={prefs.paused} onChange={e => setPrefs({...prefs, paused: e.target.checked})}/></label>
      <label className="dp-setting">Paper reading in Garden<input type="checkbox" checked={prefs.paper} onChange={e => setPrefs({...prefs, paper: e.target.checked})}/></label>
    </dialog></div>;
}
