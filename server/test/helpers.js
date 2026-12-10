// Starts the real application on a throw-away data folder and offers a small cookie-aware client.
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { seedContentIfEmpty } from '../src/db/seed.js';
import { createServices } from '../src/services/index.js';

export const PASSWORD = 'correct-horse-battery';

export function tempConfig(env = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ps-test-'));
  const config = loadConfig({ DATA_DIR: dir, COOKIE_SECURE: 'false', PORT: '0', ...env });
  return { dir, config, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

export async function startServer(t, { env, fetchImpl } = {}) {
  const { config, cleanup } = tempConfig(env);
  const db = openDatabase(config);
  seedContentIfEmpty(db, config.seedFile);
  const clock = { offset: 0 };
  const now = () => Date.now() + clock.offset;
  const errors = [];
  const server = createApp({ db, config, now, fetchImpl, log: { log() {}, error: (message) => errors.push(message) } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
    cleanup();
  });

  const { users } = createServices({ db, config, now });
  const client = () => createClient(origin);

  return {
    origin,
    config,
    db,
    clock,
    errors,
    users,
    client,
    /** Creates a user with the given role and returns a signed-in client. */
    async signedIn(role = 'admin', username = `${role}.user`) {
      if (!users.byName(username)) await users.create({ username, role, password: PASSWORD });
      const c = client();
      const response = await c.login(username, PASSWORD);
      if (response.status !== 200) throw new Error(`login failed: ${response.status}`);
      return c;
    },
  };
}

function createClient(origin) {
  const state = { cookie: '', csrf: '' };

  async function request(method, url, { json, body, headers = {} } = {}) {
    const sent = {
      ...(state.cookie && { cookie: state.cookie }),
      ...(method !== 'GET' && { origin }),
      ...(method !== 'GET' && state.csrf && { 'x-csrf-token': state.csrf }),
      ...(json !== undefined && { 'content-type': 'application/json' }),
      ...headers,
    };
    for (const key of Object.keys(sent)) if (sent[key] === null) delete sent[key];
    const response = await fetch(origin + url, { method, headers: sent, body: json !== undefined ? JSON.stringify(json) : body });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) state.cookie = setCookie.split(';')[0];
    const bytes = Buffer.from(await response.arrayBuffer());
    const isJson = response.headers.get('content-type')?.includes('json');
    return { status: response.status, headers: response.headers, data: isJson ? JSON.parse(bytes.toString('utf8')) : bytes };
  }

  return {
    state,
    get: (url, options) => request('GET', url, options),
    post: (url, options) => request('POST', url, options),
    async login(username, password, options = {}) {
      const response = await request('POST', '/api/login', { json: { username, password }, ...options });
      if (response.status === 200) state.csrf = response.data.csrf;
      return response;
    },
  };
}
