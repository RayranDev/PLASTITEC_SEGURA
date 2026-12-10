import { readFileSync } from 'node:fs';
import { validateContent } from '../services/content-schema.js';
import { transaction } from './database.js';

/** Loads the initial content only when the database has none. Returns true if it did. */
export function seedContentIfEmpty(db, seedFile, now = Date.now()) {
  return transaction(db, () => {
    if (db.prepare('SELECT 1 FROM content_versions LIMIT 1').get()) return false;
    const document = validateContent(JSON.parse(readFileSync(seedFile, 'utf8')));
    db.prepare('INSERT INTO content_versions (document, created_at, created_by) VALUES (?, ?, ?)')
      .run(JSON.stringify(document), now, 'seed');
    return true;
  });
}
