// Backs up the database and uploaded images to BACKUP_DIR, keeping the last BACKUP_KEEP copies.
import { loadConfig, loadEnvFile } from '../src/config.js';
import { runBackup } from '../src/services/backup.js';

loadEnvFile();
try {
  console.log(`${new Date().toISOString()} Copia creada: ${runBackup(loadConfig())}`);
} catch (error) {
  console.error(`${new Date().toISOString()} La copia de seguridad falló: ${error.message}`);
  process.exit(1);
}
