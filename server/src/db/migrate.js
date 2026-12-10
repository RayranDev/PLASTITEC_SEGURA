// Applies server/db/migrations/NNN_name.sql files in order; the applied number is kept in PRAGMA user_version.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export function migrate(db, migrationsDir) {
  const files = readdirSync(migrationsDir).filter((name) => /^\d{3}_[\w-]+\.sql$/.test(name)).sort();
  for (const name of files) {
    const version = Number(name.slice(0, 3));
    db.exec('BEGIN IMMEDIATE');
    try {
      if (db.prepare('PRAGMA user_version').get().user_version < version) {
        db.exec(readFileSync(path.join(migrationsDir, name), 'utf8'));
        db.exec(`PRAGMA user_version = ${version}`);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(`Migration ${name} failed: ${error.message}`);
    }
  }
}
