import { useEffect, useState } from 'react';
import { colour, css } from '../work/figures/colours';
import type { Sheet } from './model';

const parts = (zone: string | undefined, now: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(now);
/** My time and yours, and the working hours we share if we both keep nine to six. */
export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 10_000); return () => window.clearInterval(timer); }, []);
  const mine = parts('Asia/Riyadh', now), yours = parts(undefined, now);
  const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);
  const ahead = (((minutes(mine) - minutes(yours)) / 60 + 36) % 24) - 12;
  const works = (hour: number) => hour >= 9 && hour < 18;
  const hours = Array.from({ length: 24 }, (_, h) => ({ h, you: works(h), me: works((((h + ahead) % 24) + 24) % 24) }));
  const shared = hours.filter((x) => x.you && x.me).length;
  return (
    <div>
      <div className="cv-clocks"><p><b>{mine}</b> for me</p><p><b>{yours}</b> for you</p></div>
      <div className="ladder ladder--hours" role="img" aria-label={`We share ${shared} working hours.`}>
        {hours.map(({ h, you, me }) => <i key={h} data-now={h === Math.floor(minutes(yours) / 60) || undefined} style={css({ '--h': you && me ? 1 : you || me ? 0.5 : 0.16, '--c': you && me ? colour(3) : you ? colour(5) : me ? colour(1) : 'var(--quiet-bar)' })} />)}
      </div>
      <p className="cv-note">{shared ? `If we both work nine to six, we share ${shared} ${shared === 1 ? 'hour' : 'hours'} of every day.` : 'Our working days don’t meet, so write, and I’ll answer in mine.'}</p>
    </div>
  );
}

const inks: [name: string, light: string, dark: string][] = [['The CV’s own', '', ''], ['Focus', '#b32f2f', '#ff8d85'], ['Short break', '#08665b', '#5fd3c3'], ['Long break', '#2f52d6', '#9db2ff']];
/** Brutal Tomato's trick, done to this sheet: one variable, and everything that uses it changes. */
export function Ink({ sheet }: { sheet: Sheet }) {
  return <div className="chips">{inks.map(([name, light, dark]) => <button key={name} type="button" data-press="hi75-soft" aria-pressed={(sheet.ink ?? '') === (light && `light-dark(${light}, ${dark})`)} onClick={() => sheet.setInk(light ? `light-dark(${light}, ${dark})` : null)}>{light && <i style={{ background: light }} />}{name}</button>)}</div>;
}

/** A real hash of whatever is typed, which is the name Gitlet would store it under. */
export function Sha() {
  const [text, setText] = useState('Hello');
  const [hash, setHash] = useState('');
  useEffect(() => {
    let live = true;
    void crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)).then((bytes) => { if (live) setHash([...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')); });
    return () => { live = false; };
  }, [text]);
  return (
    <div>
      <label className="cv-field">A file that says <input className="figure-input" value={text} maxLength={60} autoComplete="off" spellCheck={false} onChange={(event) => setText(event.target.value)} /></label>
      <p className="cv-hash" aria-live="polite">{hash.match(/.{4}/g)?.map((four, i) => <span key={i} style={css({ '--c': colour(parseInt(four[0], 16)) })}>{four}</span>)}</p>
    </div>
  );
}

/** Every challenge, one dot each. The numbers are the CV's own. */
export function Dots({ said }: { said: RegExpExecArray }) {
  const total = +said[1], linux = +said[2], web = +(/(\d+) of \d+ web-security/.exec(said.input)?.[1] ?? 0);
  return (
    <div>
      <div className="cv-dots" role="img" aria-label={`${total} dots: ${linux} for Linux Luminarium, ${web} for web security, and the rest.`}>{Array.from({ length: total }, (_, i) => <i key={i} style={css({ '--c': i < linux ? colour(4) : i < linux + web ? colour(0) : 'var(--quiet-bar)' })} />)}</div>
      <ul className="cv-key"><li style={css({ '--c': colour(4) })}>{linux} Linux Luminarium</li>{web > 0 && <li style={css({ '--c': colour(0) })}>{web} web security</li>}<li style={css({ '--c': 'var(--quiet-bar)' })}>{total - linux - web}+ others</li></ul>
      <p className="cv-note"><a href="https://pwn.college/hacker/hshs-dev">See them on my profile</a></p>
    </div>
  );
}
