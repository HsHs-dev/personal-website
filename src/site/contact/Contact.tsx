import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import '@fontsource-variable/caveat';
import '@fontsource-variable/fraunces';
import '@fontsource/aref-ruqaa/arabic-400.css';
import { foley, preloadLetterbox } from '../sound';
import { personCheck } from '../turnstile';
import { checkCard, MAX_EMAIL, MAX_MESSAGE, MAX_NAME, type Card } from './card';
import { Elsewhere } from './Elsewhere';
import { StampView } from './StampView';
import { countryName, findStamp, largePicture, smallPicture, stampsFrom, type StampInfo } from './stamps';
import './contact.css';


/** What is being written survives a reload or a wrong turn (in this browser only, until it is posted). */
const DRAFT = 'hds-letter';
const blank: Card = { message: '', name: '', email: '', stamp: '' };
function readDraft(): Card {
  if (typeof sessionStorage === 'undefined') return blank;
  try { return { ...blank, ...(JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') as Partial<Card>) }; } catch { return blank; }
}

/** Each letter posted puts the country's next stamp on the one after it. How many so far is kept in this browser. */
const POSTED = 'hds-letters-posted';
const posted = () => { try { return Number(localStorage.getItem(POSTED)) || 0; } catch { return 0; } };
const nextStamp = (country?: string | null) => { const all = stampsFrom(country); return all[posted() % all.length]; };

/** The cancellation: today's date in a ring, and the wavy lines that make sure a stamp is used once. */
function Postmark() {
  const now = new Date(), part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', options).format(now);
  return (
    <svg className="postmark" viewBox="0 0 190 84" aria-hidden="true">
      <circle cx="42" cy="42" r="38" /><circle cx="42" cy="42" r="27" />
      <text x="42" y="40" textAnchor="middle">{part({ day: 'numeric', month: 'short' })}</text><text x="42" y="54" textAnchor="middle">{part({ year: 'numeric' })}</text>
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M82 ${18 + i * 16} q 13 -9 26 0 t 26 0 t 26 0 t 26 0`} />)}
    </svg>
  );
}

/** How long the letterbox may take over a letter: longer than the server gives itself (server/contact.ts). */
const PATIENCE = 45_000;
const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/**
 * The house's front door: painted sky blue, with one brass letterbox in it. What a visitor writes is emailed to
 * Hassan (server/contact.ts). Pressing the letterbox posts it: the letter goes into its envelope, the flap
 * comes down, the stamp is cancelled and the envelope drops through the slot. With reduced motion it just goes.
 * The stamp is a real one from the visitor's own country (stamps.txt); pressing it holds it up to look at.
 */
export function Contact() {
  const [card, setCard] = useState<Card>(readDraft);
  const [problems, setProblems] = useState<Partial<Record<keyof Card, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<'writing' | 'sending' | 'open' | 'sealed' | 'ready' | 'marked' | 'dropping' | 'posted'>('writing');
  const form = useRef<HTMLFormElement>(null);
  const letter = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const stuck = useRef<HTMLButtonElement>(null);
  const [looking, setLooking] = useState(false);
  const slot = useRef<HTMLSpanElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);
  const widget = useRef<HTMLDivElement>(null);

  useEffect(() => preloadLetterbox(), []);

  const change = <K extends keyof Card>(key: K, value: Card[K]) => {
    const next = { ...card, [key]: value };
    setCard(next);
    if (problems[key]) setProblems({ ...problems, [key]: undefined });
    try { sessionStorage.setItem(DRAFT, JSON.stringify(next)); } catch { /* private window: it lives as long as the page */ }
  };

  const stamp = findStamp(card.stamp);
  // Which country's stamp: the visitor's own, as the server sees it (and will see to). A letter begun somewhere
  // else gets one from here; if nobody can say where that is, the one that is on it stays.
  useEffect(() => {
    let here = true;
    const put = (country: string | null | undefined, keep: boolean) => { if (here) setCard((now) => { const on = findStamp(now.stamp); return on && (keep || on.country === stampsFrom(country)[0].country) ? now : { ...now, stamp: nextStamp(country).id }; }); };
    void fetch('/api/contact').then((res) => res.json() as Promise<{ country?: string | null }>).then(({ country }) => put(country, false), () => put(null, true));
    return () => { here = false; };
  }, []);

  // The person check gets ready when somebody starts on the card, not for everyone who opens the page.
  // Posting waits for it if it is not done yet.
  const check = useRef<ReturnType<typeof personCheck> | null>(null);
  const person = () => (check.current ??= personCheck(() => widget.current, {
    shut: 'The letterbox is shut for now. Email me instead.',
    failed: 'The person check didn’t work. Try again in a moment.',
    silent: 'The letterbox isn’t answering right now. Your letter is kept here: try again in a minute, or email me.',
  }));
  useEffect(() => () => { check.current?.remove(); check.current = null; }, []);

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /**
   * An element goes to a mouth (the envelope's, or the letterbox's) and into it. First its foot comes to the
   * mouth, then all of it passes; what is inside is cut off exactly there, so it slides in and not over.
   */
  async function into(el: HTMLElement, mouth: { x: number; y: number }, scale: number, sound: () => void, [there, down]: [number, number]) {
    const from = el.getBoundingClientRect(), tall = from.height * scale;
    const above = mouth.y - tall / 2 - (from.top + from.height / 2), x = mouth.x - (from.left + from.width / 2);
    const at = (y: number) => `translate(${x}px, ${y}px) scale(${scale})`;
    await el.animate([{ transform: 'none' }, { transform: at(above) }], { duration: there, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' }).finished;
    sound();
    await el.animate([{ transform: at(above), clipPath: 'inset(-20px -20px 0 -20px)' }, { transform: at(above + tall), clipPath: 'inset(-20px -20px 100% -20px)' }], { duration: down, easing: 'cubic-bezier(.5, 0, .8, .7)', fill: 'forwards' }).finished;
  }
  // Four sounds in all, one after the other and never two at once: the letter sliding in, the postmark, the
  // air, and the flap. The rest is only seen.
  /** The letter goes into the envelope, and the flap comes down. */
  async function pack() {
    if (still() || !letter.current || !envelope.current || !slot.current) return;
    // The envelope and the letterbox both in view first: on a phone the letter fills the screen.
    const box = slot.current.closest('button')!, foot = box.getBoundingClientRect().bottom, head = envelope.current.getBoundingClientRect().top;
    if (foot > innerHeight - 16 || head < 180) { box.scrollIntoView({ block: 'end' }); await wait(520); }
    // It turns over, and its flap comes up.
    setState('open');
    await wait(760);
    const env = envelope.current.getBoundingClientRect(), paper = letter.current.getBoundingClientRect();
    await into(letter.current, { x: env.left + env.width / 2, y: env.top + 3 }, Math.min((env.width * 0.88) / paper.width, (env.height * 0.9) / paper.height), () => foley('slide'), [560, 380]);
    // The flap comes down, then the wax is pressed on it.
    setState('sealed');
    await wait(620);
    setState('ready');
    await wait(620);
  }
  /** Stamped, and through the slot. */
  async function drop() {
    if (still() || !envelope.current || !slot.current) return;
    setState('marked'); foley('postmark', { after: 90 });
    await wait(520);
    setState('dropping');
    // The air is loudest as it flies fastest, a little over halfway to the slot.
    foley('air', { after: 60 });
    const to = slot.current.getBoundingClientRect(), from = envelope.current.getBoundingClientRect();
    await into(envelope.current, { x: to.left + to.width / 2, y: to.top + to.height / 2 }, Math.min(0.62, (to.width - 16) / from.width), () => undefined, [460, 380]);
    // The flap claps shut behind it.
    foley('clack', { after: 60 });
  }

  /** Not yet: the letterbox knocks twice and stays shut. */
  function refuse() {
    foley('knock');
    if (!still()) slot.current?.closest('button')?.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 300 });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state !== 'writing') return;
    const checked = checkCard(card);
    setProblems(checked.problems); setError(null);
    const wrong = (['message', 'name', 'email'] as const).find((key) => checked.problems[key]);
    if (wrong) { refuse(); form.current?.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus(); return; }
    setState('sending');
    const stop = new AbortController();
    let timer = 0;
    try {
      const turnstile = await person().token();
      timer = window.setTimeout(() => stop.abort(), PATIENCE);
      const sent = fetch('/api/contact', { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...checked.card, turnstile }) });
      // The envelope is packed while the letter is on its way; it is posted only when the letter has arrived.
      // A dropped connection waits for the packing too, or the packing would shut the letter away again.
      const [arrived] = await Promise.allSettled([sent, pack()]);
      if (arrived.status === 'rejected') throw arrived.reason;
      const res = arrived.value;
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'The letter couldn’t be posted just now. It’s kept here: try again in a minute, or email me.');
      try { sessionStorage.removeItem(DRAFT); } catch { /* nothing kept */ }
      try { localStorage.setItem(POSTED, String(posted() + 1)); } catch { /* the same stamp again, then */ }
      await drop().catch(() => undefined);
      setState('posted');
    } catch (e) {
      // Out of the envelope again.
      for (const el of [letter.current, envelope.current]) el?.getAnimations().forEach((a) => a.cancel());
      setError(stop.signal.aborted ? 'The letterbox is taking too long to answer. Your letter is kept here: try again in a minute, or email me.' : e instanceof TypeError ? 'You seem to be offline. Your letter is kept here: post it when you’re back.' : (e as Error).message);
      setState('writing'); refuse();
      // A check is good for one try only.
      check.current?.again();
    } finally { window.clearTimeout(timer); }
  }
  useEffect(() => { if (state === 'posted') thanks.current?.focus({ preventScroll: true }); }, [state]);

  const again = () => {
    check.current?.again();
    setCard({ ...blank, name: card.name, email: card.email, stamp: stamp ? nextStamp(stamp.country).id : '' });
    setState('writing');
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[name="message"]')?.focus());
  };

  const busy = state !== 'writing' && state !== 'posted';
  // The more there is to say, the smaller it is written, as anyone does near the foot of a page.
  const lines = card.message.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 40)), 0);
  const hand = lines <= 11 ? 'large' : lines <= 17 ? 'medium' : 'small';
  const wrong = (key: keyof Card) => (problems[key] ? { 'aria-invalid': true, 'aria-describedby': `letter-${key}-problem` } : {});
  const problem = (key: keyof Card) => problems[key] && <span className="letter-problem" id={`letter-${key}-problem`}>{problems[key]}</span>;

  return (
    <article className="contact">
      <header className="contact-head">
        <h1 tabIndex={-1}>Say hello.</h1>
        <p className="lead">A question, an idea, or just a hello.</p>
      </header>

      <form ref={form} className="contact-desk" data-state={state} noValidate onSubmit={(event) => void submit(event)} onFocus={() => person().start()}>
        {state === 'posted' ? (
          <div className="contact-posted" key="posted">
            <h2 ref={thanks} tabIndex={-1}>It’s through the letterbox.</h2>
            <p>I read every letter{card.email ? ', and I’ll write back to ' : '.'}{card.email && <bdi>{card.email}</bdi>}{card.email && '.'}</p>
            <button type="button" className="contact-again" data-press="hi75-soft" onClick={again}>Write another</button>
          </div>
        ) : (
          <div className="letter" key="letter" ref={letter}>
            <label className="visually-hidden" htmlFor="letter-message">Your letter</label>
            <textarea id="letter-message" name="message" dir="auto" data-hand={hand} maxLength={MAX_MESSAGE} placeholder="Dear Hassan," readOnly={busy} value={card.message} onChange={(e) => change('message', e.target.value)} {...wrong('message')} />
            {problem('message')}
          </div>
        )}

        <div className="contact-side">
          {state !== 'posted' && (
            <div className="envelope" key="envelope" ref={envelope}>
              <div className="envelope-turn">
                <fieldset className="envelope-front" disabled={busy}>
                  <legend className="visually-hidden">The envelope</legend>
                  <div className="envelope-from">
                    <label><span className="visually-hidden">Your name</span>
                      <input name="name" type="text" dir="auto" autoComplete="name" maxLength={MAX_NAME} placeholder="Your name" value={card.name} onChange={(e) => change('name', e.target.value)} {...wrong('name')} />
                    </label>
                    {problem('name')}
                    <label><span className="visually-hidden">Your email, if you’d like a reply</span>
                      <input name="email" type="email" inputMode="email" autoComplete="email" maxLength={MAX_EMAIL} placeholder="Email, for a reply" value={card.email} onChange={(e) => change('email', e.target.value)} {...wrong('email')} />
                    </label>
                    {problem('email')}
                  </div>
                  <div className="envelope-stamp">
                    {stamp && (
                      <button type="button" ref={stuck} key={stamp.id} data-held={looking || undefined} aria-label={`Look at the stamp: ${stamp.name}, ${countryName(stamp.country)}, ${stamp.year}`} onPointerEnter={() => { new Image().src = largePicture(stamp.id); }} onClick={() => { foley('lift'); setLooking(true); }}>
                        <img src={smallPicture(stamp.id)} alt="" />
                      </button>
                    )}
                    <Postmark />
                  </div>
                  <p className="envelope-to">Hassan Siddig<br />hshsdev.pages.dev<br />Saudi Arabia</p>
                </fieldset>
                <div className="envelope-back" aria-hidden="true">
                  <svg viewBox="0 0 300 200" preserveAspectRatio="none"><path d="M0 0 150 112 300 0" /><path d="M0 200 132 98M300 200 168 98" /></svg>
                  <div className="envelope-flap"><span className="envelope-lining" /><span className="envelope-outside" /><span className="envelope-seal">H</span></div>
                </div>
              </div>
            </div>
          )}
          <button type="submit" className="letterbox" aria-disabled={state !== 'writing' || undefined} data-shut={state === 'posted' || undefined}>
            <span className="letterbox-mouth" ref={slot}><span className="letterbox-flap" /></span>
            <span className="letterbox-word">{busy ? 'Posting…' : state === 'posted' ? 'Posted' : 'Post it'}</span>
          </button>
          <div ref={widget} className="contact-check" />
          <p className="contact-error" role="alert">{error}</p>
        </div>
      </form>
      {looking && stamp && <StampView stamp={stamp} from={() => stuck.current?.querySelector('img')?.getBoundingClientRect()} onPick={(next: StampInfo) => change('stamp', next.id)} onClose={() => { setLooking(false); stuck.current?.focus({ preventScroll: true }); }} />}

      <Elsewhere />
    </article>
  );
}
