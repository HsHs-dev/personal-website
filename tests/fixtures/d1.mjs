// Stands in for Cloudflare's D1 in the node tests: real SQLite, with D1's limit of 100 bound values a query,
// and a batch that happens as a whole or not at all. Like the real one it is a trip away: other requests get
// their turn before an answer comes, so code that looks first and writes after is caught at it.
import { DatabaseSync } from 'node:sqlite';

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const trip = () => new Promise((there) => { setTimeout(there, 1); });
  const prepare = (sql, values = []) => {
    const now = () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } });
    return {
      now,
      bind: (...next) => {
        if (next.length > 100) throw new Error('D1_ERROR: too many SQL variables');
        return prepare(sql, next);
      },
      first: async () => { await trip(); return db.prepare(sql).get(...values) ?? null; },
      all: async () => { await trip(); return { results: db.prepare(sql).all(...values) }; },
      run: async () => { await trip(); return now(); },
    };
  };
  const batch = async (statements) => {
    await trip();
    db.exec('BEGIN');
    try {
      const done = statements.map((statement) => statement.now());
      db.exec('COMMIT');
      return done;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  return { prepare, batch, exec: (sql) => db.exec(sql) };
}
