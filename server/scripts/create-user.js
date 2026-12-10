// Creates a panel user (or resets one with --reset). There are no default credentials.
// The password is typed at a hidden prompt, or taken from PS_USER_PASSWORD for unattended runs.
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { loadConfig, loadEnvFile } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { seedContentIfEmpty } from '../src/db/seed.js';
import { createServices } from '../src/services/index.js';
import { normalizeUsername } from '../src/services/users.js';

const USAGE = 'Uso: node server/scripts/create-user.js [--username NOMBRE] [--role admin|editor] [--reset]';

function readHidden(prompt) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('No hay una consola interactiva: define la variable PS_USER_PASSWORD.');
  return new Promise((resolve) => {
    let value = '';
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') process.exit(130);
        if (char === '\b' || char === '\u007f') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    stdin.on('data', onData);
  });
}

async function askUsername() {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question('Usuario: ');
  prompt.close();
  return answer;
}

async function askPassword() {
  if (process.env.PS_USER_PASSWORD) return process.env.PS_USER_PASSWORD;
  const password = await readHidden('Contraseña (mínimo 12 caracteres, no se muestra): ');
  if (password !== (await readHidden('Repite la contraseña: '))) throw new Error('Las contraseñas no coinciden.');
  return password;
}

async function main() {
  const { values } = parseArgs({
    options: { username: { type: 'string' }, role: { type: 'string' }, reset: { type: 'boolean', default: false } },
  });
  loadEnvFile();
  const config = loadConfig();
  const db = openDatabase(config);
  try {
    seedContentIfEmpty(db, config.seedFile);
    const { users, sessions, audit } = createServices({ db, config });
    const username = normalizeUsername(values.username ?? (await askUsername()));
    const existing = users.byName(username);
    if (existing && !values.reset) throw new Error('Ese usuario ya existe. Usa --reset para cambiar su contraseña.');
    if (!existing && values.reset) throw new Error('Ese usuario no existe.');

    const password = await askPassword();
    if (existing) {
      await users.setPassword(existing.id, password);
      if (values.role) users.setRole(existing.id, values.role);
      users.setDisabled(existing.id, false);
      sessions.destroyForUser(existing.id);
      audit.record({ username: 'consola', action: 'user.password', detail: username });
      console.log(`Contraseña restablecida para "${username}". La cuenta queda habilitada.`);
    } else {
      const created = await users.create({ username, role: values.role ?? 'admin', password });
      audit.record({ username: 'consola', action: 'user.create', detail: `${created.username} (${created.role})` });
      console.log(`Usuario "${created.username}" creado con rol ${created.role}.`);
    }
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  if (error.code?.startsWith('ERR_PARSE_ARGS')) console.error(USAGE);
  process.exit(1);
});
