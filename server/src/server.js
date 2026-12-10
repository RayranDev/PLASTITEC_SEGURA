// Service entry point. Listens on the loopback interface only: IIS is the public face.
import { createApp } from './app.js';
import { loadConfig, loadEnvFile } from './config.js';
import { openDatabase } from './db/database.js';
import { seedContentIfEmpty } from './db/seed.js';

const HOST = '127.0.0.1';

loadEnvFile();
const config = loadConfig();
const db = openDatabase(config);
if (seedContentIfEmpty(db, config.seedFile)) console.log('Base de datos inicializada con el contenido base.');

const server = createApp({ db, config });
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `El puerto ${config.port} ya está en uso.` : error.stack);
  process.exit(1);
});
server.listen(config.port, HOST, () => {
  console.log(`Plastitec Segura escuchando en http://${HOST}:${config.port}`);
  console.log(`Datos en ${config.dataDir}`);
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) {
    console.log('Aún no hay usuarios: crea el primer administrador con "node server/scripts/create-user.js".');
  }
  if (!config.publicOrigins.length) console.log('Aviso: PUBLIC_ORIGIN no está definido; detrás de IIS debes configurarlo.');
  if (!config.cookieSecure) console.log('Aviso: COOKIE_SECURE=false. Úsalo solo para pruebas locales por HTTP.');
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeAllConnections();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
