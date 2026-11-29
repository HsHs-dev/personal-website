import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DoorGallery, DOOR_IDS } from './components/doors';
import { useSystemReducedMotion } from './components/doors/useSystemReducedMotion';
import { books, entries, notes, projects, rooms } from './content/house';
import { Icon } from './design-preview/Scenes';
import { useInteractionAudio } from './design-preview/useInteractionAudio';
import wind from './design-preview/assets/trees.mp3';
import stream from './design-preview/assets/stream.mp3';
import fire from './design-preview/assets/fireplace.mp3';
import { About, Book, Garden, Library, Note, Project, Work } from './site/Rooms';
import { Accessibility, Colophon, Missing, Search } from './site/Utilities';
import { ContactPage } from './site/shared';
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
  const menu = useRef<HTMLDetailsElement>(null);
  const main = useRef<HTMLElement>(null);
  const last = useRef(place.url);
  const audio = useRef<HTMLAudioElement | null>(null);
  const play = useInteractionAudio(sound, prefs.volume);
  const source = !room || room === 'about' ? wind : room === 'garden' ? stream : room === 'library' ? fire : undefined;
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
  useEffect(() => { if (audio.current) audio.current.volume = prefs.volume * 0.14; }, [prefs.volume, source, sound]);
  useLayoutEffect(() => {
    const heading = main.current?.querySelector('h1');
    document.title = path ? (heading?.textContent || 'Page') + ' · Hassan’s Digital Space' : 'Hassan’s Digital Space';
    const description = main.current?.querySelector('.dp-lead')?.textContent || entries.find(e => e.path === path)?.description || 'Explore Hassan’s projects, books, and field notes.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    if (last.current === place.url) return;
    last.current = place.url;
    if (menu.current) menu.current.open = false;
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
    if (!sound) play('release', 0, true);
    setSound(!sound);
  }
  function page() {
    if (!path) return <><div className="hds-heading"><h1 tabIndex={-1}>Hassan’s digital space</h1><p>Choose a door to enter.</p></div>
      <DoorGallery hrefForDoor={id => "/" + id} mood={mood} sound={sound} reducedMotion={reduced || prefs.paused} onDoorSound={id => play('door', DOOR_IDS.indexOf(id))}
        onEnter={id => { history.replaceState({...history.state, door: id}, ''); navigate('/' + id); }}/>
      <div className="dp-home-shortcut"><a className="dp-text-link" href="/work">Go straight to selected projects ↗</a></div></>;
    switch (path) {
      case '/about': return <About/>;
      case '/work': return <Work/>;
      case '/library': return <Library params={params}/>;
      case '/garden': return <Garden/>;
      case '/contact': return <ContactPage/>;
      case '/search': return <Search params={params}/>;
      case '/accessibility': return <Accessibility preferences={() => dialog.current?.showModal()}/>;
      case '/colophon': return <Colophon/>;
    }
    const project = projects.find(p => path === '/work/' + p.slug);
    if (project) return <Project project={project}/>;
    const book = books.find(b => path === '/library/' + b.slug);
    if (book) return <Book book={book}/>;
    const note = notes.find(n => path === '/garden/' + n.slug);
    if (note) return <Note note={note}/>;
    const topic = notes.find(n => path === '/garden/topics/' + n.topicSlug);
    return topic ? <Garden topic={topic.topicSlug}/> : <Missing/>;
  }

  return <div className={'dp-app house theme-' + theme} data-room={theme} data-reduced={reduced} data-paused={prefs.paused} data-paper={prefs.paper}
    onPointerDown={e => { if ((e.target as Element).closest('a,button,summary')) play('press'); }}>
    <a className="dp-skip" href="#content">Skip to content</a>
    <header className="dp-header"><a className="dp-wordmark" href="/" aria-label="Home"><Icon name="home"/><span>Hassan’s<span className="wordmark-second"> digital space</span></span></a>
      <nav aria-label="Main navigation"><details ref={menu} className="dp-room-menu" onKeyDown={e => {
        if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); }
      }}><summary>Rooms ⌄</summary><div onClick={() => { if (menu.current) menu.current.open = false; }}>
        {rooms.map(r => <a key={r.id} href={'/' + r.id} aria-current={path === '/' + r.id ? 'page' : undefined}>
          <Icon name={r.id}/><span>{r.name}<small>{r.caption}</small></span></a>)}
        <a href="/contact"><Icon name="contact"/>Contact</a></div></details>
        <a className="dp-header-direct" href="/work">Work</a><a className="dp-header-direct" href="/contact">Contact</a>
        <a href="/search" aria-label="Search the house"><Icon name="search"/></a>
        {!path && <button aria-label="Night mood" aria-pressed={prefs.night} onClick={() => setPrefs({...prefs, night: !prefs.night})}>
          <Icon name={prefs.night ? 'moon' : 'sun'}/></button>}
        <button aria-label="Environmental sound" aria-pressed={sound} onClick={toggleSound}><Icon name="sound"/></button>
        <button aria-label="Preferences" onClick={() => dialog.current?.showModal()}><Icon name="settings"/></button></nav></header>
    <main ref={main} key={place.url} tabIndex={-1} id="content" className={'dp-main ' + (path ? 'door-demo-room' : 'dp-home')}>
      {path && <nav className="dp-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span>
        {rooms.some(r => r.id === room) && path !== '/' + room ? <a href={'/' + room}>{room}</a> : <span>{room}</span>}</nav>}{page()}</main>
    <footer className="dp-footer"><a className="dp-wordmark" href="/"><Icon name="home"/>Back to the doors</a>
      <nav aria-label="Footer"><a href="/colophon">Colophon</a><a href="/accessibility">Accessibility</a><a href="/contact">Contact</a></nav></footer>
    <dialog ref={dialog} className="dp-dialog" aria-labelledby="preferences-title"><form method="dialog" className="dp-dialog-top">
      <h2 id="preferences-title">Preferences</h2><button aria-label="Close preferences"><Icon name="close"/></button></form>
      <label className="dp-setting">Environmental sound<input type="checkbox" checked={sound} onChange={toggleSound}/></label>
      {audioError && <p role="status">Ambience could not play. Toggle sound to try again.</p>}
      <label className="dp-setting">Volume<input type="range" min="0" max="1" step=".05" value={prefs.volume} onChange={e => setPrefs({...prefs, volume: Number(e.target.value)})}/></label>
      <label className="dp-setting">Reduce motion<input type="checkbox" disabled={systemReduced} checked={reduced} onChange={e => setPrefs({...prefs, reduced: e.target.checked})}/></label>
      <label className="dp-setting">Pause animated scenery<input type="checkbox" checked={prefs.paused} onChange={e => setPrefs({...prefs, paused: e.target.checked})}/></label>
      <label className="dp-setting">Paper reading in Garden<input type="checkbox" checked={prefs.paper} onChange={e => setPrefs({...prefs, paper: e.target.checked})}/></label>
    </dialog></div>;
}
