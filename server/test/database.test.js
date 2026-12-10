import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import vm from 'node:vm';
import { ROOT_DIR } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { seedContentIfEmpty } from '../src/db/seed.js';
import { runBackup } from '../src/services/backup.js';
import { tempConfig } from './helpers.js';

// Counts produced by the original single-file front end (seed + migrate) at commit 4f488fe.
const ORIGINAL = {
  news: 30, guides: 21, routes: 7, questions: 65, workshopQuestions: 24, reviewQuestions: 41,
  areas: 8, tips: 18, sgsiSections: 12, images: 21,
};
// The seed adds two guides: reporting practices (32) and assertive communication (33).
const EXPECTED = { ...ORIGINAL, news: 32, guides: 23 };

function countContent(content) {
  const questions = content.routes.flatMap((r) => r.qs);
  return {
    news: content.news.length,
    guides: content.news.filter((n) => n.cat === 'Guía' || n.cat === 'Consejo').length,
    routes: content.routes.length,
    questions: questions.length,
    workshopQuestions: questions.filter((q) => q.kind === 'taller').length,
    reviewQuestions: questions.filter((q) => q.kind === 'prueba').length,
    areas: content.areas.length,
    tips: content.poli.tips.length,
    sgsiSections: content.sgsi.sections.length,
    images: content.images.length,
  };
}

const liveContent = (db) => JSON.parse(db.prepare('SELECT document FROM content_versions ORDER BY rev DESC LIMIT 1').get().document);

test('the seeded database holds all the front-end content', (t) => {
  const { config, cleanup } = tempConfig();
  const db = openDatabase(config);
  t.after(() => { db.close(); cleanup(); });
  assert.equal(seedContentIfEmpty(db, config.seedFile), true);
  assert.equal(seedContentIfEmpty(db, config.seedFile), false, 'seeding twice changes nothing');
  const content = liveContent(db);
  assert.deepEqual(countContent(content), EXPECTED);
  assert.equal(content.report.email, 'Soporte.ti@plastitec.co');
  assert.equal(content.campaign, 'normal');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0, 'the seed has no users');
  for (const image of content.images) {
    assert.ok(existsSync(path.join(ROOT_DIR, 'public/assets', image.file)), image.file);
  }
});

test('counts match the original front end, when its commit is available', (t) => {
  let html;
  try {
    html = execFileSync('git', ['show', '4f488fe:mockups/plastitec-segura.html'], { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 4e6 }).toString('utf8');
  } catch {
    t.skip('the original front end is not in this clone');
    return;
  }
  const code = html.replace(/\r\n/g, '\n');
  const source = code.slice(code.indexOf('const KEY='), code.indexOf('const load=()=>'));
  const original = JSON.parse(vm.runInNewContext(`${source};JSON.stringify(migrate(seed()))`, {}));
  assert.deepEqual(countContent(original), ORIGINAL);
});

test('init-db is idempotent and only replaces the database with --force, after a backup', (t) => {
  const { dir, config, cleanup } = tempConfig();
  t.after(cleanup);
  const run = (...args) => execFileSync(process.execPath, [path.join(ROOT_DIR, 'server/scripts/init-db.js'), ...args], {
    env: { ...process.env, DATA_DIR: dir, BACKUP_DIR: path.join(dir, 'backups') },
  }).toString('utf8');
  const withDb = (work) => {
    const db = new DatabaseSync(config.dbFile);
    try {
      return work(db);
    } finally {
      db.close();
    }
  };

  assert.match(run(), /creada/);
  withDb((db) => db.exec("INSERT INTO audit_log (at, action) VALUES (1, 'marker')"));
  assert.match(run(), /no se modificó/);
  assert.equal(withDb((db) => db.prepare('SELECT COUNT(*) AS n FROM audit_log').get().n), 1);

  assert.match(run('--force'), /creada/);
  assert.equal(withDb((db) => db.prepare('SELECT COUNT(*) AS n FROM audit_log').get().n), 0);
  const [backup] = readdirSync(config.backupDir).filter((name) => name.startsWith('pre-force-'));
  const copy = new DatabaseSync(path.join(config.backupDir, backup, 'plastitec.db'), { readOnly: true });
  assert.equal(copy.prepare('SELECT action FROM audit_log').get().action, 'marker');
  copy.close();
});

test('backups are consistent copies with retention', (t) => {
  const { config, cleanup } = tempConfig({ BACKUP_KEEP: '2' });
  const db = openDatabase(config);
  t.after(() => { db.close(); cleanup(); });
  seedContentIfEmpty(db, config.seedFile);
  const targets = [1, 2, 3].map((day) => runBackup(config, { date: new Date(`2026-01-0${day}T03:00:00Z`) }));
  assert.deepEqual(readdirSync(config.backupDir).sort(), ['backup-20260102-030000', 'backup-20260103-030000']);
  const copy = new DatabaseSync(path.join(targets[2], 'plastitec.db'), { readOnly: true });
  assert.deepEqual(countContent(liveContent(copy)), EXPECTED);
  copy.close();
  assert.ok(readFileSync(path.join(targets[2], 'plastitec.db')).subarray(0, 15).toString() === 'SQLite format 3');
});
