/**
 * Website makeover preview: reads a public web page and returns what the 3D
 * preview needs (name, logo, menu, headline, products or images, colours).
 *
 *   GET /api/makeover?url=example.com        → JSON
 *   GET /api/makeover/image?u=…&s=…          → an image from that page
 *
 * Visitors choose the URL, so every outgoing request is guarded:
 * - http/https on the default ports only; private, loopback, link-local and
 *   cloud-metadata addresses are refused. The check runs on the address the
 *   socket really connects to, for every redirect hop (no DNS rebinding).
 * - Pages are parsed in a worker that is stopped after a few seconds, so a
 *   hostile page can't hang the site.
 * - Time and size limits, a cap on parallel work and a per-visitor rate limit.
 * - The image route only serves URLs this server signed, so it can't be used
 *   as an open proxy.
 * No dependencies.
 */
const http = require('http');
const https = require('https');
const dns = require('dns');
const net = require('net');
const zlib = require('zlib');
const crypto = require('crypto');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const PAGE_LIMIT = 4 * 1024 * 1024;
const IMAGE_LIMIT = 8 * 1024 * 1024;
const PARSE_TIMEOUT = 4000;
const PAGE_TIMEOUT = 9000;
const EXTRA_TIMEOUT = 5000;
const MAX_REDIRECTS = 5;
const MAX_ITEMS = 8;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 100;
const RATE_WINDOW = 10 * 60 * 1000;
const RATE_MAX = 15;
const MAX_PARALLEL_PAGES = 8;
const MAX_PARALLEL_IMAGES = 24;
const USER_AGENT = 'Mozilla/5.0 (compatible; WebsitePreview/1.0)';

class MakeoverError extends Error {
  constructor(code, status = 422) { super(code); this.code = code; this.status = status; }
}

/* ---------- Address guard ---------- */
const blocked4 = new net.BlockList();
for (const [addr, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
  ['168.63.129.16', 32], // Azure's internal platform endpoint
]) blocked4.addSubnet(addr, bits, 'ipv4');
const global6 = new net.BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const blocked6 = new net.BlockList();
for (const [addr, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) blocked6.addSubnet(addr, bits, 'ipv6');

function isPublicAddress(ip) {
  const family = net.isIP(ip);
  if (family === 4) return !blocked4.check(ip, 'ipv4');
  if (family === 6) return global6.check(ip, 'ipv6') && !blocked6.check(ip, 'ipv6');
  return false;
}

/** Turns what a visitor typed into a URL, or throws. */
function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s || s.length > 2000) throw new MakeoverError('bad_url', 400);
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch (e) { throw new MakeoverError('bad_url', 400); }
  checkUrl(u);
  if (!net.isIP(u.hostname) && !/\.[a-z0-9-]{2,}\.?$/i.test(u.hostname)) throw new MakeoverError('bad_url', 400);
  u.hash = '';
  return u;
}
function checkUrl(u) {
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new MakeoverError('bad_url', 400);
  if (u.port || u.username || u.password) throw new MakeoverError('bad_url', 400);
}

function decodeBody(buf, encoding, limit) {
  const opts = { maxOutputLength: limit, finishFlush: zlib.constants.Z_SYNC_FLUSH };
  if (encoding === 'gzip' || encoding === 'x-gzip') return zlib.gunzipSync(buf, opts);
  if (encoding === 'deflate') return zlib.inflateSync(buf, opts);
  if (encoding === 'br') return zlib.brotliDecompressSync(buf, { maxOutputLength: limit });
  return buf;
}

/* ---------- Page parsing (regex-level: we only need a few fields) ---------- */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™', eacute: 'é', middot: '·', bull: '•' };
function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (all, e) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[e.toLowerCase()] || all;
  });
}
const clean = (s, max = 200) => {
  const t = decodeEntities(String(s == null ? '' : s).replace(/<[^>]{0,2000}>/g, ' ')).replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')}…` : t;
};
function attrs(tag) {
  const out = {};
  const re = /([a-z_:@][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  let m;
  while ((m = re.exec(tag))) {
    const k = m[1].toLowerCase();
    if (!(k in out)) out[k] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]{0,6000}>`, 'gi')) || [];
function between(html, name, from = 0) {
  const open = html.slice(from).search(new RegExp(`<${name}\\b`, 'i'));
  if (open < 0) return '';
  const start = from + open;
  const end = html.toLowerCase().indexOf(`</${name}`, start);
  return end < 0 ? '' : html.slice(start, end);
}
const absolute = (src, base) => {
  try {
    const u = new URL(String(src).trim(), base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch (e) { return ''; }
};

function jsonLd(html) {
  const nodes = [];
  const re = /<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script/gi;
  const walk = (n, depth) => {
    if (!n || typeof n !== 'object' || depth > 6 || nodes.length > 400) return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, depth + 1)); return; }
    if (n['@type']) nodes.push(n);
    for (const k of ['@graph', 'itemListElement', 'item', 'mainEntity', 'hasVariant']) walk(n[k], depth + 1);
  };
  let m;
  while ((m = re.exec(html))) { try { walk(JSON.parse(m[1]), 0); } catch (e) { /* ignore broken JSON-LD */ } }
  return nodes;
}
const isType = (n, ...types) => [].concat(n['@type']).some((t) => types.includes(String(t)));
const firstImage = (v) => {
  const x = Array.isArray(v) ? v[0] : v;
  return x && typeof x === 'object' ? x.url || x.contentUrl || '' : x || '';
};

/** Shop titles often carry search keywords after a bar: keep the product's name. */
const shortTitle = (t) => {
  const first = t.split(/\s+[|•]\s+/)[0];
  return first.length >= 8 ? first : t;
};

function money(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (!/^[A-Z]{3}$/.test(currency || '')) return '';
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en', {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
    }).format(n);
  } catch (e) { return ''; }
}

/** Saturated colours that the page's own CSS uses, most frequent first. */
function cssColours(html) {
  const count = new Map();
  const add = (r, g, b) => {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 60 || max < 70) return;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    count.set(hex, (count.get(hex) || 0) + 1);
  };
  const css = [...(html.match(/<style\b[\s\S]*?<\/style/gi) || []), ...(html.match(/\sstyle="[^"]*"/gi) || [])].join(' ').slice(0, 800000);
  for (const h of css.match(/#[0-9a-f]{6}\b/gi) || []) { const n = parseInt(h.slice(1), 16); add(n >> 16, (n >> 8) & 255, n & 255); }
  const vars = /--[\w-]*(?:color|colour|accent|primary|button)[\w-]*\s*:\s*(?:rgb\()?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi;
  let m;
  while ((m = vars.exec(css))) if (+m[1] < 256 && +m[2] < 256 && +m[3] < 256) add(+m[1], +m[2], +m[3]);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
}

const NAV_SKIP = /^(home|log ?in|sign ?in|sign ?up|register|account|my account|cart|bag|search|menu|close|wishlist|skip.*|track.*|en|hi|\W*|\d+)$/i;
const JUNK_IMAGE = /(sprite|spacer|pixel|blank|placeholder|loader|loading|icon|favicon|badge|payment|visa|flag|avatar|whatsapp|facebook|instagram|twitter|youtube|linkedin|google-play|app-store|1x1|\.svg)/i;

/** The part of "Page | Company" that looks most like the domain name. */
function titleName(parts, host) {
  const letters = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const domain = letters(host.split('.')[0]);
  const match = parts.find((p) => p.length <= 40 && domain.length > 2
    && (letters(p).startsWith(domain) || domain.startsWith(letters(p)) || letters(p.split(' ')[0]) === domain));
  if (match) return match;
  if (parts.length > 1) return parts[parts.length - 1];
  return parts[0] && parts[0].length <= 30 ? parts[0] : '';
}

function parsePage(html, base) {
  const head = html.slice(0, 400000);
  const metas = {};
  for (const t of tags(head, 'meta')) {
    const a = attrs(t);
    const k = (a.property || a.name || '').toLowerCase();
    if (k && a.content && !(k in metas)) metas[k] = a.content;
  }
  const body = html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  const ld = jsonLd(html);
  const org = ld.find((n) => isType(n, 'Organization', 'LocalBusiness', 'Store', 'OnlineStore', 'Restaurant', 'Hospital', 'MedicalClinic', 'Corporation'));
  const site = ld.find((n) => isType(n, 'WebSite'));
  const title = clean(between(head, 'title').replace(/^<title[^>]*>/i, ''), 140);
  const host = base.hostname.replace(/^www\./, '');
  const parts = title.split(/\s+[|–—·•-]\s+/).filter(Boolean);
  const name = clean(metas['og:site_name'] || (site && site.name) || (org && org.name) || titleName(parts, host) || host, 40);

  const headerHtml = between(body, 'header') || body.slice(0, 60000);
  const h1 = clean(between(body, 'h1').replace(/^<h1[^>]*>/i, ''), 70);
  const ogTitle = clean((metas['og:title'] || '').split(/\s+[|–—]\s+/)[0], 70);
  const notName = (s) => s && s.toLowerCase() !== name.toLowerCase();
  const headline = [h1, ogTitle, clean(parts[0] || '', 70)].find(notName) || name;
  const description = clean(metas['og:description'] || metas.description || (org && org.description) || '', 150);

  // Logo: structured data, then an <img> that says it's the logo, then the touch icon.
  let logo = org && firstImage(org.logo);
  if (!logo) {
    for (const t of tags(headerHtml, 'img')) {
      const a = attrs(t);
      if (/logo/i.test(`${a.class || ''} ${a.id || ''} ${a.alt || ''} ${a.src || ''}`)) { logo = a.src && !a.src.startsWith('data:') ? a.src : a['data-src'] || ''; if (logo) break; }
    }
  }
  let touchIcon = '';
  for (const t of tags(head, 'link')) { const a = attrs(t); if (/apple-touch-icon/i.test(a.rel || '') && a.href) { touchIcon = a.href; break; } }

  // Menu labels
  const nav = [];
  const navHtml = between(body, 'nav') || headerHtml;
  for (const src of [navHtml, headerHtml]) {
    const re = /<(a|summary)\b[^>]*>([\s\S]{1,1500}?)<\/\1>/gi;
    let m;
    while (nav.length < 5 && (m = re.exec(src))) {
      const label = clean(m[2], 60);
      if (label.length >= 2 && label.length <= 22 && !NAV_SKIP.test(label) && notName(label)
        && !nav.some((x) => x.toLowerCase() === label.toLowerCase())) nav.push(label);
    }
    if (nav.length >= 3) break;
  }

  const currency = (html.match(/Shopify\.currency\s*=\s*\{\s*"active"\s*:\s*"([A-Z]{3})"/) || [])[1]
    || metas['og:price:currency'] || metas['product:price:currency']
    || (html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/) || [])[1] || '';

  // Items from structured data
  const items = [];
  for (const n of ld) {
    if (!isType(n, 'Product')) continue;
    const offer = [].concat(n.offers || [])[0] || {};
    const image = absolute(firstImage(n.image), base);
    if (image && n.name) items.push({ title: clean(n.name, 90), price: money(offer.price ?? offer.lowPrice, offer.priceCurrency || currency), image });
  }

  // Otherwise the page's own pictures, labelled by their alt text
  const pictures = [];
  const seen = new Set();
  const addPicture = (src, label) => {
    const u = src && !src.startsWith('data:') ? absolute(src, base) : '';
    const key = u.replace(/[?#].*$/, '');
    if (!u || seen.has(key) || JUNK_IMAGE.test(key) || /logo/i.test(`${key} ${label}`)) return;
    seen.add(key);
    pictures.push({ title: label, price: '', image: u });
  };
  for (const t of tags(body, 'img')) {
    const a = attrs(t);
    if ((a.width && +a.width < 120) || (a.height && +a.height < 120)) continue;
    const set = (a.srcset || a['data-srcset'] || '').split(/,\s+/).map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
    const src = [a['data-src'], a['data-lazy-src'], a.src, set[Math.min(2, set.length - 1)]].find((s) => s && !s.startsWith('data:'));
    addPicture((src || '').replace(/_?\{width\}x?/, ''), clean(a.alt || '', 60));
    if (pictures.length >= 16) break;
  }
  if (metas['og:image'] && pictures.length < 3) addPicture(metas['og:image'], '');

  // Section headings label pictures without alt text, and stand in when there are no pictures
  const headings = [];
  for (const m of body.matchAll(/<h[23]\b[^>]*>([\s\S]{1,600}?)<\/h[23]>/gi)) {
    const h = clean(m[1], 60);
    if (h.length >= 4 && !headings.includes(h) && notName(h)) headings.push(h);
    if (headings.length >= 12) break;
  }

  return {
    name, headline, description, nav, currency, items, pictures, headings,
    logo: logo ? absolute(logo, base) : '',
    touchIcon: touchIcon ? absolute(touchIcon, base) : '',
    themeColor: /^#[0-9a-f]{6}$/i.test(metas['theme-color'] || '') ? metas['theme-color'].toLowerCase() : '',
    colors: cssColours(html),
    platform: /cdn\.shopify\.com|\/cdn\/shop\/|Shopify\.shop/.test(html) ? 'shopify' : /woocommerce/i.test(html) ? 'woocommerce' : '',
  };
}

/** The visitor's address, for rate limits. Azure's front end appends the real one as the last entry. */
function visitorAddress(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim().replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1');
  return fwd || req.socket.remoteAddress || '';
}

/** Runs parsePage off the main thread, with a hard time and memory limit. */
function parseInWorker(html, url) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: { html, url }, resourceLimits: { maxOldGenerationSizeMb: 128 } });
    const stop = (fn, v) => { clearTimeout(timer); worker.terminate(); fn(v); };
    const timer = setTimeout(() => stop(reject, new MakeoverError('unreadable')), PARSE_TIMEOUT);
    worker.once('message', (page) => stop(resolve, page));
    worker.once('error', () => stop(reject, new MakeoverError('unreadable')));
  });
}

/* ---------- Service ---------- */
function createMakeover({ isAllowedAddress = isPublicAddress, lookup = dns.lookup, secret = process.env.MAKEOVER_SECRET || crypto.randomBytes(32).toString('hex') } = {}) {
  const guardedLookup = (hostname, options, cb) => {
    lookup(hostname, { ...options, all: true }, (err, list) => {
      if (err) return cb(err);
      const ok = list.filter((a) => isAllowedAddress(a.address));
      if (!ok.length) return cb(new MakeoverError('blocked', 400));
      return options.all ? cb(null, ok) : cb(null, ok[0].address, ok[0].family);
    });
  };

  function request(u, { limit, timeout, accept }) {
    return new Promise((resolve, reject) => {
      const host = u.hostname.replace(/^\[|\]$/g, '');
      if (net.isIP(host) && !isAllowedAddress(host)) { reject(new MakeoverError('blocked', 400)); return; }
      let timer;
      const done = (fn, v) => { clearTimeout(timer); fn(v); };
      const req = (u.protocol === 'https:' ? https : http).request(u, {
        agent: false,
        lookup: guardedLookup,
        headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Encoding': 'gzip, br', 'Accept-Language': 'en-IN,en;q=0.8' },
      }, (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (c) => {
          size += c.length;
          if (size > limit) { req.destroy(); done(reject, new MakeoverError('too_large')); return; }
          chunks.push(c);
        });
        res.on('end', () => {
          try {
            const body = decodeBody(Buffer.concat(chunks), String(res.headers['content-encoding'] || '').toLowerCase(), limit * 2);
            done(resolve, { status: res.statusCode, headers: res.headers, body });
          } catch (e) { done(reject, new MakeoverError('unreadable')); }
        });
        res.on('error', () => done(reject, new MakeoverError('unreachable')));
      });
      timer = setTimeout(() => { req.destroy(); reject(new MakeoverError('timeout')); }, timeout);
      req.on('error', (e) => done(reject, e instanceof MakeoverError ? e : new MakeoverError('unreachable')));
      req.end();
    });
  }

  async function get(start, opts) {
    const deadline = Date.now() + opts.timeout;
    let u = start;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const left = deadline - Date.now();
      if (left <= 0) throw new MakeoverError('timeout');
      const res = await request(u, { ...opts, timeout: left });
      if (res.status >= 300 && res.status < 400 && res.headers.location) {
        try { u = new URL(res.headers.location, u); } catch (e) { throw new MakeoverError('unreachable'); }
        checkUrl(u);
        continue;
      }
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503) throw new MakeoverError('refused');
      if (res.status !== 200) throw new MakeoverError(res.status === 404 ? 'not_found' : 'unreachable');
      return { ...res, url: u };
    }
    throw new MakeoverError('unreachable');
  }

  const getJson = async (url) => {
    try {
      const res = await get(url, { limit: PAGE_LIMIT, timeout: EXTRA_TIMEOUT, accept: 'application/json' });
      return JSON.parse(res.body.toString('utf8'));
    } catch (e) { return null; }
  };

  /** Shopify and WooCommerce publish their product list as JSON: cleaner than the HTML. */
  async function storeItems(platform, base, currency) {
    if (platform === 'shopify') {
      const coll = base.pathname.match(/\/collections\/([^/]+)/);
      const paths = coll ? [`/collections/${coll[1]}/products.json?limit=12`] : ['/collections/frontpage/products.json?limit=12', '/products.json?limit=12'];
      for (const p of paths) {
        const data = await getJson(new URL(p, base));
        const list = ((data && data.products) || []).filter((x) => x && x.images && x.images[0] && x.images[0].src);
        if (list.length >= 3) {
          return list.map((x) => {
            const v = (x.variants || [])[0] || {};
            const was = Number(v.compare_at_price) > Number(v.price) ? v.compare_at_price : 0;
            const img = absolute(x.images[0].src, base);
            return { title: clean(x.title, 90), price: money(v.price, currency), was: money(was, currency), image: img ? `${img}${img.includes('?') ? '&' : '?'}width=800` : '' };
          });
        }
      }
    }
    if (platform === 'woocommerce') {
      const data = await getJson(new URL('/wp-json/wc/store/v1/products?per_page=12', base));
      if (Array.isArray(data)) {
        return data.filter((x) => x && x.images && x.images[0]).map((x) => {
          const p = x.prices || {};
          const div = 10 ** (Number(p.currency_minor_unit) || 0);
          const was = Number(p.regular_price) > Number(p.price) ? p.regular_price / div : 0;
          return { title: clean(x.name, 90), price: money(p.price / div, p.currency_code), was: money(was, p.currency_code), image: absolute(x.images[0].src, base) };
        });
      }
    }
    return [];
  }

  const sign = (u) => crypto.createHmac('sha256', secret).update(u).digest('base64url').slice(0, 32);
  const signed = (u) => (u ? `/api/makeover/image?u=${encodeURIComponent(u)}&s=${sign(u)}` : '');

  const cache = new Map();
  async function preview(input) {
    const target = normalizeUrl(input);
    const hit = cache.get(target.href);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

    const opts = { limit: PAGE_LIMIT, timeout: PAGE_TIMEOUT, accept: 'text/html,application/xhtml+xml' };
    const res = await get(target, opts).catch((e) => {
      // Typed without https:// and nothing answers there: try plain http.
      if (e.code !== 'unreachable' || /^\s*https:/i.test(input)) throw e;
      return get(new URL(target.href.replace(/^https:/, 'http:')), opts);
    });
    if (!/html/i.test(res.headers['content-type'] || 'text/html')) throw new MakeoverError('not_a_page');
    const page = await parseInWorker(res.body.toString('utf8'), res.url.href);

    let items = await storeItems(page.platform, res.url, page.currency);
    if (items.length < 3 && page.items.length >= 2) items = page.items;
    const isStore = items.length >= 2;
    if (!isStore) {
      let h = 0;
      items = page.pictures.map((p) => ({ ...p, title: p.title || page.headings[h++] || page.name }));
    }
    items = items.filter((x) => x.image && x.title).slice(0, MAX_ITEMS);

    const data = {
      url: res.url.href,
      host: res.url.hostname.replace(/^www\./, ''),
      kind: isStore ? 'store' : 'site',
      name: page.name,
      headline: page.headline,
      description: page.description,
      nav: page.nav,
      logo: signed(page.logo),
      icon: signed(page.touchIcon),
      themeColor: page.themeColor,
      colors: page.colors,
      items: items.map((x) => ({ title: shortTitle(x.title), price: x.price || '', was: x.was || '', image: signed(x.image) })),
      headings: page.headings.slice(0, 6),
    };
    cache.delete(target.href);
    cache.set(target.href, { at: Date.now(), data });
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return data;
  }

  /* ---------- Rate limit (per visitor) ---------- */
  const visits = new Map();
  function limited(req) {
    const who = visitorAddress(req);
    const now = Date.now();
    if (visits.size > 5000) for (const [k, v] of visits) if (now - v.start > RATE_WINDOW) visits.delete(k);
    const v = visits.get(who);
    if (!v || now - v.start > RATE_WINDOW) { visits.set(who, { start: now, n: 1 }); return false; }
    return ++v.n > RATE_MAX;
  }

  let pages = 0;
  let images = 0;

  async function handlePreview(req, res, params) {
    const send = (status, body) => {
      const buf = Buffer.from(JSON.stringify(body));
      res.writeHead(status, { 'Content-Type': 'application/json; charset=UTF-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' });
      res.end(buf);
    };
    if (limited(req)) { send(429, { error: 'rate_limited' }); return; }
    if (pages >= MAX_PARALLEL_PAGES) { send(503, { error: 'busy' }); return; }
    pages++;
    try {
      send(200, await preview(params.get('url')));
    } catch (e) {
      if (!(e instanceof MakeoverError)) console.error('makeover:', e);
      send(e instanceof MakeoverError ? e.status : 500, { error: e instanceof MakeoverError ? e.code : 'failed' });
    } finally { pages--; }
  }

  async function handleImage(req, res, params) {
    const fail = (status) => { res.writeHead(status, { 'Cache-Control': 'no-store' }); res.end(); };
    const u = params.get('u') || '';
    const given = Buffer.from(params.get('s') || '');
    const want = Buffer.from(sign(u));
    if (!u || given.length !== want.length || !crypto.timingSafeEqual(given, want)) { fail(403); return; }
    if (images >= MAX_PARALLEL_IMAGES) { fail(503); return; }
    images++;
    try {
      const url = new URL(u);
      checkUrl(url);
      const img = await get(url, { limit: IMAGE_LIMIT, timeout: PAGE_TIMEOUT, accept: 'image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8' });
      const type = String(img.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!/^image\/(png|jpe?g|webp|gif|avif|svg\+xml)$/.test(type)) { fail(415); return; }
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': img.body.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        // An SVG opened directly must not run scripts on our origin.
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      });
      res.end(img.body);
    } catch (e) { fail(502); } finally { images--; }
  }

  /** Returns true when the request was for this API. */
  function handle(req, res) {
    const [pathname, query = ''] = req.url.split('?');
    if (pathname !== '/api/makeover' && pathname !== '/api/makeover/image') return false;
    if (req.method !== 'GET') { res.writeHead(405, { Allow: 'GET' }); res.end(); return true; }
    const params = new URLSearchParams(query);
    (pathname === '/api/makeover' ? handlePreview : handleImage)(req, res, params);
    return true;
  }

  return { handle, preview };
}

if (!isMainThread && workerData && typeof workerData.html === 'string') {
  parentPort.postMessage(parsePage(workerData.html, new URL(workerData.url)));
}

module.exports = { createMakeover, isPublicAddress, normalizeUrl, parsePage, visitorAddress };
