import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PASSWORD, startServer } from './helpers.js';

const read = async (client) => (await client.get('/api/admin/content')).data;
const save = (client, rev, content, options) => client.post('/api/admin/content', { json: { rev, content }, ...options });

test('state-changing requests need a CSRF token and the right Origin', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const { rev, content } = await read(admin);
  content.poli.greeting = 'Hola';

  const cases = [
    [{ 'x-csrf-token': null }, 'csrf'],
    [{ 'x-csrf-token': 'a'.repeat(64) }, 'csrf'],
    [{ origin: null }, 'origin'],
    [{ origin: 'https://evil.example' }, 'origin'],
  ];
  for (const [headers, code] of cases) {
    const response = await save(admin, rev, content, { headers });
    assert.equal(response.status, 403);
    assert.equal(response.data.error.code, code);
  }
  assert.equal((await admin.post('/api/logout', { headers: { 'x-csrf-token': null } })).status, 403);
  assert.equal((await app.client().login('admin.user', PASSWORD, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await save(admin, rev, content)).status, 200);
});

test('PUBLIC_ORIGIN replaces the Host comparison', async (t) => {
  const app = await startServer(t, { env: { PUBLIC_ORIGIN: 'https://seguridad.example.local/' } });
  await app.users.create({ username: 'ana', role: 'admin', password: PASSWORD });
  const ok = await app.client().login('ana', PASSWORD, { headers: { origin: 'https://seguridad.example.local' } });
  assert.equal(ok.status, 200);
  assert.equal((await app.client().login('ana', PASSWORD)).status, 403);
});

test('panel routes reject visitors', async (t) => {
  const app = await startServer(t);
  const visitor = app.client();
  for (const url of ['/api/admin/content', '/api/admin/users', '/api/admin/audit', '/api/admin/versions', '/api/admin/inbox']) {
    assert.equal((await visitor.get(url)).status, 401, url);
  }
  assert.equal((await visitor.post('/api/admin/content', { json: {} })).status, 401);
  assert.equal((await visitor.post('/api/admin/uploads', { body: 'x' })).status, 401);
});

test('editors manage content but not admin-only keys, users or logs', async (t) => {
  const app = await startServer(t);
  const editor = await app.signedIn('editor');
  const { rev, content } = await read(editor);

  const forbidden = [
    (c) => { c.report.email = 'atacante@example.com'; },
    (c) => { c.campaign = 'teaser'; },
    (c) => { c.campaignPrev = 'normal'; },
    (c) => { c.palette = 'amber'; },
    (c) => { c.season = 'navidad'; },
  ];
  for (const change of forbidden) {
    const copy = structuredClone(content);
    change(copy);
    assert.equal((await save(editor, rev, copy)).status, 403);
  }
  content.news[0].title = 'Título editado por un editor';
  assert.equal((await save(editor, rev, content)).status, 200);

  for (const url of ['/api/admin/users', '/api/admin/audit', '/api/admin/versions', '/api/admin/versions/1']) {
    assert.equal((await editor.get(url)).status, 403, url);
  }
  const create = await editor.post('/api/admin/users', { json: { username: 'intruso', role: 'admin', password: PASSWORD } });
  assert.equal(create.status, 403);
});

test('administrators manage users and cannot remove the last administrator', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const created = await admin.post('/api/admin/users', { json: { username: 'beto', role: 'editor', password: PASSWORD } });
  assert.equal(created.status, 200);
  assert.equal((await admin.post('/api/admin/users', { json: { username: 'beto', role: 'editor', password: PASSWORD } })).status, 409);
  assert.equal((await admin.post('/api/admin/users', { json: { username: 'caro', role: 'editor', password: 'corta' } })).status, 400);

  const editor = await app.signedIn('editor', 'beto');
  const status = (id, disabled) => admin.post(`/api/admin/users/${id}/status`, { json: { disabled } });
  assert.equal((await status(created.data.id, true)).status, 200);
  assert.equal((await editor.get('/api/admin/content')).status, 401, 'disabling closes sessions');

  assert.equal((await status(created.data.id, false)).status, 200);
  const reset = await admin.post(`/api/admin/users/${created.data.id}/password`, { json: { password: 'a-brand-new-secret' } });
  assert.equal(reset.status, 200);
  assert.equal((await app.client().login('beto', 'a-brand-new-secret')).status, 200);

  const self = app.users.byName('admin.user').id;
  const response = await status(self, true);
  assert.equal(response.status, 409);
  assert.equal(response.data.error.code, 'last_admin');
  assert.throws(() => app.users.setRole(self, 'editor'), /administrador activo/);

  const log = (await admin.get('/api/admin/audit')).data.items;
  for (const action of ['login', 'user.create', 'user.disable', 'user.enable', 'user.password']) {
    assert.ok(log.some((entry) => entry.action === action), action);
  }
});

test('responses carry security headers and never leak internals', async (t) => {
  const app = await startServer(t);
  const page = await app.client().get('/');
  const policy = page.headers.get('content-security-policy');
  assert.match(policy, /script-src 'self'(;|$)/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');

  const admin = await app.signedIn('admin');
  const huge = await admin.post('/api/login', { json: { username: 'a'.repeat(10_000), password: 'x' } });
  assert.equal(huge.status, 413);
  app.db.exec('DROP TABLE audit_log');
  const broken = await admin.get('/api/admin/audit');
  assert.equal(broken.status, 500);
  assert.deepEqual(Object.keys(broken.data.error), ['code', 'message']);
  assert.doesNotMatch(broken.data.error.message, /sqlite|audit_log|at /i);
  assert.match(app.errors.join(), /audit_log/, 'the detail goes to the server log only');
});
