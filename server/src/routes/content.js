import { readJson } from '../http/body.js';
import { publicView } from '../services/publish.js';

const MAX_CONTENT_BYTES = 3 * 1024 * 1024;

export function contentRoutes({ content, audit }) {
  return [
    ['GET', '/api/content', 'public', () => {
      const live = content.current();
      return { rev: live.rev, content: publicView(live.content) };
    }],

    ['GET', '/api/admin/content', 'user', () => content.current()],

    ['POST', '/api/admin/content', 'user', async ({ req, ip, session }) => {
      const body = await readJson(req, MAX_CONTENT_BYTES);
      const { rev, changed } = content.save({ rev: body.rev, content: body.content, user: session.user });
      if (changed.length) {
        audit.record({ username: session.user.username, ip, action: 'content.save', detail: `versión ${rev}: ${changed.join(', ')}` });
      }
      return { rev };
    }],

    ['GET', '/api/admin/versions', 'admin', () => ({ items: content.versions() })],

    ['GET', '/api/admin/versions/:rev', 'admin', ({ params }) => content.version(Number(params.rev))],
  ];
}
