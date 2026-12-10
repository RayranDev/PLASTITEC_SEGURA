import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT_DIR } from '../src/config.js';
import { startServer } from './helpers.js';

const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');

/** Sends the path exactly as written (fetch would normalize "..") and returns the status. */
const rawStatus = (origin, rawPath) => new Promise((resolve, reject) => {
  const { hostname, port } = new URL(origin);
  http.get({ hostname, port, path: rawPath }, (res) => {
    res.resume();
    resolve(res.statusCode);
  }).on('error', reject);
});

test('only the portal files are served', async (t) => {
  const app = await startServer(t);
  const allowed = {
    '/': 'text/html', '/index.html': 'text/html', '/css/styles.css': 'text/css',
    '/js/main.js': 'text/javascript', '/js/views/home.js': 'text/javascript', '/assets/poli-transparente.png': 'image/png',
  };
  for (const [url, type] of Object.entries(allowed)) {
    const response = await app.client().get(url);
    assert.equal(response.status, 200, url);
    assert.ok(response.headers.get('content-type').startsWith(type), url);
  }
  const denied = [
    '/package.json', '/.env', '/.env.example', '/.git/config', '/server/src/server.js', '/server/db/seed/content.json',
    '/data/plastitec.db', '/plastitec.db', '/deploy/web.config', '/mockups/vercel.json', '/js/', '/assets/',
    '/../server/src/config.js', '/js/../../server/src/config.js', '/%2e%2e/package.json',
    '/assets/..%2f..%2fpackage.json', '/assets/..\\..\\package.json', '/js/%2e%2e/%2e%2e/package.json',
    '/uploads/../plastitec.db', '/uploads/..%2fplastitec.db', '//server/src/config.js',
  ];
  for (const url of denied) assert.equal(await rawStatus(app.origin, url), 404, url);
  assert.equal((await app.client().post('/index.html', { body: 'x' })).status, 405);
});

test('every front-end import points to a servable file', () => {
  const jsDir = path.join(ROOT_DIR, 'public/js');
  const files = readdirSync(jsDir, { recursive: true }).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 20);
  for (const file of files) {
    const source = readFileSync(path.join(jsDir, file), 'utf8');
    for (const [, names, target] of source.matchAll(/^import\{([^}]*)\}from'([^']+)';/gm)) {
      const resolved = path.resolve(path.dirname(path.join(jsDir, file)), target);
      assert.ok(existsSync(resolved), `${file} -> ${target}`);
      const module = readFileSync(resolved, 'utf8');
      for (const name of names.split(',')) {
        const escaped = name.replace(/\$/g, '\\$');
        const declared = new RegExp(`^export (async function|function|const|let|class) ${escaped}(?![\\w$])|^export\\{[^}]*(?<![\\w$])${escaped}(?![\\w$])`, 'm');
        assert.match(module, declared, `${file} imports ${name} from ${target}`);
      }
    }
  }
  assert.doesNotMatch(readFileSync(path.join(ROOT_DIR, 'public/index.html'), 'utf8'), /<script>|\son\w+=/);
});

test('uploads accept real images only and are served safely', async (t) => {
  const app = await startServer(t, { env: { MAX_UPLOAD_MB: '1' } });
  const editor = await app.signedIn('editor');
  const upload = (body, type = 'image/png') => editor.post('/api/admin/uploads', { body, headers: { 'content-type': type } });

  const svg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>';
  assert.equal((await upload(svg, 'image/svg+xml')).status, 415);
  assert.equal((await upload('<script>alert(1)</script>')).status, 415, 'the declared type is ignored');
  assert.equal((await upload(Buffer.alloc(0))).status, 415);
  assert.equal((await upload(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]))).status, 413);
  assert.equal((await editor.post('/api/admin/uploads', { body: PNG, headers: { 'x-csrf-token': null } })).status, 403);

  const ok = await upload(PNG, 'text/plain');
  assert.equal(ok.status, 200);
  assert.match(ok.data.file, /^uploads\/[a-f0-9]{32}\.png$/);
  const served = await app.client().get(`/${ok.data.file}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
  assert.match(served.headers.get('content-security-policy'), /sandbox/);
  assert.deepEqual(served.data, PNG);
});
