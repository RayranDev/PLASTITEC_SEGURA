# Plastitec Segura

Internal cybersecurity awareness portal for Plastitec S.A. Production version (branch `produccion`): one Node.js service with a SQLite database, published through IIS. No npm dependencies and no build step.

**Deploying it?** Follow [deploy/DEPLOY.md](deploy/DEPLOY.md) (in Spanish).

## Run locally

Requires Node.js 24 or later.

```bash
cp deploy/env.example .env   # set COOKIE_SECURE=false, PUBLIC_ORIGIN=http://127.0.0.1:3080 and remove DATA_DIR
npm run init-db
npm run create-user
npm start                    # http://127.0.0.1:3080
npm test
```

To pass options to a script, call it directly, for example `node server/scripts/create-user.js --username ana --role editor`.

## Layout

| Path | Content |
|------|---------|
| `public/` | Portal and admin panel (HTML, CSS, ES modules, images) |
| `server/src/` | HTTP API, authentication, services |
| `server/db/` | SQL migrations and initial content (`seed/content.json`) |
| `server/scripts/` | `init-db`, `create-user`, `backup` |
| `server/test/` | `node:test` suite |
| `deploy/` | Deployment guide, IIS `web.config`, service and backup scripts, environment template |

Runtime data (database, uploads, backups) lives in `DATA_DIR`, `data/` by default, and is never committed.

`mockups/vercel.json` exists only to stop Vercel from deploying this branch.
