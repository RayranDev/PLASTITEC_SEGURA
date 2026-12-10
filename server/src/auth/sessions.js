// Server-side sessions with idle and absolute expiry. The database only holds a hash of each token.
import { createHash, randomBytes } from 'node:crypto';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** The CSRF token is derived from the session token, which scripts cannot read (HttpOnly cookie). */
export const csrfTokenFor = (token) => sha256(`csrf:${token}`);

export function createSessionStore(db, { idleMs, maxMs, now }) {
  const remove = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const purge = db.prepare('DELETE FROM sessions WHERE last_seen_at < ? OR created_at < ?');

  return {
    create(userId) {
      const token = randomBytes(32).toString('base64url');
      const at = now();
      purge.run(at - idleMs, at - maxMs);
      db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, last_seen_at) VALUES (?, ?, ?, ?)')
        .run(sha256(token), userId, at, at);
      return token;
    },

    /** Returns the live session for a token and refreshes its idle timer, or null. */
    find(token) {
      if (!token) return null;
      const tokenHash = sha256(token);
      const row = db.prepare(`SELECT s.created_at, s.last_seen_at, u.id, u.username, u.role, u.disabled
        FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).get(tokenHash);
      if (!row) return null;
      const at = now();
      if (row.disabled || at - row.last_seen_at > idleMs || at - row.created_at > maxMs) {
        remove.run(tokenHash);
        return null;
      }
      db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(at, tokenHash);
      return { token, tokenHash, user: { id: row.id, username: row.username, role: row.role } };
    },

    destroy(token) {
      if (token) remove.run(sha256(token));
    },

    destroyForUser(userId, keepTokenHash = '') {
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(userId, keepTokenHash);
    },
  };
}
