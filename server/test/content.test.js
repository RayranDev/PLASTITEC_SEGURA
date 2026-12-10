import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startServer } from './helpers.js';

const read = async (client) => (await client.get('/api/admin/content')).data;
const save = (client, rev, content) => client.post('/api/admin/content', { json: { rev, content } });

test('visitors see the base content before anyone signs in', async (t) => {
  const app = await startServer(t);
  const { status, data } = await app.client().get('/api/content');
  assert.equal(status, 200);
  assert.equal(data.content.news.length, 32);
  assert.equal(data.content.routes.length, 7);
  assert.ok(!('inboxSkip' in data.content) && !('nextId' in data.content));
});

test('drafts and editorial data are hidden from the public document', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const { rev, content } = await read(admin);
  content.news[0].pub = false;
  content.routes[0].pub = false;
  content.areas[0].pub = false;
  content.sgsi.sections[0].pub = false;
  content.inboxSkip = ['abc'];
  content.images.push({ id: 'img1000', file: `uploads/${'a'.repeat(32)}.png`, label: 'Borrador', group: 'pose' });
  content.news[0].img = 'img1000';
  assert.equal((await save(admin, rev, content)).status, 200);

  const visible = (await app.client().get('/api/content')).data.content;
  assert.ok(!visible.news.some((n) => n.id === content.news[0].id));
  assert.ok(!visible.routes.some((r) => r.id === content.routes[0].id));
  assert.ok(!visible.areas.some((a) => a.id === content.areas[0].id));
  assert.ok(!visible.sgsi.sections.some((s) => s.id === content.sgsi.sections[0].id));
  assert.ok(visible.sgsi.sections.every((s) => s.hint === ''));
  assert.ok(!visible.images.some((i) => i.id === 'img1000'));
  assert.equal(visible.inboxSkip, undefined);
  // The panel still gets everything.
  assert.equal((await read(admin)).content.news.length, 32);
});

test('a stale write is rejected and nothing is lost', async (t) => {
  const app = await startServer(t);
  const first = await app.signedIn('admin');
  const second = await app.signedIn('editor');
  const original = await read(first);

  const mine = structuredClone(original.content);
  mine.news[0].title = 'Primer cambio';
  const saved = await save(first, original.rev, mine);
  assert.equal(saved.status, 200);
  assert.equal(saved.data.rev, original.rev + 1);

  const theirs = structuredClone(original.content);
  theirs.news[1].title = 'Cambio sobre una copia vieja';
  const stale = await save(second, original.rev, theirs);
  assert.equal(stale.status, 409);
  assert.equal(stale.data.error.code, 'stale');
  assert.equal((await read(first)).content.news[0].title, 'Primer cambio');
});

test('previous versions are kept up to the limit and can be read back', async (t) => {
  const app = await startServer(t, { env: { CONTENT_HISTORY: '3' } });
  const admin = await app.signedIn('admin');
  let { rev, content } = await read(admin);
  for (let i = 1; i <= 6; i += 1) {
    content.poli.greeting = `Saludo ${i}`;
    rev = (await save(admin, rev, content)).data.rev;
  }
  const versions = (await admin.get('/api/admin/versions')).data.items;
  assert.equal(versions.length, 4, 'the live one plus three');
  const old = (await admin.get(`/api/admin/versions/${versions.at(-1).rev}`)).data;
  assert.equal(old.content.poli.greeting, 'Saludo 3');

  // Inbox bookkeeping does not push real versions out.
  content.inboxSkip = ['x'];
  rev = (await save(admin, rev, content)).data.rev;
  const after = (await admin.get('/api/admin/versions')).data.items;
  assert.equal(after.length, 4);
  assert.equal(after.at(-1).rev, versions.at(-1).rev);
});

test('unsafe links and malformed documents are rejected', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const { rev, content } = await read(admin);
  const cases = [
    (c) => { c.news[0].url = 'javascript:alert(1)'; },
    (c) => { c.report.url = 'data:text/html,x'; },
    (c) => { c.report.email = 'x"><script>@a.co'; },
    (c) => { c.sgsi.daruma = 'file:///c:/'; },
    (c) => { c.sgsi.docs = 'Política | TI | javascript:alert(1)'; },
    (c) => { c.news[0].id = '1" onmouseover="x'; },
    (c) => { c.images[0].file = '../../server/src/config.js'; },
    (c) => { c.extra = true; },
    (c) => { delete c.report; },
  ];
  for (const change of cases) {
    const copy = structuredClone(content);
    change(copy);
    const response = await save(admin, rev, copy);
    assert.equal(response.status, 400, change.toString());
  }
});

const greetings = async (admin) => {
  const { items } = (await admin.get('/api/admin/versions')).data;
  const found = [];
  for (const item of items) found.push((await admin.get(`/api/admin/versions/${item.rev}`)).data.content.poli.greeting);
  return found;
};

async function saveGreeting(client, greeting) {
  const { rev, content } = await read(client);
  content.poli.greeting = greeting;
  assert.equal((await save(client, rev, content)).status, 200);
}

test('an editor cannot push recent administrator versions out of the history', async (t) => {
  const app = await startServer(t, { env: { CONTENT_HISTORY: '3' } });
  const admin = await app.signedIn('admin');
  const editor = await app.signedIn('editor');
  await saveGreeting(admin, 'Del administrador');
  // Panel bookkeeping by an editor must not take over the authorship of that version.
  const { rev, content } = await read(editor);
  content.inboxSkip = ['x'];
  assert.equal((await save(editor, rev, content)).status, 200);
  for (let i = 0; i < 10; i += 1) await saveGreeting(editor, `Trivial ${i}`);
  const kept = await greetings(admin);
  assert.ok(kept.includes('Del administrador'), kept.join(', '));
  assert.ok(kept.length <= 5, 'the history stays bounded');
});

test('the last version of each recent day survives a burst of saves', async (t) => {
  const app = await startServer(t, { env: { CONTENT_HISTORY: '3' } });
  app.clock.offset = -2 * 86_400_000;
  await saveGreeting(await app.signedIn('editor'), 'De anteayer');
  app.clock.offset = 0;
  const editor = await app.signedIn('editor');
  for (let i = 0; i < 10; i += 1) await saveGreeting(editor, `Trivial ${i}`);
  assert.ok((await greetings(await app.signedIn('admin'))).includes('De anteayer'));
});

test('teaser mode only publishes what the teaser and reporting pages need', async (t) => {
  const app = await startServer(t);
  const admin = await app.signedIn('admin');
  const { rev, content } = await read(admin);
  content.campaign = 'teaser';
  assert.equal((await save(admin, rev, content)).status, 200);

  const visible = (await app.client().get('/api/content')).data.content;
  assert.equal(visible.campaign, 'teaser');
  assert.deepEqual([visible.news, visible.routes, visible.areas, visible.sgsi.sections], [[], [], [], []]);
  assert.deepEqual(visible.poli, { bubble: false, greeting: '', tips: [] });
  assert.equal(visible.sgsi.docs + visible.sgsi.daruma, '');
  assert.deepEqual(visible.report, content.report);
  assert.ok(visible.images.length > 0 && visible.images.every((i) => i.group === 'icon'));

  for (const role of ['admin', 'editor']) {
    const full = (await read(await app.signedIn(role))).content;
    assert.equal(full.news.length, 32, role);
    assert.equal(full.routes.length, 7, role);
  }
});
