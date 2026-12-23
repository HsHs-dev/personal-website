// Stands in for Cloudflare's D1 in the node tests: real SQLite, with D1's limit of 100 bound values a query,
// and a batch that happens as a whole or not at all.
import { DatabaseSync } from 'node:sqlite';

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const prepare = (sql, values = []) => ({
    bind: (...next) => {
      if (next.length > 100) throw new Error('D1_ERROR: too many SQL variables');
      return prepare(sql, next);
    },
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  const batch = async (statements) => {
    db.exec('BEGIN');
    try {
      const done = [];
      for (const statement of statements) done.push(await statement.run());
      db.exec('COMMIT');
      return done;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  return { prepare, batch, exec: (sql) => db.exec(sql) };
}
