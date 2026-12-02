/*
 * Plastitec Segura · Weekly inbox
 *
 * Collects recent headlines from a FIXED allowlist of public RSS/Atom feeds and
 * returns them as JSON for the admin panel ("Bandeja semanal").
 *
 * - No user-supplied URLs are ever fetched (no SSRF surface).
 * - No npm dependencies: tiny regex-based RSS/Atom parser.
 * - Only titles, a short plain-text snippet and the link to the source are returned.
 *   The admin writes the news item in their own words and keeps the source attribution.
 *
 * Structure (easy to port to Node on IIS / iisnode):
 *   collect(opts)  -> pure core, takes an injectable fetch, returns the JSON payload.
 *   handler(req,res) -> thin Vercel adapter (Node req/res signature).
 * On IIS, wrap the same handler in `http.createServer(handler)` or call collect() from
 * an Express route; nothing here depends on Vercel.
 */
'use strict';

const FEEDS = [
  { id: 'welivesecurity', source: 'WeLiveSecurity (ESET Latinoamérica)', url: 'https://www.welivesecurity.com/la-es/feed/' },
  { id: 'cslatam', source: 'CiberSeguridad Latam', url: 'https://www.ciberseguridadlatam.com/feed/' },
  { id: 'hispasec', source: 'Hispasec · Una al día', url: 'https://unaaldia.hispasec.com/feed' },
  { id: 'seguinfo', source: 'Segu-Info', url: 'https://blog.segu-info.com.ar/feeds/posts/default' },
  { id: 'eltiempo', source: 'El Tiempo · Tecnósfera (Colombia)', url: 'https://www.eltiempo.com/rss/tecnosfera.xml', onlySecurity: true },
  { id: 'enter', source: 'ENTER.CO (Colombia)', url: 'https://www.enter.co/feed/', onlySecurity: true },
];

const SECURITY_RE = /(ciber|seguridad|phishing|ransomware|malware|hacke|hackeo|estafa|fraude|suplanta|contrase|privacidad|datos personales|vulnerab|filtraci|brecha|virus|clave)/i;
const MAX_AGE_DAYS = 30;
const MAX_ITEMS_PER_FEED = 25;
const MAX_ITEMS = 60;
const TIMEOUT_MS = 8000;
const MAX_BYTES = 1500000;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', laquo: '«', raquo: '»', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', iexcl: '¡', iquest: '¿', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };

function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    return Object.prototype.hasOwnProperty.call(ENTITIES, e) ? ENTITIES[e] : m;
  });
}

function stripCdata(s) {
  return String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

/* Text of an XML node: unwrap CDATA, decode entities, drop tags (twice, because feeds often embed escaped HTML). */
function plain(s) {
  let t = stripCdata(s || '');
  t = decodeEntities(t);
  t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  t = decodeEntities(t).replace(/<[^>]+>/g, ' ');
  return t.replace(/\s+/g, ' ').trim();
}

function clip(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s.,;:–-]+$/, '') + '…';
}

function tag(block, name) {
  const re = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function linkOf(block) {
  const atom = block.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi);
  if (atom && atom.length) {
    const alt = atom.find((l) => /rel=["']alternate["']/i.test(l)) || atom.find((l) => !/rel=/i.test(l)) || atom[0];
    const h = alt.match(/href=["']([^"']+)["']/i);
    if (h) return decodeEntities(h[1]).trim();
  }
  const t = plain(tag(block, 'link'));
  return t || plain(tag(block, 'guid'));
}

function isoDate(raw) {
  const t = Date.parse(plain(raw));
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
}

/* Parse RSS 2.0 and Atom into [{title, summary, link, date}] */
function parseFeed(xml) {
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => {
    const title = plain(tag(b, 'title'));
    const sum = plain(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content'));
    const date = isoDate(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
    return { title, summary: sum, link: linkOf(b), date };
  });
}

function safeUrl(u) {
  try {
    const p = new URL(u);
    return p.protocol === 'http:' || p.protocol === 'https:' ? p.toString() : '';
  } catch (e) {
    return '';
  }
}

async function fetchText(fetchImpl, url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetchImpl(url, {
      signal: ctl.signal,
      redirect: 'follow',
      headers: { 'user-agent': 'PlastitecSegura-Inbox/1.0 (RSS reader)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5' },
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const host = (u) => new URL(u).hostname.replace(/^www\./, '');
    if (r.url && host(r.url) !== host(url)) throw new Error('Redirect outside allowlist');
    const text = await r.text();
    return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
  } finally {
    clearTimeout(timer);
  }
}

async function collect(opts = {}) {
  const fetchImpl = opts.fetch || globalThis.fetch;
  const feeds = opts.feeds || FEEDS;
  const now = opts.now ? new Date(opts.now) : new Date();
  const oldest = now.getTime() - MAX_AGE_DAYS * 86400000;
  const errors = [];
  const results = await Promise.all(
    feeds.map(async (f) => {
      try {
        const xml = await fetchText(fetchImpl, f.url);
        const out = [];
        for (const it of parseFeed(xml)) {
          const link = safeUrl(it.link);
          if (!it.title || !link) continue;
          if (f.onlySecurity && !SECURITY_RE.test(it.title + ' ' + it.summary)) continue;
          const t = it.date ? Date.parse(it.date) : NaN;
          if (Number.isFinite(t) && (t < oldest || t > now.getTime() + 86400000)) continue;
          let summary = it.summary;
          if (summary.toLowerCase().startsWith(it.title.toLowerCase())) summary = summary.slice(it.title.length).replace(/^[\s.:–-]+/, '');
          out.push({ title: clip(it.title, 160), summary: clip(summary, 280), link, source: f.source, date: it.date || now.toISOString() });
          if (out.length >= MAX_ITEMS_PER_FEED) break;
        }
        return out;
      } catch (e) {
        errors.push({ source: f.source, error: e && e.name === 'AbortError' ? 'tiempo de espera agotado' : String((e && e.message) || e) });
        return [];
      }
    })
  );
  const seen = new Set();
  const items = [];
  for (const it of results.flat().sort((a, b) => b.date.localeCompare(a.date))) {
    const noHash = it.link.replace(/#.*$/, '');
    const rootQuery = /^https?:\/\/[^/?]+\/?\?/.test(noHash);
    const key = (rootQuery ? noHash : noHash.replace(/\?.*$/, '')).toLowerCase();
    const tkey = it.title.toLowerCase().replace(/[^a-z0-9áéíóúüñ]+/g, ' ').trim();
    if (seen.has(key) || (tkey && seen.has(tkey))) continue;
    seen.add(key);
    if (tkey) seen.add(tkey);
    items.push(it);
    if (items.length >= MAX_ITEMS) break;
  }
  return { items, fetchedAt: now.toISOString(), errors };
}

/* Thin Vercel adapter. */
async function handler(req, res) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end('Method Not Allowed');
    return;
  }
  try {
    const payload = await collect();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end(JSON.stringify(payload));
  } catch (e) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ items: [], errors: [{ source: 'inbox', error: 'No se pudo consultar las fuentes.' }] }));
  }
}

module.exports = handler;
module.exports.collect = collect;
module.exports.parseFeed = parseFeed;
module.exports.FEEDS = FEEDS;
