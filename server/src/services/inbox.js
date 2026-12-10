// Weekly inbox: recent headlines from a FIXED allowlist of public RSS/Atom feeds.
// No user-supplied URL is ever fetched. Only titles, a short plain-text snippet and the source link are returned.

export const FEEDS = [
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
const MAX_BLOCKS = 500;
const TIMEOUT_MS = 8000;
const MAX_BYTES = 1500000;
const MAX_REDIRECTS = 3;
const CACHE_MS = 10 * 60000;
const MIN_REFRESH_MS = 30000;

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

/*
 * The helpers below scan forward only. Regexes with an open-ended body (<tag>.*?</tag>, <[^>]+>) read the rest
 * of the document again for every unclosed tag, which blocks the single thread for a long time on hostile input.
 */

/** Replaces every `open ... close` span; the first one left unclosed ends the search. */
function replaceSpans(text, open, close, replace) {
  let out = '';
  let from = 0;
  for (;;) {
    const start = text.indexOf(open, from);
    const end = start === -1 ? -1 : text.indexOf(close, start + open.length);
    if (end === -1) return out + text.slice(from);
    out += text.slice(from, start) + replace(text.slice(start + open.length, end));
    from = end + close.length;
  }
}

const stripCdata = (s) => replaceSpans(String(s), '<![CDATA[', ']]>', (inner) => inner);
const stripTags = (s) => replaceSpans(s, '<', '>', () => ' ');

/** Yields the position of each complete <name ...>body</name> element. */
function* elements(text, name) {
  const open = new RegExp(`<${name}(?=[\\s>])`, 'gi');
  const close = new RegExp(`</${name}\\s*>`, 'gi');
  for (let found = open.exec(text); found; found = open.exec(text)) {
    const bodyStart = text.indexOf('>', open.lastIndex) + 1;
    if (!bodyStart) return;
    close.lastIndex = bodyStart;
    const closing = close.exec(text);
    if (!closing) return;
    yield { start: found.index, bodyStart, bodyEnd: closing.index, end: close.lastIndex };
    open.lastIndex = close.lastIndex;
  }
}

function dropElements(text, name) {
  let out = '';
  let from = 0;
  for (const element of elements(text, name)) {
    out += `${text.slice(from, element.start)} `;
    from = element.end;
  }
  return out + text.slice(from);
}

/* Text of an XML node: unwrap CDATA, decode entities, drop tags (twice, because feeds often embed escaped HTML). */
function plain(s) {
  let t = decodeEntities(stripCdata(s || ''));
  t = stripTags(dropElements(dropElements(t, 'script'), 'style'));
  t = stripTags(decodeEntities(t));
  return t.replace(/\s+/g, ' ').trim();
}

function clip(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s.,;:–-]+$/, '') + '…';
}

function tag(block, name) {
  const [element] = elements(block, name);
  return element ? block.slice(element.bodyStart, element.bodyEnd) : '';
}

/** Every complete <link ...> start tag, self-closed or not. */
function linkTags(block) {
  const open = /<link(?=[\s/>])/gi;
  const tags = [];
  for (let found = open.exec(block); found; found = open.exec(block)) {
    const end = block.indexOf('>', open.lastIndex);
    if (end === -1) break;
    tags.push(block.slice(found.index, end + 1));
    open.lastIndex = end + 1;
  }
  return tags;
}

const HREF = /\bhref=["']([^"']+)["']/i;

function linkOf(block) {
  const atom = linkTags(block).filter((l) => HREF.test(l));
  if (atom.length) {
    const alt = atom.find((l) => /rel=["']alternate["']/i.test(l)) || atom.find((l) => !/rel=/i.test(l)) || atom[0];
    return decodeEntities(alt.match(HREF)[1]).trim();
  }
  const t = plain(tag(block, 'link'));
  return t || plain(tag(block, 'guid'));
}

function isoDate(raw) {
  const t = Date.parse(plain(raw));
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
}

/* Parse RSS 2.0 and Atom into [{title, summary, link, date}] */
export function parseFeed(xml) {
  const blocks = [];
  for (const name of ['item', 'entry']) {
    for (const element of elements(xml, name)) {
      blocks.push(xml.slice(element.start, element.end));
      if (blocks.length >= MAX_BLOCKS) break;
    }
  }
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

/** fetch() limited to https redirects on the same host and to MAX_BYTES of body. */
async function fetchText(fetchImpl, url) {
  const host = (u) => new URL(u).hostname.replace(/^www\./, '');
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetchImpl(current, {
      signal,
      redirect: 'manual',
      headers: { 'user-agent': 'PlastitecSegura-Inbox/1.0 (RSS reader)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5' },
    });
    if (response.status >= 300 && response.status < 400) {
      const next = new URL(response.headers.get('location') ?? '', current);
      if (next.protocol !== 'https:' || host(next) !== host(url)) throw new Error('Redirect outside allowlist');
      current = next.href;
      continue;
    }
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body ?? []) {
      chunks.push(chunk.subarray(0, MAX_BYTES - size));
      size += chunk.length;
      if (size >= MAX_BYTES) break;
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('Too many redirects');
}

export async function collect(opts = {}) {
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
        errors.push({ source: f.source, error: e && e.name === 'TimeoutError' ? 'tiempo de espera agotado' : 'sin respuesta' });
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

/** Shared cached result so the panel cannot be used to hammer the sources. */
export function createInbox({ fetchImpl, now }) {
  let cached = null;
  let pending = null;
  return async function inbox({ refresh = false } = {}) {
    const maxAge = refresh ? MIN_REFRESH_MS : CACHE_MS;
    if (cached && now() - cached.at < maxAge) return cached.payload;
    pending ??= collect({ fetch: fetchImpl, now: now() })
      .then((payload) => {
        // A total failure is not cached, so it can be retried right away.
        cached = payload.items.length ? { at: now(), payload } : null;
        return payload;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
