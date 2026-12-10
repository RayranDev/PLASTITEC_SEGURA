// HTTP application: static portal plus JSON API, with access control applied before any handler runs.
import { timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { csrfTokenFor } from './auth/sessions.js';
import { HttpError } from './http/errors.js';
import { createRouter } from './http/router.js';
import { applySecurityHeaders, clientIp, originAllowed, readSessionCookie } from './http/security.js';
import { serveStatic } from './http/static.js';
import { authRoutes } from './routes/auth.js';
import { contentRoutes } from './routes/content.js';
import { systemRoutes } from './routes/system.js';
import { userRoutes } from './routes/users.js';
import { createServices } from './services/index.js';

const READ_METHODS = ['GET', 'HEAD'];

function csrfMatches(req, token) {
  const sent = Buffer.from(String(req.headers['x-csrf-token'] ?? ''));
  const expected = Buffer.from(csrfTokenFor(token));
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

function sendJson(req, res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(req.method === 'HEAD' ? undefined : body);
}

export function createApp({ db, config, now, fetchImpl, log = console }) {
  const services = createServices({ db, config, now, fetchImpl });
  const { sessions } = services;
  const match = createRouter([
    ...authRoutes(services),
    ...contentRoutes(services),
    ...userRoutes(services),
    ...systemRoutes(services),
  ]);

  async function handleApi(req, res, url, ip) {
    const { route, params, pathExists } = match(req.method, url.pathname);
    if (!route) {
      throw pathExists
        ? new HttpError(405, 'method_not_allowed', 'Método no permitido.')
        : new HttpError(404, 'not_found', 'No encontramos lo que buscas.');
    }
    const changesState = !READ_METHODS.includes(req.method);
    if (changesState && !originAllowed(req, config.publicOrigins)) {
      throw new HttpError(403, 'origin', 'La solicitud no viene de la dirección autorizada del portal.');
    }
    let session = null;
    if (route.access !== 'public') {
      session = sessions.find(readSessionCookie(req, config));
      if (!session) throw new HttpError(401, 'unauthenticated', 'Tu sesión venció. Inicia sesión de nuevo.');
      if (changesState && !csrfMatches(req, session.token)) {
        throw new HttpError(403, 'csrf', 'No pudimos validar la solicitud. Recarga la página.');
      }
      if (route.access === 'admin' && session.user.role !== 'admin') {
        throw new HttpError(403, 'forbidden', 'Esta acción requiere el rol de administrador.');
      }
    }
    sendJson(req, res, 200, await route.handler({ req, res, url, params, ip, session }));
  }

  async function handle(req, res) {
    const started = Date.now();
    const ip = clientIp(req);
    let pathname = '-';
    res.on('finish', () => log.log(`${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${Date.now() - started}ms ${ip}`));
    applySecurityHeaders(res);
    try {
      if (!req.url.startsWith('/')) throw new HttpError(400, 'bad_request', 'Solicitud no válida.');
      const url = new URL(`http://localhost${req.url}`);
      pathname = url.pathname;
      if (pathname.startsWith('/api/')) await handleApi(req, res, url, ip);
      else await serveStatic(req, res, pathname, config);
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) log.error(`${new Date().toISOString()} ERROR ${req.method} ${pathname}\n${error.stack}`);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (known && error.status === 413) res.setHeader('Connection', 'close');
      sendJson(req, res, known ? error.status : 500, {
        error: known
          ? { code: error.code, message: error.message }
          : { code: 'server_error', message: 'Ocurrió un error en el servidor.' },
      });
    }
  }

  const server = http.createServer(handle);
  server.headersTimeout = 15_000;
  server.requestTimeout = 30_000;
  return server;
}
