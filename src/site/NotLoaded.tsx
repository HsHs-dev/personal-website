import { Component, type ReactNode } from 'react';

/**
 * Said when a page's code did not arrive (a dropped connection, a new version published meanwhile) or the
 * page broke. In place of the page it carries the heading; over a prerendered page it is only a notice.
 */
export function NotLoaded({ notice = false }: { notice?: boolean }) {
  return (
    <div className={notice ? 'not-loaded not-loaded--notice' : 'not-loaded'} role="alert">
      {notice ? <p>Part of this page didn’t load.</p> : <h1 tabIndex={-1}>This page didn’t load</h1>}
      <p>{notice ? 'The connection may have dropped for a moment.' : 'Reloading usually brings it back.'}</p>
      <button type="button" className="button-link" onClick={() => location.reload()}>Reload the page</button>
      {/* (Nothing to go to when the hall itself is what didn't load.) */}
      {!notice && location.pathname !== '/' && <p className="not-loaded-out"><a href="/">Go to the hall</a></p>}
    </div>
  );
}

/** Around each page: one that cannot be shown says so in its own place, and the rest of the house stays. */
export class PageBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <NotLoaded /> : this.props.children; }
}
