import { useEffect, useRef, useState } from 'react';
import { countryName, findStamp, smallPicture } from '../contact/stamps';
import type { Say } from './Admin';
import { ago, exactly, gmailLink, greeting, type Letter } from './desk';

type Act = (path: string, body: unknown) => Promise<boolean>;
type Filter = 'all' | 'new' | 'waiting';
const filters: [Filter, string, (l: Letter) => boolean][] = [['all', 'All', () => true], ['new', 'New', (l) => !l.seen], ['waiting', 'To answer', (l) => !!l.email && !l.answered]];

/** Everything that came through the letterbox: the pile on one side, the letter being read on the other. */
export function Letters({ letters, canSend, act, say }: { letters: Letter[]; canSend: boolean; act: Act; say: Say }) {
  const [open, setOpen] = useState<string | null>(() => location.hash.slice(1) || null);
  const [filter, setFilter] = useState<Filter>('all');
  const [words, setWords] = useState('');
  const letter = letters.find((l) => l.id === open) ?? null;
  const find = words.trim().toLowerCase();
  const pile = letters.filter((l) => l.id === open || (filters.find(([id]) => id === filter)![2](l) && (!find || `${l.name} ${l.email ?? ''} ${l.message}`.toLowerCase().includes(find))));

  const read = (id: string | null) => { setOpen(id); history.replaceState(history.state, '', id ? '#' + id : location.pathname); };
  // Opened is read. (Once a letter: "mark as new" must not be undone by the very letter still being open.)
  const marked = useRef(new Set<string>());
  useEffect(() => {
    if (!letter || letter.seen || marked.current.has(letter.id)) return;
    marked.current.add(letter.id);
    void act('messages/' + letter.id, { action: 'seen' });
  }, [letter, act]);

  if (!letters.length) return <p className="desk-empty">Nothing in the letterbox yet. When somebody writes from the contact page, it lands here and in your email.</p>;
  return (
    <div className="post" data-reading={letter ? '' : undefined}>
      <div className="post-pile">
        <input type="search" className="desk-find" aria-label="Find a letter" placeholder="Find a letter" value={words} onChange={(e) => setWords(e.target.value)} />
        <div className="desk-filters" role="group" aria-label="Which letters">
          {filters.map(([id, name, keep]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name} <span>{letters.filter(keep).length}</span></button>)}
        </div>
        <ul>
          {pile.map((l) => (
            <li key={l.id}>
              <button type="button" aria-current={l.id === open || undefined} data-new={!l.seen || undefined} onClick={() => read(l.id)}>
                <strong><bdi>{l.name}</bdi></strong><time dateTime={new Date(l.created).toISOString()}>{ago(l.created)}</time>
                <span dir="auto">{l.message.replace(/\s+/g, ' ').slice(0, 90)}</span>
                {l.answered && <em>Answered</em>}
              </button>
            </li>
          ))}
        </ul>
        {!pile.length && <p className="desk-empty">No letter like that.</p>}
      </div>
      {letter ? <Reading key={letter.id} letter={letter} canSend={canSend} act={act} say={say} onClose={() => read(null)} /> : <p className="post-none">Pick a letter to read it.</p>}
    </div>
  );
}

function Reading({ letter, canSend, act, say, onClose }: { letter: Letter; canSend: boolean; act: Act; say: Say; onClose: () => void }) {
  const stamp = findStamp(letter.stamp);
  const draftKey = 'hds-answer-' + letter.id;
  const blank = greeting(letter);
  const [answer, setAnswer] = useState(() => { try { return sessionStorage.getItem(draftKey) ?? blank; } catch { return blank; } });
  const [step, setStep] = useState<'writing' | 'sending' | 'gmail'>('writing');
  const [again, setAgain] = useState(false);
  const [sure, setSure] = useState(false);
  const write = (text: string) => { setAnswer(text); try { if (text && text !== blank) sessionStorage.setItem(draftKey, text); else sessionStorage.removeItem(draftKey); } catch { /* it stays on screen */ } };
  // Only the greeting is there: the pen goes between it and the name.
  const place = (box: HTMLTextAreaElement) => { if (box.value === blank) { const at = blank.indexOf('\n\n') + 2; box.setSelectionRange(at, at); } };
  const keep = async (send: boolean) => {
    setStep('sending');
    if (await act('messages/' + letter.id, { action: 'answer', text: answer, send })) { write(blank); setAgain(false); say(send ? `Sent to ${letter.email}` : 'Marked as answered'); }
    setStep('writing');
  };
  return (
    <article className="letter-open">
      <button type="button" className="post-back" onClick={onClose}>All letters</button>
      <div className="letter-sheet">
        <header>
          <div>
            <h2><bdi>{letter.name}</bdi></h2>
            <p>{letter.email ? <a href={'mailto:' + letter.email}>{letter.email}</a> : 'No address left'}</p>
            <p><time dateTime={new Date(letter.created).toISOString()} title={exactly(letter.created)}>{ago(letter.created)}</time>{letter.country && `, from ${countryName(letter.country)}`}</p>
          </div>
          {stamp && <img src={smallPicture(stamp.id)} alt={`${stamp.name}, ${countryName(stamp.country)}, ${stamp.year}`} title={`${stamp.name}, ${countryName(stamp.country)}, ${stamp.year}`} />}
        </header>
        <p className="letter-words" dir="auto">{letter.message}</p>
      </div>
      {!letter.mailed && <p className="desk-hint">This one didn’t reach your email. It is only here.</p>}

      {letter.answered && !again ? (
        <div className="letter-answer">
          <p className="letter-answer-when">You answered {ago(letter.answered)}</p>
          <p className="letter-words" dir="auto">{letter.answer}</p>
          <button type="button" onClick={() => setAgain(true)}>Write again</button>
        </div>
      ) : letter.email ? (
        <form className="letter-answer" onSubmit={(event) => { event.preventDefault(); if (!answer.trim() || answer === blank) return; if (canSend) void keep(true); else { window.open(gmailLink(letter, answer.trim()), '_blank', 'noopener'); setStep('gmail'); } }}>
          <label htmlFor="answer">Answer {letter.name.split(' ')[0]}</label>
          <textarea id="answer" dir="auto" rows={7} placeholder="Write back…" value={answer} onFocus={(e) => place(e.currentTarget)} onClick={(e) => place(e.currentTarget)} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          {step === 'gmail' ? (
            <div className="letter-asked" role="group" aria-label="Did you send it?"><p>It’s waiting in Gmail. Did you send it?</p><button type="button" className="desk-main" onClick={() => void keep(false)}>Yes, it’s sent</button><button type="button" onClick={() => setStep('writing')}>Not yet</button></div>
          ) : (
            <div className="letter-asked"><button type="submit" className="desk-main" disabled={step === 'sending' || !answer.trim() || answer === blank}>{step === 'sending' ? 'One moment…' : canSend ? 'Send' : 'Send with Gmail'}</button><span>{canSend ? `Goes to ${letter.email}` : 'Opens Gmail with this written and addressed'}</span></div>
          )}
        </form>
      ) : <p className="desk-hint">{letter.name} left no address, so there is no way to write back.</p>}

      <footer>
        <button type="button" onClick={() => void act('messages/' + letter.id, { action: 'unseen' }).then((done) => { if (done) { say('Marked as new'); onClose(); } })}>Mark as new</button>
        {sure ? <span role="group" aria-label="Delete for good?">Delete for good? <button type="button" className="is-danger" onClick={() => void act('messages/' + letter.id, { action: 'delete' }).then((done) => { if (done) { say('Letter deleted'); onClose(); } })}>Yes, delete it</button><button type="button" onClick={() => setSure(false)}>Keep it</button></span>
          : <button type="button" onClick={() => setSure(true)}>Delete</button>}
      </footer>
    </article>
  );
}
