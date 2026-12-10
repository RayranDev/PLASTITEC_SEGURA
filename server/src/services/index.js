// Wires the services shared by the HTTP routes and the command-line scripts.
import { createSessionStore } from '../auth/sessions.js';
import { createLoginThrottle } from '../auth/throttle.js';
import { createAuditLog } from './audit.js';
import { createContentStore } from './content.js';
import { createInbox } from './inbox.js';
import { createUserService } from './users.js';

export function createServices({ db, config, now = Date.now, fetchImpl = globalThis.fetch }) {
  return {
    db,
    config,
    audit: createAuditLog(db, { now }),
    content: createContentStore(db, { historyLimit: config.historyLimit, now }),
    users: createUserService(db, { now }),
    sessions: createSessionStore(db, { idleMs: config.sessionIdleMs, maxMs: config.sessionMaxMs, now }),
    throttle: createLoginThrottle({ now }),
    inbox: createInbox({ fetchImpl, now }),
  };
}
