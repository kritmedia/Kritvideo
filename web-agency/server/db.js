// SQLite storage for leads (Node's built-in driver, Node >= 22.5).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'];

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS leads (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      name         TEXT    NOT NULL,
      email        TEXT    NOT NULL,
      company      TEXT    NOT NULL DEFAULT '',
      project_type TEXT    NOT NULL DEFAULT '',
      budget       TEXT    NOT NULL DEFAULT '',
      message      TEXT    NOT NULL DEFAULT '',
      status       TEXT    NOT NULL DEFAULT 'new',
      notes        TEXT    NOT NULL DEFAULT '',
      ip           TEXT    NOT NULL DEFAULT '',
      user_agent   TEXT    NOT NULL DEFAULT '',
      referrer     TEXT    NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS leads_created ON leads (created_at DESC);
    CREATE INDEX IF NOT EXISTS leads_status  ON leads (status);
  `);

  const insertStmt = db.prepare(`
    INSERT INTO leads (name, email, company, project_type, budget, message, ip, user_agent, referrer)
    VALUES (:name, :email, :company, :project_type, :budget, :message, :ip, :user_agent, :referrer)
  `);
  const getStmt = db.prepare('SELECT * FROM leads WHERE id = ?');

  function where({ q = '', status = '' }) {
    const clauses = [], params = {};
    if (status && STATUSES.includes(status)) { clauses.push('status = :status'); params.status = status; }
    if (q) {
      clauses.push(`(name LIKE :q ESCAPE '\\' OR email LIKE :q ESCAPE '\\' OR company LIKE :q ESCAPE '\\' OR message LIKE :q ESCAPE '\\')`);
      params.q = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    }
    return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
  }

  return {
    insert(lead) {
      const r = insertStmt.run(lead);
      return getStmt.get(Number(r.lastInsertRowid));
    },
    get(id) { return getStmt.get(id); },
    list({ q, status, limit = 25, offset = 0 } = {}) {
      const w = where({ q, status });
      const rows = db.prepare(`SELECT * FROM leads ${w.sql} ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset`)
        .all({ ...w.params, limit, offset });
      const { n } = db.prepare(`SELECT COUNT(*) AS n FROM leads ${w.sql}`).get(w.params);
      return { rows, total: n };
    },
    all({ q, status } = {}) {
      const w = where({ q, status });
      return db.prepare(`SELECT * FROM leads ${w.sql} ORDER BY created_at DESC, id DESC`).all(w.params);
    },
    update(id, { status, notes }) {
      const sets = [], params = { id };
      if (status !== undefined) { sets.push('status = :status'); params.status = status; }
      if (notes !== undefined) { sets.push('notes = :notes'); params.notes = notes; }
      if (!sets.length) return getStmt.get(id);
      sets.push(`updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`);
      db.prepare(`UPDATE leads SET ${sets.join(', ')} WHERE id = :id`).run(params);
      return getStmt.get(id);
    },
    remove(id) { return db.prepare('DELETE FROM leads WHERE id = ?').run(id).changes > 0; },
    stats() {
      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      for (const r of db.prepare('SELECT status, COUNT(*) AS n FROM leads GROUP BY status').all()) byStatus[r.status] = r.n;
      const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
      const { n: last7 } = db.prepare(`SELECT COUNT(*) AS n FROM leads WHERE created_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')`).get();
      return { total, last7, byStatus };
    },
    close() { db.close(); },
  };
}
