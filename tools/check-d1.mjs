// A stand-in for Cloudflare's database D1 in Node, for tools/check-accounts.mjs. Both are SQLite.
import { DatabaseSync } from 'node:sqlite';
export function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('pragma foreign_keys = on');
  const all = (text, given) => {
    // Node does not fill ?1, ?2 by their place as D1 does
    const order = [...text.matchAll(/\?(\d+)/g)].map(m => given[m[1] - 1]),
      [sql, v] = order.length ? [text.replace(/\?\d+/g, '?'), order] : [text, given];
    const s = db.prepare(sql),
      results = s.all(...v),
      { n, id } = db.prepare('select changes() n, last_insert_rowid() id').get();
    return { success: true, results, meta: { changes: n, last_row_id: id } };
  };
  const statement = (sql, v = []) => ({
    bind: (...w) => statement(sql, w),
    all: async () => all(sql, v),
    run: async () => all(sql, v),
    first: async () => all(sql, v).results[0] ?? null,
    now: () => all(sql, v),
  });
  return {
    prepare: sql => statement(sql),
    exec: async sql => {
      db.exec(sql);
    },
    batch: async list => {
      db.exec('begin');
      try {
        const r = list.map(s => s.now());
        db.exec('commit');
        return r;
      } catch (e) {
        db.exec('rollback');
        throw e;
      }
    },
  };
}
