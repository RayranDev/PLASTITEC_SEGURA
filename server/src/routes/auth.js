import { randomBytes } from 'node:crypto';
import { hashPassword, MAX_PASSWORD_LENGTH, verifyPassword } from '../auth/passwords.js';
import { csrfTokenFor } from '../auth/sessions.js';
import { readJson } from '../http/body.js';
import { HttpError } from '../http/errors.js';
import { readSessionCookie, sessionCookie } from '../http/security.js';
import { normalizeUsername } from '../services/users.js';

export function authRoutes({ config, users, sessions, throttle, audit }) {
  // Checked when the user does not exist, so response time does not reveal which names are valid.
  const dummyHash = hashPassword(randomBytes(24).toString('hex'));

  const sessionData = (token, user) => ({
    user: { username: user.username, role: user.role },
    csrf: csrfTokenFor(token),
    maxUploadMb: config.maxUploadMb,
  });

  function guard(res, ip, key) {
    const gate = throttle.attempt(ip, key);
    if (gate.allowed) return;
    res.setHeader('Retry-After', gate.retryAfterSeconds);
    if (gate.announce) audit.record({ ip, action: 'login.locked' });
    throw new HttpError(429, 'locked', 'Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo.');
  }

  return [
    ['GET', '/api/session', 'public', ({ req }) => {
      const session = sessions.find(readSessionCookie(req, config));
      return session ? sessionData(session.token, session.user) : { user: null };
    }],

    ['POST', '/api/login', 'public', async ({ req, res, ip }) => {
      const body = await readJson(req);
      const username = normalizeUsername(body.username).slice(0, 64);
      const password = typeof body.password === 'string' ? body.password.slice(0, MAX_PASSWORD_LENGTH + 1) : '';
      guard(res, ip, username);

      const user = users.byName(username);
      const valid = await verifyPassword(password, user ? user.password_hash : await dummyHash);
      if (!user || user.disabled || !valid) {
        // Unknown names are not logged: people sometimes type their password in the user field.
        audit.record({ username: user ? username : '(desconocido)', ip, action: 'login.failed' });
        throw new HttpError(401, 'invalid_credentials', 'Usuario o contraseña incorrectos.');
      }

      throttle.success(ip, username);
      sessions.destroy(readSessionCookie(req, config));
      const token = sessions.create(user.id);
      users.recordLogin(user.id);
      audit.record({ username, ip, action: 'login' });
      res.setHeader('Set-Cookie', sessionCookie(token, config));
      return sessionData(token, user);
    }],

    ['POST', '/api/logout', 'user', ({ res, ip, session }) => {
      sessions.destroy(session.token);
      audit.record({ username: session.user.username, ip, action: 'logout' });
      res.setHeader('Set-Cookie', sessionCookie('', config));
      return { ok: true };
    }],

    ['POST', '/api/password', 'user', async ({ req, res, ip, session }) => {
      const body = await readJson(req);
      const { id, username } = session.user;
      guard(res, ip, username);
      const current = typeof body.current === 'string' ? body.current.slice(0, MAX_PASSWORD_LENGTH + 1) : '';
      if (!(await verifyPassword(current, users.byId(id).password_hash))) {
        throw new HttpError(400, 'wrong_password', 'La contraseña actual no es correcta.');
      }
      throttle.success(ip, username);
      await users.setPassword(id, body.next);
      sessions.destroyForUser(id, session.tokenHash);
      audit.record({ username, ip, action: 'password.change' });
      return { ok: true };
    }],
  ];
}
