// Configuration from environment variables (optionally loaded from the .env file at the repository root).
import { existsSync } from 'node:fs';
import path from 'node:path';

export const ROOT_DIR = path.resolve(import.meta.dirname, '../..');

export function loadEnvFile(file = path.join(ROOT_DIR, '.env')) {
  if (existsSync(file)) process.loadEnvFile(file);
}

function isInside(child, parent) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function loadConfig(env = process.env) {
  const integer = (name, fallback, min, max) => {
    const raw = env[name];
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${name} must be an integer between ${min} and ${max}`);
    }
    return value;
  };
  const boolean = (name, fallback) => {
    const raw = (env[name] ?? '').toLowerCase();
    if (raw === '') return fallback;
    if (raw !== 'true' && raw !== 'false') throw new Error(`${name} must be "true" or "false"`);
    return raw === 'true';
  };

  const publicDir = path.join(ROOT_DIR, 'public');
  const dataDir = path.resolve(ROOT_DIR, env.DATA_DIR || 'data');
  const backupDir = path.resolve(ROOT_DIR, env.BACKUP_DIR || path.join(dataDir, 'backups'));
  for (const [name, dir] of [['DATA_DIR', dataDir], ['BACKUP_DIR', backupDir]]) {
    if (isInside(dir, publicDir)) throw new Error(`${name} must not be inside the public web folder`);
  }

  return {
    port: integer('PORT', 3080, 0, 65535),
    publicDir,
    dataDir,
    dbFile: path.join(dataDir, 'plastitec.db'),
    uploadsDir: path.join(dataDir, 'uploads'),
    migrationsDir: path.join(ROOT_DIR, 'server/db/migrations'),
    seedFile: path.join(ROOT_DIR, 'server/db/seed/content.json'),
    backupDir,
    backupKeep: integer('BACKUP_KEEP', 14, 1, 1000),
    publicOrigins: (env.PUBLIC_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/+$/, '').toLowerCase()).filter(Boolean),
    cookieSecure: boolean('COOKIE_SECURE', true),
    sessionIdleMs: integer('SESSION_IDLE_MINUTES', 30, 5, 1440) * 60_000,
    sessionMaxMs: integer('SESSION_MAX_HOURS', 8, 1, 168) * 3_600_000,
    maxUploadMb: integer('MAX_UPLOAD_MB', 4, 1, 20),
    historyLimit: integer('CONTENT_HISTORY', 50, 1, 1000),
  };
}
