import { useEffect, useRef, useState } from 'react';
import { colour, colours, css } from './colours';
import { NOTES, playNote } from './note';

/** Memory Sequence's nine notes, each as tall as it is high. */
export function Notes() {
  const [on, setOn] = useState<number | null>(null);
  const off = useRef(0);
  useEffect(() => () => window.clearTimeout(off.current), []);
  const names = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'];
  function play(i: number) {
    playNote(i);
    setOn(i);
    window.clearTimeout(off.current);
    off.current = window.setTimeout(() => setOn(null), 260);
  }
  return (
    <div className="ladder ladder--keys" role="group" aria-label="The nine notes">
      {NOTES.map((frequency, i) => (
        <button
          key={i} type="button" data-on={on === i || undefined} aria-label={`Play ${names[i]}`} style={css({ '--h': (frequency / 784).toFixed(3), '--c': colour(i) })}
          onPointerDown={(event) => { if (event.button === 0) play(i); }} onClick={(event) => { if (event.detail === 0) play(i); }}
        ><span>{names[i]}</span></button>
      ))}
    </div>
  );
}

const bitTime = (1e6 / 115200).toFixed(1);
/** One character on a serial line: 115200 baud, 8 data bits, no parity, one stop bit, as uart_conf.c sets it up. */
export function SerialLine() {
  const [text, setText] = useState('H');
  const code = text.charCodeAt(0);
  const bits = [0, ...Array.from({ length: 8 }, (_, i) => (code >> i) & 1), 1];
  return (
    <div className="figure-box">
      <div className="ladder ladder--wire" role="img" aria-label={`The letter ${text} on the wire: start bit, then ${bits.slice(1, 9).join(', ')}, then the stop bit.`}>
        {bits.map((bit, i) => <i key={i} style={css({ '--h': bit ? 1 : 0.22, '--c': i === 0 || i === 9 ? 'var(--quiet-bar)' : colour(i - 1) })}><span>{i === 0 ? 'start' : i === 9 ? 'stop' : bit}</span></i>)}
      </div>
      <div className="figure-row">
        <label>Send <input className="figure-input figure-input--letter" value={text} maxLength={2} autoComplete="off" autoCapitalize="off" spellCheck={false} onFocus={(event) => event.target.select()} onChange={(event) => { const next = [...event.target.value].filter((c) => c >= ' ' && c <= '~').at(-1); if (next) setText(next); }} /></label>
        <p>{bitTime} microseconds for each bit, smallest bit first.</p>
      </div>
    </div>
  );
}

// The assembler's own tables (From-Nand-to-Tetris, HackAssembler.java).
const comp: Record<string, string> = {
  '0': '0101010', '1': '0111111', '-1': '0111010', D: '0001100', A: '0110000', M: '1110000', '!D': '0001101', '!A': '0110001', '!M': '1110001', '-D': '0001111', '-A': '0110011', '-M': '1110011',
  'D+1': '0011111', 'A+1': '0110111', 'M+1': '1110111', 'D-1': '0001110', 'A-1': '0110010', 'M-1': '1110010', 'D+A': '0000010', 'D+M': '1000010', 'D-A': '0010011', 'D-M': '1010011', 'A-D': '0000111', 'M-D': '1000111',
  'D&A': '0000000', 'D&M': '1000000', 'D|A': '0010101', 'D|M': '1010101',
};
const dest = ['', 'M', 'D', 'MD', 'A', 'AM', 'AD', 'AMD'];
const jump = ['', 'JGT', 'JEQ', 'JGE', 'JLT', 'JNE', 'JLE', 'JMP'];
const three = (n: number) => n.toString(2).padStart(3, '0');
function assemble(line: string): [bits: string, part: string][] | null {
  const text = line.replace(/\s+/g, '').toUpperCase();
  const address = /^@(\d+)$/.exec(text);
  if (address) return +address[1] < 32768 ? [['0', 'An address'], [(+address[1]).toString(2).padStart(15, '0'), 'the number']] : null;
  const [, d = '', c = '', j = ''] = /^(?:([AMD]+)=)?([^;=]+)(?:;(J\w\w))?$/.exec(text) ?? [];
  const at = dest.indexOf(d), go = jump.indexOf(j);
  return comp[c] && at >= 0 && go >= 0 ? [['111', 'A computation'], [comp[c], c], [three(at), d ? 'into ' + d : 'kept nowhere'], [three(go), j ? 'then ' + j : 'no jump']] : null;
}
/** One line of Hack assembly, as the sixteen bits the computer reads. */
export function Instruction() {
  const [line, setLine] = useState('D=D+M');
  const parts = assemble(line);
  const tints = ['var(--quiet-bar)', colours[5], colours[3], colours[1]];
  return (
    <div className="figure-box">
      <div className="bits" role="img" aria-label={parts ? parts.map(([bits]) => bits).join(' ') : 'Not an instruction'}>
        {(parts ?? [['?'.repeat(16), 'Not an instruction yet'] as [string, string]]).map(([bits, part], p) => (
          <div key={p} style={{ flexGrow: bits.length }}><p>{[...bits].map((bit, i) => <i key={i} style={css({ '--c': parts ? tints[p] : 'var(--quiet-bar)' })} data-bit={bit}>{bit}</i>)}</p><small>{part}</small></div>
        ))}
      </div>
      <div className="figure-row">
        <label>Assemble <input className="figure-input" value={line} maxLength={14} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(event) => setLine(event.target.value)} /></label>
        <div className="chips">{['@100', 'D=D+M', 'M=M+1', 'D;JGT'].map((example) => <button key={example} type="button" data-press="hi75-soft" aria-pressed={line === example} onClick={() => setLine(example)}>{example}</button>)}</div>
      </div>
    </div>
  );
}

const files: [string, number, string][] = [['main.s', 116, 'Waits, splits, starts again'], ['network.s', 108, 'Sockets'], ['req_handler.s', 201, 'Reads a request, answers it'], ['io.s', 57, 'Files']];
export function SourceFiles() {
  return <ul className="files">{files.map(([name, lines, does], i) => <li key={name} style={{ flexGrow: lines, ...css({ '--c': colour(i * 2 + 1) }) }}><b>{name}</b><span>{lines} lines</span><small>{does}</small></li>)}</ul>;
}

const moods = [
  { name: 'Focus', time: '25:00', colour: '#cd4141' }, { name: 'Short break', time: '05:00', colour: '#0a8274' }, { name: 'Long break', time: '15:00', colour: '#2f52d6' },
];
/** Brutal Tomato's one idea: the page is the colour of what you should be doing. */
export function Moods() {
  const [mood, setMood] = useState(moods[0]);
  return (
    <div className="moods" style={{ background: mood.colour }}>
      <div role="group" aria-label="Session">{moods.map((m) => <button key={m.name} type="button" data-press="hi75-soft" aria-pressed={m === mood} onClick={() => setMood(m)}>{m.name}</button>)}</div>
      <p aria-live="polite">{mood.time}</p>
    </div>
  );
}

const challenges: readonly [folder: string, title: string][] = [
  ['qr-code-component', 'QR code'], ['blog-preview-card', 'Blog preview card'], ['recipe-page-main', 'Recipe page'], ['social-links-profile-main', 'Social links'], ['testimonials-grid-section-main', 'Testimonials grid'],
  ['time-tracking-dashboard-main', 'Time tracking dashboard'], ['product-preview-card-component-main', 'Product card'], ['meet-landing-page', 'Meet landing page'],
  ['newsletter-sign-up-with-success-message-main', 'Newsletter sign-up'], ['four-card-feature-section-master', 'Four card section'], ['article-preview-component-master', 'Article preview'],
];
export function Challenges() {
  return (
    <ul className="eleven">{challenges.map(([folder, title]) => (
      <li key={folder}><a href={`https://hshs-dev.github.io/frontend-mentors-challenges-gallery/${folder}/`}><img src={`/work/challenges/${folder}.webp`} alt="" width={640} height={420} loading="lazy" /><span>{title}</span></a></li>
    ))}</ul>
  );
}
