import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collect, FEEDS, parseFeed } from '../src/services/inbox.js';
import { startServer } from './helpers.js';

const feed = (title, link) => `<rss><channel><item><title>${title}</title><link>${link}</link>
<description>Alerta de phishing</description><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;

test('only the fixed sources are requested and the result is cached', async (t) => {
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(url);
    return new Response(feed(`Phishing ${requested.length}`, `${new URL(url).origin}/nota-${requested.length}`));
  };
  const app = await startServer(t, { fetchImpl });
  const editor = await app.signedIn('editor');
  const first = await editor.get('/api/admin/inbox?url=https://evil.example/feed');
  assert.equal(first.status, 200);
  assert.equal(first.data.items.length, FEEDS.length);
  await editor.get('/api/admin/inbox');
  assert.deepEqual(requested.sort(), FEEDS.map((f) => f.url).sort());
});

test('a blocked network fails gracefully', async (t) => {
  const app = await startServer(t, { fetchImpl: async () => { throw new TypeError('fetch failed: proxy 10.1.1.1'); } });
  const editor = await app.signedIn('editor');
  const response = await editor.get('/api/admin/inbox');
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.items, []);
  assert.equal(response.data.errors.length, FEEDS.length);
  assert.doesNotMatch(JSON.stringify(response.data), /10\.1\.1\.1/);
});

test('redirects to another host are not followed and bodies are capped', async () => {
  const visited = [];
  const redirect = async (url) => {
    visited.push(url);
    return new Response(null, { status: 302, headers: { location: 'https://internal.example/secret' } });
  };
  const blocked = await collect({ fetch: redirect, feeds: [FEEDS[0]] });
  assert.deepEqual(visited, [FEEDS[0].url]);
  assert.equal(blocked.errors.length, 1);

  const huge = feed('Phishing enorme', 'https://www.welivesecurity.com/a') + 'x'.repeat(3_000_000);
  const capped = await collect({ fetch: async () => new Response(huge), feeds: [FEEDS[0]] });
  assert.equal(capped.items.length, 1);
});

test('hostile feeds with unclosed markup are parsed in linear time', () => {
  const size = 300_000;
  const fill = (unit) => unit.repeat(Math.ceil(size / unit.length));
  const inItem = (body) => `<rss><item><title>t</title><link>https://a.example/x</link><description>${body}</description></item></rss>`;
  const cases = {
    'unclosed items': fill('<item>'),
    'unclosed entries': fill('<entry '),
    'unclosed titles': `<item>${fill('<title>')}</item>`,
    'unclosed scripts': inItem(fill('<script>')),
    'bare angle brackets': inItem(fill('<')),
    'unclosed CDATA': inItem(fill('<![CDATA[')),
    'unclosed link attributes': `<item>${fill('<link ')}</item>`,
  };
  for (const [name, xml] of Object.entries(cases)) {
    const started = performance.now();
    parseFeed(xml);
    const elapsed = performance.now() - started;
    assert.ok(elapsed < 500, `${name} took ${Math.round(elapsed)} ms`);
  }
});

test('ordinary RSS and Atom entries are still read', () => {
  const rss = `<rss><channel><item><title><![CDATA[Phishing &amp; fraude]]></title><link>https://a.example/uno</link>
    <description>&lt;p&gt;Hola &lt;b&gt;equipo&lt;/b&gt;&lt;/p&gt;<script>alert(1)</script></description>
    <pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const atom = `<feed><entry><title type="html">Alerta</title>
    <link rel="self" href="https://b.example/self"/><link rel='alternate' href='https://b.example/dos?a=1&amp;b=2'/>
    <content:encoded>no</content:encoded><summary>Resumen</summary><updated>2026-12-02T00:00:00Z</updated></entry></feed>`;
  assert.deepEqual(parseFeed(rss), [{ title: 'Phishing & fraude', summary: 'Hola equipo', link: 'https://a.example/uno', date: '2026-12-01T10:00:00.000Z' }]);
  assert.deepEqual(parseFeed(atom), [{ title: 'Alerta', summary: 'Resumen', link: 'https://b.example/dos?a=1&b=2', date: '2026-12-02T00:00:00.000Z' }]);
});
