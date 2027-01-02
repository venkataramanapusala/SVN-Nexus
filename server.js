/**
 * Minimal static file server for Azure App Service (Linux, Node runtime).
 *
 * Azure App Service does not serve plain HTML/CSS/JS files unless a process
 * is actually listening on the port Azure assigns (process.env.PORT).
 * Having a package.json + this server lets Azure's Oryx build system
 * auto-detect a Node app and run `npm start` automatically, without
 * needing a manually configured startup command.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { createMakeover } = require('./makeover-api.js');
const { createSite, watchTrial } = require('./render.js');
const { createChat } = require('./chat-api.js');
const config = require('./site-config.json');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=UTF-8',
  '.txt': 'text/plain; charset=UTF-8',
  '.webmanifest': 'application/manifest+json',
};

/*
 * Caching
 * - Every deploy gets a BUILD_ID (hash of the site's CSS, JS and images). pages
 *   reference assets as "file?v={{V}}"; render.js swaps in the BUILD_ID, and the
 *   import map in index.html does the same for the JS modules the hero imports.
 *   Versioned URLs (?v=...) are cached for a year: a new deploy means new URLs, so a
 *   browser can never mix an old stylesheet or script with new HTML.
 * - Unversioned HTML/CSS/JS always revalidate (ETag → 304), other files for a day.
 */
const sha1 = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

function computeBuildId() {
  const files = ['style.css', 'script.js'];
  for (const dir of ['assets']) {
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      if (/\.(js|css|webp|png|jpg|svg)$/.test(f)) files.push(path.join(dir, f));
    }
  }
  const h = crypto.createHash('sha1');
  for (const f of files.sort()) {
    try { h.update(f); h.update(fs.readFileSync(path.join(ROOT, f))); } catch (e) { /* skip */ }
  }
  return h.digest('hex').slice(0, 10);
}
const BUILD_ID = computeBuildId();

const REVALIDATE = new Set(['.html', '.css', '.js', '.json', '.webmanifest']);
function cacheHeader(ext, versioned) {
  if (versioned && ext !== '.html') return 'public, max-age=31536000, immutable';
  if (REVALIDATE.has(ext)) return 'no-cache';
  if (ext === '.xml' || ext === '.txt') return 'public, max-age=3600';
  return 'public, max-age=86400';
}

// Text assets are compressed (Brotli or gzip) and cached in memory per version.
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.xml', '.txt', '.webmanifest']);
const compressedCache = new Map();

function compressed(file, etag, content, encoding) {
  const key = `${file}|${etag}|${encoding}`;
  if (!compressedCache.has(key)) {
    const out = encoding === 'br'
      ? zlib.brotliCompressSync(content, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
      : zlib.gzipSync(content, { level: 9 });
    compressedCache.set(key, out);
  }
  return compressedCache.get(key);
}

const makeover = createMakeover(); // website makeover preview: /api/makeover
const trial = watchTrial(config.trial);
const chat = createChat(ROOT, config, trial); // chat assistant: /api/chat
const site = createSite(ROOT, config, BUILD_ID, { chatLive: chat.live }); // index.html and pages/

// The only files on disk that visitors can request.
const isPublicFile = (p) => p === '/style.css' || p === '/script.js' || p === '/robots.txt' || p.startsWith('/assets/');

function send(req, res, { status = 200, ext, content, cache, key }) {
  const etag = `"${sha1(content).slice(0, 16)}"`;
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': cache,
    'ETag': etag,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Vary': 'Accept-Encoding',
  };
  if (status === 200 && req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  let body = content;
  const accept = String(req.headers['accept-encoding'] || '');
  if (COMPRESSIBLE.has(ext) && content.length > 1024) {
    const encoding = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
    if (encoding) {
      body = compressed(key, etag, content, encoding);
      headers['Content-Encoding'] = encoding;
    }
  }
  headers['Content-Length'] = body.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

const server = http.createServer((req, res) => {
  if (makeover.handle(req, res) || chat.handle(req, res)) return;

  const [rawPath, query = ''] = req.url.split('?');
  let requested;
  try {
    requested = path.posix.normalize(decodeURIComponent(rawPath));
  } catch (e) { // malformed %-encoding must not crash the server
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  // One address per page: /index.html, /page.html and /page/ go to the clean URL.
  const clean = requested.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1');
  const html = site.page(clean, trial);
  if (html !== null) {
    if (clean !== requested) {
      res.writeHead(301, { Location: clean + (query ? `?${query}` : '') });
      res.end();
      return;
    }
    send(req, res, { ext: '.html', content: Buffer.from(html), cache: cacheHeader('.html'), key: clean });
    return;
  }
  if (requested === '/sitemap.xml') {
    send(req, res, { ext: '.xml', content: Buffer.from(site.sitemap), cache: cacheHeader('.xml'), key: requested });
    return;
  }

  const notFound = () => send(req, res, { status: 404, ext: '.html', content: Buffer.from(site.page('/404', trial)), cache: 'no-cache', key: '/404' });
  if (!isPublicFile(requested)) { notFound(); return; }
  fs.readFile(path.join(ROOT, requested), (err, content) => {
    if (err) { notFound(); return; }
    const ext = path.extname(requested).toLowerCase();
    send(req, res, { ext, content, cache: cacheHeader(ext, /(^|&)v=/.test(query)), key: requested });
  });
});

server.listen(PORT, () => {
  console.log(`SVN Nexus website is running on port ${PORT} (build ${BUILD_ID})`);
});
