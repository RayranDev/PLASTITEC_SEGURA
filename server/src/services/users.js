import { hashPassword, passwordProblem } from '../auth/passwords.js';
import { HttpError } from '../http/errors.js';

export const ROLES = ['admin', 'editor'];
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/;

export const normalizeUsername = (value) => String(value ?? '').trim().toLowerCase();

export function createUserService(db, { now }) {
  const byId = (id) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) throw new HttpError(404, 'not_found', 'Ese usuario no existe.');
    return user;
  };
  const byName = (username) => db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  const activeAdmins = () => db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND disabled = 0").get().total;
  const checkRole = (role) => {
    if (!ROLES.includes(role)) throw new HttpError(400, 'invalid_role', 'El rol debe ser administrador o editor.');
  };

  function keepOneAdmin(user) {
    if (user.role === 'admin' && !user.disabled && activeAdmins() <= 1) {
      throw new HttpError(409, 'last_admin', 'No puedes dejar el portal sin un administrador activo.');
    }
  }

  async function hashAcceptable(password, username) {
    const problem = passwordProblem(password, username);
    if (problem) throw new HttpError(400, 'weak_password', problem);
    return hashPassword(password);
  }

  return {
    byId,
    byName,

    list() {
      return db.prepare('SELECT id, username, role, disabled, created_at, last_login_at FROM users ORDER BY username').all()
        .map((u) => ({ id: u.id, username: u.username, role: u.role, disabled: !!u.disabled, createdAt: u.created_at, lastLoginAt: u.last_login_at }));
    },

    async create({ username, role, password }) {
      const name = normalizeUsername(username);
      if (!USERNAME_PATTERN.test(name)) {
        throw new HttpError(400, 'invalid_username', 'El usuario debe tener de 3 a 40 caracteres: minúsculas, números, punto, guion o guion bajo.');
      }
      checkRole(role);
      const hash = await hashAcceptable(password, name);
      if (byName(name)) throw new HttpError(409, 'user_exists', 'Ya existe un usuario con ese nombre.');
      const { lastInsertRowid } = db.prepare('INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
        .run(name, hash, role, now());
      return { id: Number(lastInsertRowid), username: name, role };
    },

    async setPassword(id, password) {
      const user = byId(id);
      const hash = await hashAcceptable(password, user.username);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
      return user;
    },

    setDisabled(id, disabled) {
      const user = byId(id);
      if (disabled) keepOneAdmin(user);
      db.prepare('UPDATE users SET disabled = ? WHERE id = ?').run(disabled ? 1 : 0, id);
      return user;
    },

    setRole(id, role) {
      const user = byId(id);
      checkRole(role);
      if (role !== 'admin') keepOneAdmin(user);
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    },

    recordLogin(id) {
      db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), id);
    },
  };
}
