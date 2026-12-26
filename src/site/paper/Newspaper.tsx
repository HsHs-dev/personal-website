import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import '../../fonts/unifrakturmaguntia-400.css';
import '../../fonts/newsreader.css';
import { fill, type Paper, type Printed } from '../../content/hallModel';
import { rooms } from '../../content/catalog';
import { usePicture } from '../pictures';
import { play, preload } from '../sound';
import { always, storiesOf, type Guests } from './facts';
import './paper.css';

/** A photograph as a press prints it: grey, in dots. Under the fold, where nobody sees it, only its place is kept. */
function Photo({ src, caption, folded = false }: { src: string; caption: string; folded?: boolean }) {
  const find = usePicture(), picture = find(src);
  return (
    <figure className="paper-photo">
      <span data-cut={/hall-face/.test(src) || undefined}>{!folded && <img src={picture.src} width={picture.width} height={picture.height} alt="" decoding="async" />}</span>
      {caption && <figcaption dir="auto">{caption}</figcaption>}
    </figure>
  );
}
/** A story leads somewhere, where the paper is in the hand; on the floor it is only to be seen. */
const Way = ({ to, held, children }: { to: string; held: boolean; children: ReactNode }) => (held && to ? <a href={to}>{children}</a> : <>{children}</>);

/**
 * The front page, printed. It is the same page on the floor, folded and small, and in the hand: everything on it is
 * measured in parts of its own width (--u), so it only grows. In a narrow hand it is set again, in one column.
 */
export function FrontPage({ paper, stories, now, held = false }: { paper: Paper; stories: Printed[]; now: Date; held?: boolean }) {
  const values = always(now), say = (words: string) => fill(words, values) ?? words, [lead, ...rest] = stories;
  const Name = held ? 'h2' : 'p', Head = held ? 'h3' : 'p';
  return (
    <div className="paper-sheet" data-colour={paper.colour} data-held={held || undefined}>
      <div className="paper-page">
        <header>
          <p className="paper-ear" dir="auto">{say(paper.left)}</p>
          <Name className="paper-name" data-lettering={paper.lettering} dir="auto">{paper.name}</Name>
          <p className="paper-ear" dir="auto">{say(paper.right)}</p>
        </header>
        <p className="paper-line">{[paper.line.left, paper.line.middle, paper.line.right].map((words, i) => <span key={i} dir="auto">{say(words)}</span>)}</p>
        {lead && (
          <article className="paper-lead" data-photo={!!lead.picture || undefined}>
            <Head className="paper-head" dir="auto"><Way to={lead.link} held={held}>{lead.heading}</Way></Head>
            {lead.picture && <Photo src={lead.picture} caption={lead.caption} />}
            <div className="paper-words" data-short={lead.text.length < 170 || undefined}>{lead.kicker && <p className="paper-kicker" dir="auto">{lead.kicker}</p>}<p dir="auto">{lead.text}</p></div>
          </article>
        )}
        <div className="paper-columns">
          {rest.map((story) => (
            <article key={story.id} data-notice={story.notice || undefined}>
              {story.kicker && <p className="paper-kicker" dir="auto">{story.kicker}</p>}
              <Head className="paper-head" dir="auto"><Way to={story.link} held={held}>{story.heading}</Way></Head>
              {story.picture && <Photo src={story.picture} caption={story.caption} folded={!held && !!lead?.picture} />}
              {story.text && <p dir="auto">{story.text}</p>}
            </article>
          ))}
        </div>
        {paper.rooms && <p className="paper-rooms"><b>Inside</b>{rooms.map(({ id, name }, i) => <span key={id}><Way to={'/' + id} held={held}>{name}</Way> {i + 2}</span>)}</p>}
      </div>
    </div>
  );
}

/** The paper as it lies on the floor: folded across, with its other pages under it. */
export function Folded(props: Parameters<typeof FrontPage>[0]) {
  return (
    <span className="paper-lies" style={{ '--tilt': `${props.paper.tilt}deg` } as CSSProperties} data-colour={props.paper.colour}>
      <span className="paper-under" /><span className="paper-under" /><span className="paper-under" />
      <span className="paper-top"><FrontPage {...props} /></span>
    </span>
  );
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The paper in the hand: it comes up from where it lay, and is unfolded. Escape, or anywhere beside it, puts it back. */
export function Unfolded({ paper, stories, now, from, onClosed }: { paper: Paper; stories: Printed[]; now: Date; from: () => DOMRect | undefined; onClosed: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), hand = useRef<HTMLDivElement>(null), leaving = useRef(false);
  /** How it stands when it lies on the floor. */
  const down = () => { const lay = from(), box = hand.current!.getBoundingClientRect(); return lay && lay.width ? `translate(${lay.left + lay.width / 2 - box.left - box.width / 2}px, ${lay.top + lay.height - box.top - box.height / 2}px) rotate(${paper.tilt}deg) scale(${lay.width / box.width})` : 'translateY(40px)'; };
  useLayoutEffect(() => {
    const box = dialog.current!, sheet = hand.current!, page = sheet.querySelector<HTMLElement>('.paper-sheet')!;
    box.showModal(); box.scrollTop = 0;
    if (calm()) return;
    const ease = 'cubic-bezier(.23, 1, .32, 1)';
    sheet.animate({ transform: [down(), 'none'] }, { duration: 460, easing: ease });
    // The upper half first; then the lower one falls open from behind it.
    const flap = page.cloneNode(true) as HTMLElement;
    flap.classList.add('paper-flap'); flap.inert = true; flap.setAttribute('aria-hidden', 'true');
    sheet.append(flap);
    page.animate({ clipPath: ['inset(0 0 50% 0)', 'inset(0 0 50% 0)'] }, { duration: 620 });
    const opening = flap.animate([{ transform: 'rotateX(-172deg)', filter: 'brightness(.7)' }, { transform: 'rotateX(0)', filter: 'none' }], { duration: 420, delay: 200, easing: 'cubic-bezier(.3, .1, .2, 1)', fill: 'both' });
    opening.onfinish = () => flap.remove();
    return () => flap.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it is picked up once.
  }, []);
  const close = () => {
    if (leaving.current) return;
    leaving.current = true;
    play('paper:down');
    if (calm() || dialog.current!.scrollTop > 200) { dialog.current!.close(); return; }
    dialog.current!.dataset.leaving = '';
    hand.current!.animate({ transform: ['none', down()], opacity: [1, 1, 0] }, { duration: 260, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'forwards' }).onfinish = () => dialog.current?.close();
  };
  return (
    <dialog ref={dialog} className="paper-held" aria-label={paper.name} onClose={onClosed} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (!(event.target as Element).closest('.paper-sheet, a, button')) close(); }}>
      <div className="paper-hand" ref={hand}><FrontPage paper={paper} stories={stories} now={now} held /></div>
      <button type="button" className="paper-back" onClick={close} data-press="hi75-soft">Put it back</button>
    </dialog>
  );
}

/** The newspaper in the hall. Pressed, it is picked up to be read. */
export function HallPaper({ paper, guests, active, place }: { paper: Paper; guests: Guests | null; active: boolean; /** Where it lies: right of the rug, or, on phones, among the floor's other things. */ place: 'beside' | 'stacked' }) {
  const [now, setNow] = useState(() => new Date()), [reading, setReading] = useState(false), lies = useRef<HTMLButtonElement>(null);
  // Tomorrow has another paper.
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(timer); }, []);
  if (!active && reading) setReading(false);
  const stories = storiesOf(paper, now, guests), find = usePicture();
  /** A hand is coming: its sounds, and the pictures under the fold. */
  const reach = () => { preload('paper:up', 'paper:down'); for (const { picture } of stories) if (picture) new Image().src = find(picture).src; };
  if (!paper.shown || !stories.length || (place === 'stacked' && !paper.phones)) return null;
  return (
    <div className={'hall-paper hall-paper-' + place}>
      <button ref={lies} type="button" aria-haspopup="dialog" aria-label={`Pick up the newspaper, ${paper.name}: ${stories[0].heading}`} title="Pick it up" data-press="none" data-away={reading || undefined} onPointerEnter={reach} onFocus={reach} onClick={() => { play('paper:up'); setReading(true); }}>
        <Folded paper={paper} stories={stories} now={now} />
      </button>
      {reading && <Unfolded paper={paper} stories={stories} now={now} from={() => lies.current?.querySelector('.paper-top')?.getBoundingClientRect()} onClosed={() => { setReading(false); lies.current?.focus({ preventScroll: true }); }} />}
    </div>
  );
}
