// Versioned content store with optimistic concurrency.
import { transaction } from '../db/database.js';
import { HttpError } from '../http/errors.js';
import { validateContent } from './content-schema.js';

/** Keys only an administrator may change: front-page mode, appearance and reporting channel. */
export const ADMIN_KEYS = ['campaign', 'campaignPrev', 'season', 'seasonV', 'palette', 'report'];

const DAY_MS = 86_400_000;
const DAILY_HISTORY_DAYS = 30;

export function createContentStore(db, { historyLimit, now }) {
  const latest = () => db.prepare('SELECT rev, document, created_at, created_by FROM content_versions ORDER BY rev DESC LIMIT 1').get();
  const current = () => {
    const row = latest();
    return { rev: row.rev, content: JSON.parse(row.document) };
  };

  // Kept: the newest versions, the newest ones saved by administrators and the last one of each recent day.
  // Without the last two groups, a burst of trivial saves could erase everything worth restoring.
  function trimHistory() {
    db.prepare(`DELETE FROM content_versions WHERE rev NOT IN (
      SELECT rev FROM (SELECT rev FROM content_versions ORDER BY rev DESC LIMIT ?)
      UNION
      SELECT rev FROM (SELECT v.rev FROM content_versions v JOIN users u ON u.username = v.created_by
        WHERE u.role = 'admin' ORDER BY v.rev DESC LIMIT ?)
      UNION
      SELECT MAX(rev) FROM content_versions WHERE created_at >= ? GROUP BY created_at / ${DAY_MS}
    )`).run(historyLimit + 1, historyLimit, now() - DAILY_HISTORY_DAYS * DAY_MS);
  }

  return {
    current,

    save({ rev, content, user }) {
      const next = validateContent(content);
      return transaction(db, () => {
        const live = current();
        if (rev !== live.rev) {
          throw new HttpError(409, 'stale', 'Otra persona guardó cambios antes. Recarga la página y vuelve a aplicar el tuyo.');
        }
        const changed = Object.keys(next).filter((key) => JSON.stringify(next[key]) !== JSON.stringify(live.content[key]));
        if (user.role !== 'admin' && changed.some((key) => ADMIN_KEYS.includes(key))) {
          throw new HttpError(403, 'forbidden', 'Tu rol de editor no permite cambiar la portada, la apariencia ni el canal de reporte.');
        }
        if (!changed.length) return { rev: live.rev, changed };

        // Discarding inbox headlines is panel state: it replaces the live version and keeps its authorship.
        const bookkeeping = changed.every((key) => key === 'inboxSkip');
        const replaced = bookkeeping ? latest() : null;
        const { lastInsertRowid } = db.prepare('INSERT INTO content_versions (document, created_at, created_by) VALUES (?, ?, ?)')
          .run(JSON.stringify(next), replaced?.created_at ?? now(), replaced?.created_by ?? user.username);
        if (replaced) db.prepare('DELETE FROM content_versions WHERE rev = ?').run(replaced.rev);
        trimHistory();
        return { rev: Number(lastInsertRowid), changed };
      });
    },

    versions() {
      return db.prepare('SELECT rev, created_at AS createdAt, created_by AS createdBy FROM content_versions ORDER BY rev DESC').all();
    },

    version(rev) {
      const row = db.prepare('SELECT rev, document FROM content_versions WHERE rev = ?').get(rev);
      if (!row) throw new HttpError(404, 'not_found', 'Esa versión ya no existe.');
      return { rev: row.rev, content: JSON.parse(row.document) };
    },
  };
}
