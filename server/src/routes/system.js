// Health, activity log, image uploads and the news inbox.
import { readBody } from '../http/body.js';
import { saveUpload } from '../services/uploads.js';

export function systemRoutes({ db, config, audit, inbox }) {
  return [
    ['GET', '/api/health', 'public', () => {
      db.prepare('SELECT 1').get();
      return { status: 'ok' };
    }],

    ['GET', '/api/admin/audit', 'admin', () => ({ items: audit.list() })],

    ['POST', '/api/admin/uploads', 'user', async ({ req, ip, session }) => {
      const buffer = await readBody(req, config.maxUploadMb * 1024 * 1024);
      const file = await saveUpload(config.uploadsDir, buffer);
      audit.record({ username: session.user.username, ip, action: 'upload', detail: file });
      return { file };
    }],

    ['GET', '/api/admin/inbox', 'user', ({ url }) => inbox({ refresh: url.searchParams.get('refresh') === '1' })],
  ];
}
