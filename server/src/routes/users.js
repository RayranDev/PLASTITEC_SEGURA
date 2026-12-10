import { readJson } from '../http/body.js';
import { HttpError } from '../http/errors.js';

export function userRoutes({ users, sessions, throttle, audit }) {
  const record = ({ ip, session }, action, detail) => audit.record({ username: session.user.username, ip, action, detail });

  function otherUser({ params, session }) {
    const id = Number(params.id);
    if (id === session.user.id) {
      throw new HttpError(400, 'own_account', 'Para tu propia cuenta usa «Mi contraseña»; otro administrador puede deshabilitarla.');
    }
    return id;
  }

  return [
    ['GET', '/api/admin/users', 'admin', () => ({ items: users.list() })],

    ['POST', '/api/admin/users', 'admin', async (ctx) => {
      const body = await readJson(ctx.req);
      const created = await users.create(body);
      record(ctx, 'user.create', `${created.username} (${created.role})`);
      return created;
    }],

    ['POST', '/api/admin/users/:id/password', 'admin', async (ctx) => {
      const id = otherUser(ctx);
      const body = await readJson(ctx.req);
      const user = await users.setPassword(id, body.password);
      sessions.destroyForUser(id);
      throttle.reset(user.username);
      record(ctx, 'user.password', user.username);
      return { ok: true };
    }],

    ['POST', '/api/admin/users/:id/status', 'admin', async (ctx) => {
      const body = await readJson(ctx.req);
      if (typeof body.disabled !== 'boolean') throw new HttpError(400, 'invalid_status', 'Indica si el usuario queda deshabilitado.');
      const id = body.disabled ? Number(ctx.params.id) : otherUser(ctx);
      const user = users.setDisabled(id, body.disabled);
      if (body.disabled) sessions.destroyForUser(id);
      record(ctx, body.disabled ? 'user.disable' : 'user.enable', user.username);
      return { ok: true };
    }],
  ];
}
