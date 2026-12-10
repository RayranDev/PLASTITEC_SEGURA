// Static files are served from an explicit allowlist: the portal (public/) and uploaded images.
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from './errors.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const PUBLIC_FILES = [
  { pattern: /^\/css\/[a-z0-9-]+\.css$/, cache: 'no-cache' },
  { pattern: /^\/js\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.js$/, cache: 'no-cache' },
  { pattern: /^\/assets\/[A-Za-z0-9][\w.-]*\.(?:png|jpe?g|webp|gif)$/, cache: 'public, max-age=86400' },
];
const UPLOAD = /^\/uploads\/([a-f0-9]{32}\.(?:png|jpg|webp|gif))$/;

function resolveFile(pathname, config) {
  if (pathname === '/' || pathname === '/index.html') {
    return { file: path.join(config.publicDir, 'index.html'), cache: 'no-cache' };
  }
  const upload = UPLOAD.exec(pathname);
  if (upload) {
    return {
      file: path.join(config.uploadsDir, upload[1]),
      cache: 'public, max-age=31536000, immutable',
      policy: "default-src 'none'; sandbox",
    };
  }
  const rule = PUBLIC_FILES.find(({ pattern }) => pattern.test(pathname));
  return rule ? { file: path.join(config.publicDir, pathname), cache: rule.cache } : null;
}

export async function serveStatic(req, res, pathname, config) {
  const notFound = new HttpError(404, 'not_found', 'No encontramos lo que buscas.');
  const target = resolveFile(pathname, config);
  if (!target) throw notFound;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    throw new HttpError(405, 'method_not_allowed', 'Método no permitido.');
  }
  const info = await stat(target.file).catch(() => null);
  if (!info?.isFile()) throw notFound;

  const etag = `W/"${info.size}-${Math.floor(info.mtimeMs)}"`;
  res.setHeader('Cache-Control', target.cache);
  res.setHeader('ETag', etag);
  if (target.policy) res.setHeader('Content-Security-Policy', target.policy);
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304).end();
    return;
  }
  const body = await readFile(target.file);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(target.file).toLowerCase()], 'Content-Length': body.length });
  res.end(req.method === 'HEAD' ? undefined : body);
}
