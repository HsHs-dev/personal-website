import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { DEMOS, demos } from './demos';
import './demo.css';

/** A demo that breaks takes nothing else of the page with it. */
class Safe extends Component<{ children: ReactNode; again: () => void }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError = () => ({ broke: true });
  render() {
    if (!this.state.broke) return this.props.children;
    return <p className="demo-wait">This demo stopped working. <button type="button" onClick={() => { this.setState({ broke: false }); this.props.again(); }}>Start it again</button></p>;
  }
}

/**
 * A demo in the middle of a text: a card with the demo on it, and under it what to do with it. It is fetched when the
 * reading comes near it, so a page opens as quickly with one as without.
 */
export function Demo({ name, says }: { name: string; says: string }) {
  const [near, setNear] = useState(false), [turn, setTurn] = useState(0), box = useRef<HTMLElement>(null);
  const It = Object.hasOwn(demos, name) ? demos[name] : undefined;
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: '700px' });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <figure ref={box} className="demo" data-demo={name}>
      <div className="demo-card">
        {!It ? <p className="demo-wait">There is no demo called “{name}”. There {DEMOS.length === 1 ? 'is' : 'are'}: {DEMOS.join(', ')}.</p>
          : near ? <Safe again={() => setTurn(turn + 1)}><Suspense fallback={<p className="demo-wait">Setting it up…</p>}><It key={turn} /></Suspense></Safe>
            : <p className="demo-wait"><noscript>Something to play with is here. It needs JavaScript.</noscript></p>}
      </div>
      {says && <figcaption dir="auto">{says}</figcaption>}
    </figure>
  );
}
