// Creates the database and loads the base content. Never replaces an existing database unless --force.
import { existsSync, rmSync } from 'node:fs';
import { loadConfig, loadEnvFile } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { seedContentIfEmpty } from '../src/db/seed.js';
import { runBackup } from '../src/services/backup.js';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--force')) {
  console.error('Uso: node server/scripts/init-db.js [--force]');
  process.exit(2);
}

loadEnvFile();
const config = loadConfig();

if (args.includes('--force') && existsSync(config.dbFile)) {
  const target = runBackup(config, { prefix: 'pre-force' });
  console.log(`Copia de seguridad previa: ${target}`);
  try {
    rmSync(config.dbFile);
  } catch (error) {
    console.error(`No se pudo reemplazar la base (${error.code}). Detén el servicio e inténtalo de nuevo.`);
    process.exit(1);
  }
  rmSync(`${config.dbFile}-wal`, { force: true });
  rmSync(`${config.dbFile}-shm`, { force: true });
}

const db = openDatabase(config);
const seeded = seedContentIfEmpty(db, config.seedFile);
const { document } = db.prepare('SELECT document FROM content_versions ORDER BY rev DESC LIMIT 1').get();
db.close();

const content = JSON.parse(document);
const questions = content.routes.reduce((total, route) => total + route.qs.length, 0);
console.log(seeded ? 'Base de datos creada con el contenido base.' : 'La base de datos ya tiene contenido: no se modificó.');
console.log(`Ubicación: ${config.dbFile}`);
console.log(`Contenido: ${content.news.length} noticias y guías, ${content.routes.length} rutas, ${questions} preguntas, `
  + `${content.areas.length} áreas, ${content.poli.tips.length} frases de Poli, ${content.sgsi.sections.length} secciones del SGSI, `
  + `${content.images.length} imágenes.`);
