import { rooms } from '../content/house';

type Props = { path: string; theme: 'light' | 'dark'; toggleTheme: () => void };

export function HouseHeader({ path, theme, toggleTheme }: Props) {
  return (
    <header className="site-header">
      <a className="wordmark" href="/" aria-label="Hassan’s Digital Space, home">
        <img src="/brand/threshold.svg" width="34" height="34" alt="" />
        <span translate="no">Hassan’s Digital Space</span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        {rooms.map((room) => (
          <a href={'/' + room.id} key={room.id} aria-current={path === '/' + room.id || path.startsWith('/' + room.id + '/') ? 'page' : undefined}>
            {room.name}
          </a>
        ))}
        <a href="/contact" aria-current={path === '/contact' ? 'page' : undefined}>Contact</a>
      </nav>
      <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
        {theme === 'light' ? 'Dark' : 'Light'}
      </button>
    </header>
  );
}
