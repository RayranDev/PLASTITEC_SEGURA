import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginThrottle } from '../src/auth/throttle.js';
import { PASSWORD, startServer } from './helpers.js';

const MINUTE = 60_000;

test('a fresh database has no users and no default credentials', async (t) => {
  const app = await startServer(t);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
  const response = await app.client().login('admin', 'admin');
  assert.equal(response.status, 401);
});

test('login succeeds with a hardened cookie and a hashed session', async (t) => {
  const app = await startServer(t, { env: { COOKIE_SECURE: 'true' } });
  await app.users.create({ username: 'ana', role: 'admin', password: PASSWORD });
  const response = await app.client().login('ANA', PASSWORD);
  assert.equal(response.status, 200);
  assert.equal(response.data.user.role, 'admin');
  const cookie = response.headers.get('set-cookie');
  for (const attribute of ['__Host-ps_session=', 'HttpOnly', 'SameSite=Strict', 'Secure', 'Path=/']) {
    assert.ok(cookie.includes(attribute), attribute);
  }
  const token = cookie.split(';')[0].split('=')[1];
  const stored = app.db.prepare('SELECT token_hash FROM sessions').get().token_hash;
  assert.notEqual(stored, token);
  assert.match(app.db.prepare('SELECT password_hash AS h FROM users').get().h, /^scrypt\$32768\$8\$1\$/);
});

test('login failures are generic for unknown, wrong and disabled accounts', async (t) => {
  const app = await startServer(t);
  await app.signedIn('admin');
  const other = await app.users.create({ username: 'beto', role: 'editor', password: PASSWORD });
  app.users.setDisabled(other.id, true);
  const attempts = [['admin.user', 'wrong-password-123'], ['nobody', PASSWORD], ['beto', PASSWORD]];
  const messages = [];
  for (const [username, password] of attempts) {
    const response = await app.client().login(username, password);
    assert.equal(response.status, 401);
    messages.push(response.data.error.message);
  }
  assert.equal(new Set(messages).size, 1);
});

test('repeated failures lock the account for that address, then expire', async (t) => {
  const app = await startServer(t);
  await app.users.create({ username: 'ana', role: 'admin', password: PASSWORD });
  const from = (ip) => ({ headers: { 'x-forwarded-for': ip } });
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await app.client().login('ana', 'wrong-password-123', from('10.0.0.9:50111'))).status, 401);
  }
  const locked = await app.client().login('ana', PASSWORD, from('10.0.0.9:50999'));
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get('retry-after')) > 0);
  // Another person behind the same proxy is not affected.
  assert.equal((await app.client().login('ana', PASSWORD, from('10.0.0.20'))).status, 200);
  app.clock.offset = 16 * MINUTE;
  assert.equal((await app.client().login('ana', PASSWORD, from('10.0.0.9'))).status, 200);
});

test('forged X-Forwarded-For entries do not evade the lockout', async (t) => {
  const app = await startServer(t);
  await app.users.create({ username: 'ana', role: 'admin', password: PASSWORD });
  for (let i = 0; i < 5; i += 1) {
    // The proxy appends the real address last.
    await app.client().login('ana', 'wrong-password-123', { headers: { 'x-forwarded-for': `1.2.3.${i}, 10.0.0.9` } });
  }
  const response = await app.client().login('ana', PASSWORD, { headers: { 'x-forwarded-for': '9.9.9.9, 10.0.0.9' } });
  assert.equal(response.status, 429);
});

test('sessions expire when idle and at the absolute limit', async (t) => {
  const app = await startServer(t);
  const idle = await app.signedIn('admin');
  app.clock.offset = 31 * MINUTE;
  assert.equal((await idle.get('/api/admin/content')).status, 401);

  app.clock.offset = 0;
  const busy = await app.signedIn('admin');
  for (let minutes = 25; minutes <= 475; minutes += 25) {
    app.clock.offset = minutes * MINUTE;
    assert.equal((await busy.get('/api/admin/content')).status, 200, `at ${minutes} minutes`);
  }
  app.clock.offset = 481 * MINUTE;
  assert.equal((await busy.get('/api/admin/content')).status, 401);
});

test('logout invalidates the session on the server', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const cookie = admin.state.cookie;
  assert.equal((await admin.post('/api/logout')).status, 200);
  const replay = await app.client().get('/api/admin/content', { headers: { cookie } });
  assert.equal(replay.status, 401);
});

test('changing the password requires the current one and closes other sessions', async (t) => {
  const app = await startServer(t);
  const first = await app.signedIn('admin');
  const second = await app.signedIn('admin');
  const change = (client, current, next) => client.post('/api/password', { json: { current, next } });
  assert.equal((await change(first, 'wrong-password-123', 'another-long-secret')).status, 400);
  assert.equal((await change(first, PASSWORD, 'short')).status, 400);
  assert.equal((await change(first, PASSWORD, 'another-long-secret')).status, 200);
  assert.equal((await first.get('/api/admin/content')).status, 200);
  assert.equal((await second.get('/api/admin/content')).status, 401);
  assert.equal((await app.client().login('admin.user', 'another-long-secret')).status, 200);
});

const failUntilLocked = (throttle, ip, username) => {
  for (let i = 0; i < 6; i += 1) throttle.attempt(ip, username);
};

test('random usernames from a locked address do not lift any lock', () => {
  const throttle = createLoginThrottle({ now: () => 0 });
  failUntilLocked(throttle, '10.0.0.5', 'victim');
  for (let i = 0; i < 40; i += 1) throttle.attempt('10.0.0.66', `seed-${i}`);
  assert.equal(throttle.attempt('10.0.0.66', 'someone').allowed, false);
  for (let i = 0; i < 12_000; i += 1) throttle.attempt('10.0.0.66', `random-${i}`);
  assert.equal(throttle.attempt('10.0.0.66', 'someone').allowed, false, 'the flooding address stays locked');
  assert.equal(throttle.attempt('10.0.0.5', 'victim').allowed, false, 'earlier locks stay');
});

test('a flood from many addresses evicts only unlocked entries', () => {
  const throttle = createLoginThrottle({ now: () => 0 });
  failUntilLocked(throttle, '10.0.0.5', 'victim');
  for (let host = 0; host < 500; host += 1) {
    for (let i = 0; i < 25; i += 1) throttle.attempt(`10.1.${host >> 8}.${host & 255}`, `name-${host}-${i}`);
  }
  assert.equal(throttle.attempt('10.0.0.5', 'victim').allowed, false);
});

test('a lock is written to the activity log once, however many requests follow', async (t) => {
  const app = await startServer(t);
  const from = { headers: { 'x-forwarded-for': '10.0.0.9' } };
  for (let i = 0; i < 40; i += 1) await app.client().login('ana', 'wrong-password-123', from);
  const locked = () => app.db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'login.locked'").get().n;
  assert.equal(locked(), 1);
  // A new window is a new lock and is logged again.
  app.clock.offset = 16 * MINUTE;
  for (let i = 0; i < 12; i += 1) await app.client().login('ana', 'wrong-password-123', from);
  assert.equal(locked(), 2);
});
