import { useEffect, useRef, useState } from 'react';
import { Painting } from '../../site/garden/Painting';
import { journey } from './journey';
import './latency.css';

const PAGES = [{ name: 'A page of words', kb: 60 }, { name: 'A page of photos', kb: 3000 }];
const PIPES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]; // Mbps
const far = (km: number) => km < 300 ? 'the next town' : km < 2000 ? 'another city' : km < 6000 ? 'another country' : km < 12000 ? 'another continent' : 'the other side of the world';
const wide = (mbps: number) => mbps < 5 ? 'a slow phone' : mbps < 50 ? 'a good phone' : mbps < 300 ? 'a home' : 'a very lucky home';
const ms = (time: number) => time < 1000 ? Math.round(time) + ' ms' : (time / 1000).toFixed(1) + ' s';

/** Is it the distance or the pipe that you wait for? */
export default function Latency() {
  const [km, setKm] = useState(9000), [pipe, setPipe] = useState(4), [page, setPage] = useState(0), [sent, setSent] = useState(0);
  const mbps = PIPES[pipe], { kb } = PAGES[page], trip = journey(km, mbps, kb);
  const post = useRef<HTMLSpanElement>(null), says = useRef<HTMLParagraphElement>(null), clock = useRef<HTMLOutputElement>(null);
  const change = (set: (value: number) => void) => (value: number) => { set(value); setSent(0); };

  // While it is on its way, the letter is moved by hand, many times a second: React has nothing to do with it.
  useEffect(() => {
    if (!sent) return;
    const { legs, total } = journey(km, mbps, kb), began = performance.now();
    const slower = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(12, 9000 / total);
    let frame = 0;
    const draw = (now: number) => {
      const time = slower ? Math.min(total, Math.max(0, now - began) / slower) : total;
      // (Where what is sent next leaves before the last of it has arrived, the newest leg is the one to look at.)
      const leg = legs.findLast(({ from }) => from <= time)!, gone = Math.min(1, (time - leg.from) / (leg.till - leg.from)), done = time >= total;
      post.current!.style.left = (leg.to === 'you' ? 1 - gone : gone) * 100 + '%';
      post.current!.dataset.page = String(!!leg.page); post.current!.dataset.to = leg.to;
      says.current!.textContent = done ? 'It’s here.' : leg.says;
      clock.current!.textContent = ms(time);
      if (!done) frame = requestAnimationFrame(draw); else post.current!.style.opacity = '0';
    };
    post.current!.style.opacity = '1';
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [sent, km, mbps, kb]);

  const rows = [{ name: 'As it is', ...trip }, { name: 'A pipe ten times as wide', ...journey(km, mbps * 10, kb) }, { name: 'Half as far', ...journey(km / 2, mbps, kb) }];
  const longest = Math.max(...rows.map(({ total }) => total));
  return (
    <div className="latency">
      <div className="latency-world">
        <div className="latency-between" style={{ width: 24 + 76 * Math.sqrt(km / 18000) + '%', height: 8 + pipe * 4 }}>
          <span ref={post} className="latency-post"><Painting of="paper-plane" /><Painting of="letter" /></span>
          <Painting of="computer" className="latency-server" />
        </div>
        <Painting of="laptop" className="latency-you" />
      </div>
      <p ref={says} className="latency-says" aria-hidden="true">{sent ? '' : 'You, and the server with the page.'}</p>
      <div className="latency-sliders">
        <label>Distance: {km.toLocaleString('en')} km<input type="range" min={100} max={18000} step={100} value={km} onChange={(event) => change(setKm)(+event.target.value)} /><small>{far(km)}</small></label>
        <label>Width of the pipe: {mbps} Mbps<input type="range" min={0} max={PIPES.length - 1} value={pipe} aria-valuetext={mbps + ' Mbps'} onChange={(event) => change(setPipe)(+event.target.value)} /><small>{wide(mbps)}</small></label>
      </div>
      <div className="latency-buttons">
        <span role="group" aria-label="What is sent">{PAGES.map(({ name }, i) => <button key={name} type="button" aria-pressed={page === i} onClick={() => change(setPage)(i)}>{name}</button>)}</span>
        <button type="button" className="is-main" onClick={() => setSent(sent + 1)}>Ask for it</button>
        <output ref={clock} aria-hidden="true">{ms(trip.total)}</output>
      </div>
      <ul className="latency-rows" aria-label="How long it takes">
        {rows.map(({ name, waiting, pouring, total }) => (
          <li key={name}>
            <span>{name}</span><strong>{ms(total)}</strong>
            <i aria-hidden="true" style={{ width: (total / longest) * 100 + '%' }}><b style={{ flexGrow: waiting }} /><b style={{ flexGrow: pouring }} /></i>
          </li>
        ))}
      </ul>
      <p className="latency-key"><span>waiting for the distance</span> <span>waiting for the pipe</span></p>
    </div>
  );
}
