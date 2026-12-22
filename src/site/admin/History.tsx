import { told, type LogEntry } from './desk';

const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** What has been done in here, newest first, a day at a time. */
export function History({ log }: { log: LogEntry[] }) {
  const days = new Map<string, LogEntry[]>();
  for (const entry of log) days.set(day(entry.at), [...(days.get(day(entry.at)) ?? []), entry]);
  return (
    <div className="diary">
      <p className="desk-hint">Everything you do in here is written down, and so is every page the guest book hides by itself after three reports.</p>
      {!log.length && <p className="desk-empty">Nothing yet.</p>}
      {[...days].map(([date, entries]) => (
        <section key={date}>
          <h2>{date}</h2>
          <ol>{entries.map((e) => <li key={e.id}><time dateTime={new Date(e.at).toISOString()}>{new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time><span dir="auto">{told(e)}</span></li>)}</ol>
        </section>
      ))}
    </div>
  );
}
