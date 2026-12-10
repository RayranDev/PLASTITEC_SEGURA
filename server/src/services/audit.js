const MAX_ROWS = 20_000;

export function createAuditLog(db, { now }) {
  return {
    record({ username = null, ip = null, action, detail = null }) {
      const { lastInsertRowid } = db.prepare('INSERT INTO audit_log (at, username, ip, action, detail) VALUES (?, ?, ?, ?, ?)')
        .run(now(), username, ip, action, detail === null ? null : String(detail).slice(0, 300));
      db.prepare('DELETE FROM audit_log WHERE id <= ?').run(Number(lastInsertRowid) - MAX_ROWS);
    },
    list(limit = 200) {
      return db.prepare('SELECT at, username, ip, action, detail FROM audit_log ORDER BY id DESC LIMIT ?').all(limit);
    },
  };
}
