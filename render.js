/**
 * Page rendering. No dependencies, no build step: server.js calls createSite() once
 * at startup and serves what it returns.
 *
 * - index.html and pages/**.html hold the content. A page starts with a JSON comment
 *   (title, description, lang, faq...) and is wrapped in pages/_layout.html.
 * - Files starting with "_" are partials: {{> header}} inserts pages/_header.html.
 * - {{name}} inserts a value from the context below. {{#if name}}…{{else}}…{{/if}} chooses.
 *   Conditions do not nest.
 * - Everything the owner may change (keys, prices, reviews, address) is in site-config.json.
 *   A section whose values are missing is left out, so no placeholder can reach the live site.
 */
const fs = require('fs');
const path = require('path');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// "<" must not end the script element early.
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const LANGS = { en: { path: '/', tag: 'en-IN', label: 'English' }, te: { path: '/te', tag: 'te-IN', label: 'తెలుగు' }, hi: { path: '/hi', tag: 'hi-IN', label: 'हिन्दी' } };

function createSite(root, config, version) {
  const dir = path.join(root, 'pages');
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const strings = JSON.parse(read('_strings.json'));
  const partials = {};
  const pages = [];

  (function walk(sub) {
    for (const f of fs.readdirSync(path.join(dir, sub), { withFileTypes: true })) {
      const rel = path.posix.join(sub, f.name);
      if (f.isDirectory()) walk(rel);
      else if (!f.name.endsWith('.html')) continue;
      else if (f.name.startsWith('_')) partials[f.name.slice(1, -5)] = read(rel);
      else {
        const m = read(rel).match(/^<!--(\{[\s\S]*?\})-->\s*([\s\S]*)$/);
        if (!m) throw new Error(`pages/${rel} must start with a <!--{ JSON }--> comment`);
        pages.push({ route: `/${rel.slice(0, -5)}`.replace(/\/index$/, ''), body: m[2], lang: 'en', ...JSON.parse(m[1]) });
      }
    }
  })('');
  pages.push({ route: '/', lang: 'en', home: true, body: fs.readFileSync(path.join(root, 'index.html'), 'utf8') });

  const wa = (text) => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`;
  const address = {
    '@type': 'PostalAddress',
    ...(config.address.street && { streetAddress: config.address.street }),
    addressLocality: 'Hyderabad',
    addressRegion: 'Telangana',
    ...(config.address.postalCode && { postalCode: config.address.postalCode }),
    addressCountry: 'IN',
  };
  const business = { '@id': `${config.siteUrl}/#business` };

  function packagesHtml() {
    return config.packages.map((p) => `
          <article class="card plan${p.popular ? ' is-popular' : ''}">
            <h3>${esc(p.name)}</h3>
            <p class="plan-for">${esc(p.for)}</p>
            <p class="plan-price">${p.startingFrom ? `<span>Starting from</span><strong>${rupees(p.startingFrom)}</strong>` : '<span>Priced for your project</span><strong>Fixed quote in 48 hours</strong>'}</p>
            <ul class="ticks">${p.features.map((f) => `<li>${icon('check')}${esc(f)}</li>`).join('')}</ul>
            <a href="#contact" class="btn ${p.popular ? 'btn-primary' : 'btn-outline'} btn-block" data-project-type="${esc(p.projectType)}" data-package="${esc(p.name)}" data-cta="pricing-${esc(p.name.toLowerCase())}">Get my ${esc(p.name)} quote</a>
          </article>`).join('');
  }

  // Only stories with the client's own words or a real result are shown.
  function storiesHtml() {
    return config.clientStories.filter((s) => s.client && (s.quote || s.result)).map((s) => `
          <article class="card story">
            ${s.image ? `<img src="/${esc(s.image)}?v=${version}" alt="${esc(s.client)} website" loading="lazy" decoding="async" width="1200" height="750" />` : ''}
            <div class="story-body">
              ${s.result ? `<p class="story-result">${esc(s.result)}</p>` : ''}
              ${s.quote ? `<blockquote><p>${esc(s.quote)}</p></blockquote>` : ''}
              <p class="story-who"><strong>${esc(s.person || s.client)}</strong>${s.person ? `<span>${esc(s.role ? `${s.role}, ` : '')}${esc(s.client)}</span>` : ''}</p>
              ${s.url ? `<a class="text-link" href="${esc(s.url)}" target="_blank" rel="noopener">Visit the website ${icon('arrow')}</a>` : ''}
            </div>
          </article>`).join('');
  }

  function analyticsHtml() {
    if (!config.ga4Id) return '';
    const id = json(config.ga4Id);
    // No ad cookies anywhere; no analytics cookies for visitors from the EEA, UK and Switzerland.
    const eu = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];
    const no = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
    return `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}`
      + `gtag('consent','default',${json({ ...no, analytics_storage: 'denied', region: eu })});gtag('consent','default',${json({ ...no, analytics_storage: 'granted' })});`
      + `gtag('js',new Date());gtag('config',${id});</script>\n  <script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.ga4Id)}"></script>`;
  }

  function schema(p) {
    const url = config.siteUrl + p.route;
    const graph = [];
    if (p.kind === 'service') graph.push({ '@type': 'Service', name: p.service || p.title, description: p.description, url, provider: business, areaServed: [{ '@type': 'City', name: 'Hyderabad' }, { '@type': 'Country', name: 'India' }] });
    if (p.kind === 'guide') graph.push({ '@type': 'Article', headline: p.h1 || p.title, description: p.description, url, datePublished: p.date, dateModified: p.date, inLanguage: 'en-IN', image: `${config.siteUrl}/assets/og-image.jpg`, author: { '@id': `${config.siteUrl}/#organization` }, publisher: { '@type': 'Organization', '@id': `${config.siteUrl}/#organization`, name: 'SVN Nexus' } });
    if (p.crumbs) {
      const list = [['Home', '/'], ...p.crumbs, [p.crumb || p.title, p.route]];
      graph.push({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, r], i) => ({ '@type': 'ListItem', position: i + 1, name, item: config.siteUrl + r })) });
    }
    if (p.faq) graph.push({ '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
    return graph.length ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>` : '';
  }

  const guides = pages.filter((p) => p.kind === 'guide').sort((a, b) => a.order - b.order);
  const shared = {
    V: version,
    packages: packagesHtml(),
    stories: storiesHtml(),
    analytics: analyticsHtml(),
    searchConsole: config.searchConsoleToken ? `<meta name="google-site-verification" content="${esc(config.searchConsoleToken)}" />` : '',
    formKey: esc(config.web3formsKey),
    whatsappNumber: esc(config.whatsapp),
    hasAnalytics: Boolean(config.ga4Id),
    schemaAddress: json(address),
    schemaSameAs: config.googleBusinessProfileUrl ? `"sameAs": ${json([config.googleBusinessProfileUrl])},` : '',
    addressLine: esc([config.address.street, 'Hyderabad, Telangana', config.address.postalCode].filter(Boolean).join(', ') + ', India'),
    guideCards: guides.map((g) => `<a class="card guide-card" href="${g.route}"><h3>${esc(g.h1)}</h3><p>${esc(g.description)}</p><span class="text-link">Read the guide ${icon('arrow')}</span></a>`).join('\n'),
  };

  const flat = (o, prefix, out = {}) => {
    for (const [k, v] of Object.entries(o)) out[`${prefix}.${k}`] = v;
    return out;
  };

  function render(p, trial) {
    const t = strings[p.lang];
    const ctx = {
      ...shared,
      ...flat(strings.en, 't'), ...flat(t, 't'),
      home: p.home ? '' : LANGS[p.lang].path === '/' ? '/' : LANGS[p.lang].path,
      isHome: Boolean(p.home),
      isEnglish: p.lang === 'en',
      htmlLang: LANGS[p.lang].tag,
      title: esc(p.title), description: esc(p.description), h1: esc(p.h1),
      canonical: config.siteUrl + p.route,
      robots: p.noindex ? 'noindex' : 'index, follow, max-image-preview:large',
      alternates: p.home || p.route === LANGS[p.lang].path
        ? [...Object.values(LANGS).map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${config.siteUrl}${l.path}" />`), `<link rel="alternate" hreflang="x-default" href="${config.siteUrl}/" />`].join('\n  ')
        : '',
      languages: Object.entries(LANGS).map(([k, l]) => `<a href="${l.path}" lang="${k}" hreflang="${l.tag}"${k === p.lang ? ' aria-current="true"' : ''}>${l.label}</a>`).join(''),
      schema: schema(p),
      faq: (p.faq || []).map(([q, a], i) => `<details class="faq-item"${i ? '' : ' open'}><summary><h3>${esc(q)}</h3><span class="faq-icon" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join('\n'),
      trialLive: trial.live,
      limit: trial.limit,
    };
    const fill = (s) => s
      .replace(/\{\{> ([\w-]+)\}\}/g, (_, n) => { if (!(n in partials)) throw new Error(`${p.route}: no partial _${n}.html`); return fill(partials[n]); })
      .replace(/\{\{#if ([\w.]+)\}\}([\s\S]*?)(?:\{\{else\}\}([\s\S]*?))?\{\{\/if\}\}/g, (_, k, a, b = '') => (ctx[k] ? a : b))
      // {{trial:hero}}: link to the free trial, or to a WhatsApp chat about it while the trial is closed.
      .replace(/\{\{trial:([\w-]+)\}\}/g, (_, where) => esc(trial.live ? `${config.trial.url}?utm_source=svnnexus.com&utm_medium=website&utm_content=${where}` : wa(ctx['t.trialAsk'])))
      .replace(/\{\{wa:([\w.]+)\}\}/g, (_, k) => esc(wa(ctx[k])))
      .replace(/\{\{([\w.]+)\}\}/g, (_, k) => { if (!(k in ctx)) throw new Error(`${p.route}: unknown value {{${k}}}`); return ctx[k]; });
    const body = fill(p.body);
    return p.home ? body : fill(partials.layout).replace('<!--content-->', () => body);
  }

  // Each page is rendered once per trial state.
  const byRoute = new Map(pages.map((p) => [p.route, p]));
  const cache = new Map();
  function page(route, trial) {
    const p = byRoute.get(route);
    if (!p) return null;
    const key = `${route}|${trial.live}|${trial.limit}`;
    if (!cache.has(key)) cache.set(key, render(p, trial));
    return cache.get(key);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => !p.noindex).sort((a, b) => a.route.localeCompare(b.route)).map((p) => `  <url><loc>${config.siteUrl}${p.route}</loc>${p.date ? `<lastmod>${p.date}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;

  return { page, sitemap, routes: [...byRoute.keys()] };
}

/**
 * Is the NexusAI free trial open? Asks the API every five minutes, so the site's buttons
 * switch to the trial by themselves when it opens, and back to WhatsApp if it closes.
 * trial.mode in site-config.json: "auto", "on" or "off".
 */
function watchTrial({ mode, statusUrl, limit }, { every = 5 * 60 * 1000 } = {}) {
  const state = { live: mode === 'on', limit };
  if (mode !== 'auto') return state;
  async function check() {
    try {
      const res = await fetch(statusUrl, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (res.status === 404) state.live = false; // this API version has no trial
      if (!res.ok) return;
      const body = await res.json();
      const c = body && body.data ? body.data : body;
      state.live = Boolean(c && c.enabled);
      if (state.live && Number.isInteger(c.limit) && c.limit > 0) state.limit = c.limit;
    } catch (e) { /* unreachable: keep the last known state */ }
  }
  check();
  setInterval(check, every).unref();
  return state;
}

module.exports = { createSite, watchTrial };
