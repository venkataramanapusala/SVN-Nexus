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
 * - Every deploy gets a BUILD_ID (hash of the site's CSS, JS and images). index.html
 *   references assets as "file?v=__V__"; the server swaps in the BUILD_ID, and the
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

// Text assets are compressed (Brotli or gzip) and cached in memory per file version.
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.xml', '.txt', '.webmanifest']);
const compressedCache = new Map();

function compressed(filePath, mtimeMs, content, encoding) {
  const key = `${filePath}|${mtimeMs}|${encoding}`;
  if (!compressedCache.has(key)) {
    const out = encoding === 'br'
      ? zlib.brotliCompressSync(content, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
      : zlib.gzipSync(content, { level: 9 });
    compressedCache.set(key, out);
  }
  return compressedCache.get(key);
}

const makeover = createMakeover(); // website makeover preview: /api/makeover

const server = http.createServer((req, res) => {
  if (makeover.handle(req, res)) return;

  const [rawPath, query = ''] = req.url.split('?');
  let requestedPath;
  try {
    requestedPath = decodeURIComponent(rawPath);
  } catch (e) { // malformed %-encoding must not crash the server
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const versioned = /(^|&)v=/.test(query);
  let filePath = path.join(ROOT, requestedPath === '/' ? 'index.html' : requestedPath);

  // Prevent path traversal outside the project root.
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    let mtimeMs = stats && stats.isFile() ? stats.mtimeMs : 0;
    if (err || !stats.isFile()) {
      // Fall back to index.html for unknown routes (simple SPA-friendly behavior).
      filePath = path.join(ROOT, 'index.html');
      mtimeMs = 0;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }
      if (ext === '.html') content = Buffer.from(content.toString('utf8').replace(/__V__/g, BUILD_ID));
      const etag = `"${sha1(content).slice(0, 16)}"`;
      const headers = {
        'Content-Type': contentType,
        'Cache-Control': cacheHeader(ext, versioned),
        'ETag': etag,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Vary': 'Accept-Encoding',
      };
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
      let body = content;
      const accept = String(req.headers['accept-encoding'] || '');
      if (COMPRESSIBLE.has(ext) && content.length > 1024) {
        const encoding = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
        if (encoding) {
          body = compressed(filePath, `${mtimeMs}|${etag}`, content, encoding);
          headers['Content-Encoding'] = encoding;
        }
      }
      headers['Content-Length'] = body.length;
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : body);
    });
  });
});

server.listen(PORT, () => {
  console.log(`SVN Nexus website is running on port ${PORT} (build ${BUILD_ID})`);
});
