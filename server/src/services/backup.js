// Consistent copy of the database (VACUUM INTO) plus the uploaded images, with retention.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// 2026-12-10T08:05:09.000Z -> 20261210-080509
const timestamp = (date) => date.toISOString().replace(/\D/g, '').slice(0, 14).replace(/^(\d{8})/, '$1-');

export function runBackup(config, { prefix = 'backup', date = new Date() } = {}) {
  if (!existsSync(config.dbFile)) throw new Error(`No existe la base de datos: ${config.dbFile}`);
  mkdirSync(config.backupDir, { recursive: true });
  let target = path.join(config.backupDir, `${prefix}-${timestamp(date)}`);
  for (let n = 2; existsSync(target); n += 1) target = path.join(config.backupDir, `${prefix}-${timestamp(date)}-${n}`);
  mkdirSync(target);

  const copy = path.join(target, 'plastitec.db');
  const source = new DatabaseSync(config.dbFile);
  try {
    source.exec('PRAGMA busy_timeout = 10000');
    source.prepare('VACUUM INTO ?').run(copy);
  } finally {
    source.close();
  }
  // Open sessions are not worth keeping: after a restore everyone signs in again.
  const backup = new DatabaseSync(copy);
  try {
    backup.exec('DELETE FROM sessions');
  } finally {
    backup.close();
  }
  if (existsSync(config.uploadsDir)) cpSync(config.uploadsDir, path.join(target, 'uploads'), { recursive: true });

  // Retention applies to regular backups only.
  const regular = readdirSync(config.backupDir).filter((name) => /^backup-\d{8}-\d{6}(-\d+)?$/.test(name)).sort();
  for (const name of regular.slice(0, -config.backupKeep)) {
    rmSync(path.join(config.backupDir, name), { recursive: true, force: true });
  }
  return target;
}
