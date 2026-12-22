import { useEffect, useRef, useState, type ReactNode } from 'react';
import '@fontsource-variable/inter/opsz.css';
import { projects } from '../../content/house';
import { challenges, commands, facts, hasShot } from './facts';
import { KeyPad, Notes } from './KeyPad';
import { LiveFrame } from './LiveFrame';
import { RequestTrace } from './RequestTrace';
import { ProjectPhoto } from './Shot';
import './work.css';

type Item = typeof projects[number];

function Chapter({ title, text, children, wide }: { title: string; text?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return <section className={'chapter' + (wide ? ' chapter--wide' : '')}><div className="chapter-words"><h2>{title}</h2>{text && <p>{text}</p>}</div>{children}</section>;
}

const moods = [
  { name: 'Focus', time: '25:00', colour: '#cd4141' }, { name: 'Short break', time: '05:00', colour: '#0a8274' }, { name: 'Long break', time: '15:00', colour: '#2f52d6' },
];
/** Brutal Tomato's one idea: the page is the colour of what you should be doing. */
function Moods() {
  const [mood, setMood] = useState(moods[0]);
  return (
    <div className="moods" style={{ background: mood.colour }}>
      <div role="group" aria-label="Session">{moods.map((m) => <button key={m.name} type="button" data-press="hi75-soft" aria-pressed={m === mood} onClick={() => setMood(m)}>{m.name}</button>)}</div>
      <p aria-live="polite">{mood.time}</p>
    </div>
  );
}

const files: [string, number, string][] = [['main.s', 116, 'The loop: wait, split, start again'], ['network.s', 108, 'Sockets'], ['req_handler.s', 201, 'Reading the request and answering it'], ['io.s', 57, 'Files']];

const chapters: Record<string, () => ReactNode> = {
  'memory-sequence': () => (
    <>
      <Chapter title="Four states, no accidents." text="The game is always waiting, showing, listening or over, and never two at once. That is why a stray key does nothing while it plays to you. Play the one above and watch the words under it change." />
      <Chapter title="Every sequence is a tune." text="The nine keys are tuned to a pentatonic scale, so no two of them can sound wrong together. Nothing is recorded: each note is made in your browser as you press.">
        <Notes />
      </Chapter>
      <Chapter wide title="The full game." text="With your best score, and a leaderboard to put it on."><LiveFrame slug="memory-sequence" title="Memory Sequence" url="https://hshs-dev.github.io/react-memory-game/" /></Chapter>
    </>
  ),
  'brutal-tomato': () => (
    <>
      <Chapter wide title="The colour is the clock." text="Red means work. Teal is a short break, and blue is a long one. The whole page changes, so you know which it is without reading a word."><Moods /></Chapter>
      <Chapter wide title="Twenty-five minutes, starting now."><LiveFrame slug="brutal-tomato" title="Brutal Tomato" url="https://brutal-tomato.netlify.app/" /></Chapter>
    </>
  ),
  'assembly-server': () => (
    <>
      <Chapter wide title="Follow one request." text="Ten steps, from an empty socket to an answer. This is the code that runs."><RequestTrace /></Chapter>
      <Chapter wide title="Four files." text="Each does one thing.">
        <ul className="files">{files.map(([name, lines, does]) => <li key={name} style={{ flexGrow: lines }}><b>{name}</b><span>{lines} lines</span><small>{does}</small></li>)}</ul>
      </Chapter>
    </>
  ),
  gitlet: () => (
    <>
      <Chapter title="A history is just files." text="Everything Gitlet knows sits in one folder. There is no database and nothing running in the background.">
        <dl className="folder">
          <div><dt>.gitlet/commits</dt><dd>One file for each commit: its message, its date, its parent, and which version of every file it holds.</dd></div>
          <div><dt>.gitlet/blobs</dt><dd>The versions themselves. Each is named after a hash of its own contents, so the same file is never kept twice.</dd></div>
          <div><dt>.gitlet/branches</dt><dd>A branch is a small file with one commit’s name in it. Making one costs nothing.</dd></div>
          <div><dt>.gitlet/HEAD</dt><dd>The branch you are on.</dd></div>
        </dl>
      </Chapter>
      <Chapter wide title="Thirteen commands."><dl className="commands">{commands.map(([name, does]) => <div key={name}><dt>{name}</dt><dd>{does}</dd></div>)}</dl></Chapter>
    </>
  ),
  'frontend-mentor-gallery': () => (
    <Chapter wide title="All eleven." text="Open any of them, then try making the window narrow.">
      <ul className="eleven">{challenges.map(([folder, title]) => (
        <li key={folder}><a href={`https://hshs-dev.github.io/frontend-mentors-challenges-gallery/${folder}/`}><img src={`/work/challenges/${folder}.webp`} alt="" width={640} height={420} loading="lazy" /><span>{title}</span></a></li>
      ))}</ul>
    </Chapter>
  ),
  'typescript-applications': () => (
    <Chapter title="Trust nothing from outside." text="Whatever arrives over the network could be anything. The Health App checks it at the door: a missing number, or a word where a number should be, gets a clear error back and goes no further. Past that point, the types can be believed." />
  ),
};

/** The way back to the room. Once the name has scrolled away, it brings the name and the main button along. */
function ProductBar({ title, live, source, heading }: { title: string; live?: string; source?: string; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!heading.current) return;
    const seen = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting));
    seen.observe(heading.current);
    return () => seen.disconnect();
  }, [heading]);
  return (
    <div className="product-bar" data-past={past || undefined}>
      <a href="/work">All work</a>
      {past && <span aria-hidden="true">{title}</span>}
      {past && (live ? <a className="pill" data-press="hi75-soft" href={live} aria-label={'Open ' + title}>Open</a> : source && <a className="pill" data-press="hi75-soft" href={source} aria-label={'Source of ' + title}>Source</a>)}
    </div>
  );
}

export function Project({ project }: { project: Item }) {
  const { slug, title, live, source, detail } = project;
  const fact = facts[slug];
  const order = projects.map((p) => p.slug);
  const next = projects[(order.indexOf(slug) + 1) % projects.length];
  const Chapters = chapters[slug];
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <article className="work product" data-project={slug}>
      <ProductBar title={title} live={live} source={source} heading={heading} />
      <header className="product-hero">
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <p className="product-claim">{fact?.claim ?? project.description}</p>
        {fact && <p className="product-summary">{fact.summary}</p>}
        <div className="stage-actions">
          {live && <a className="pill" data-press="hi75-soft" href={live}>{fact?.open ?? 'Open it'}</a>}
          {source && <a className={'pill' + (live ? ' pill--quiet' : '')} data-press="hi75-soft" href={source}>See the source</a>}
        </div>
        {slug === 'memory-sequence' ? <KeyPad states wide="(max-width: 1000px) 100vw, 1000px" first /> : hasShot(slug) && <ProjectPhoto slug={slug} wide="(max-width: 1200px) 100vw, 1200px" first />}
      </header>
      {Chapters ? <Chapters /> : detail && <Chapter title={detail.heading} text={detail.explanation} />}
      {fact && (
        <section className="chapter chapter--wide specs">
          <div className="chapter-words"><h2>Specifications</h2></div>
          <dl>{fact.specs.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        </section>
      )}
      <a className="next" href={'/work/' + next.slug} data-project={next.slug}>
        <span><small>Next</small>{next.title}</span>
        {hasShot(next.slug) && <ProjectPhoto slug={next.slug} wide="(max-width: 800px) 100vw, 640px" />}
      </a>
    </article>
  );
}
