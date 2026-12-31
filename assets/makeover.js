/* ==========================================================================
   SVN Nexus — "See your own website in 3D"

   Sends the visitor's web address to /api/makeover, then rebuilds the first
   screen of that page: their logo, menu, headline and colours as HTML, their
   products or photos as a 3D carousel (makeover-stage.js, loaded on demand).
   A link such as /?site=example.com#makeover opens a preview directly.
   ========================================================================== */

const $ = (id) => document.getElementById(id);
const form = $('makeoverForm');
const input = $('makeoverUrl');
const statusEl = $('makeoverStatus');
const result = $('makeoverResult');
const button = form.querySelector('button');
const buttonLabel = button.querySelector('.btn-label');
const LABEL = buttonLabel.textContent;

const ERRORS = {
  bad_url: "That doesn't look like a web address. Try something like yourwebsite.com.",
  blocked: "That address isn't a public website. Try something like yourwebsite.com.",
  not_found: "That page doesn't exist on the website. Try the home page address.",
  not_a_page: 'That link opens a file, not a web page. Try the home page address.',
  refused: "This website doesn't let us read it automatically. Send us the address below and we'll make your preview by hand.",
  timeout: 'The website took too long to answer. Try again, or try another page on it.',
  unreachable: "We couldn't open that website. Check the address and try again.",
  rate_limited: "You've made a lot of previews in a short time. Try again in a few minutes.",
  busy: 'Many previews are being made right now. Try again in a minute.',
  empty: "We couldn't find photos or headings to build with on that page. Try a page that shows your products or work.",
  other: "We couldn't make a preview of that page. Try another page on the website.",
};

/* ---------- Colour: one brand colour → a full palette ---------- */
function toHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}
const vivid = (hex) => { const c = toHsl(hex); return c.s > 0.28 && c.l > 0.12 && c.l < 0.9; };

/** The strongest hue in an image, or '' when it is grey. */
function imageColour(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 48, 48);
  const d = ctx.getImageData(0, 0, 48, 48).data;
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma < 50) continue;
    const { h } = toHsl(`#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`);
    const bin = bins[Math.floor(h / 15) % 24];
    bin.w += chroma; bin.r += r * chroma; bin.g += g * chroma; bin.b += b * chroma;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (best.w < 1500) return '';
  return `#${[best.r, best.g, best.b].map((v) => Math.round(v / best.w).toString(16).padStart(2, '0')).join('')}`;
}

function palette(hex) {
  const { h, s } = toHsl(hex);
  // Greens and cyans turn neon at full strength.
  const sat = Math.round(Math.min(h > 90 && h < 200 ? 0.5 : 0.85, Math.max(0.42, s)) * 100);
  // Yellows and greens look far lighter than blues at the same HSL lightness.
  // Dark yellow turns to mustard, so yellow brands get near-black buttons.
  const bright = h > 40 && h < 190;
  const c = (l, k = 1) => `hsl(${Math.round(h)} ${Math.round(sat * k)}% ${l}%)`;
  return { bg1: c(97), bg2: c(86), bg3: c(74, 0.95), solid: h > 38 && h < 78 ? c(12, 0.6) : c(bright ? 28 : 42), ink: c(13, 0.6), soft: c(30, 0.45), podium: c(bright ? 46 : 60), hue: h };
}

/* ---------- Loading ---------- */
const loadImage = (src) => new Promise((resolve) => {
  if (!src) { resolve(null); return; }
  const img = new Image();
  img.onload = () => resolve(img.naturalWidth || img.width ? img : null);
  img.onerror = () => resolve(null);
  img.src = src;
});

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle('is-error', isError);
}
function setBusy(busy) {
  button.disabled = busy;
  button.setAttribute('aria-busy', String(busy));
  buttonLabel.textContent = busy ? 'Building…' : LABEL;
}

let stage = null;
let run = 0;

async function build(address) {
  const id = ++run;
  setBusy(true);
  setStatus('Reading your website…');
  const slow = setTimeout(() => { if (id === run) setStatus('Still reading. Some websites take a few seconds…'); }, 4500);
  try {
    const res = await fetch(`/api/makeover?url=${encodeURIComponent(address)}`);
    const site = await res.json().catch(() => ({ error: 'other' }));
    clearTimeout(slow);
    if (!res.ok) throw Object.assign(new Error('makeover'), { code: site.error });
    if (id !== run) return;

    setStatus(site.items.length ? `Setting up ${site.name} in 3D…` : `Setting up ${site.name}…`);
    const [logo, icon, stageModule, ...photos] = await Promise.all([
      loadImage(site.logo), loadImage(site.icon),
      import('/assets/makeover-stage.js'),
      ...site.items.map((x) => loadImage(x.image)),
    ]);
    if (id !== run) return;

    // Tiny pictures are icons, not photos. Pages without usable photos show their headings instead.
    let items = site.items.map((x, i) => ({ ...x, img: photos[i] }))
      .filter((x) => x.img && Math.min(x.img.naturalWidth, x.img.naturalHeight) >= 100);
    if (items.length < 2) items = [...items, ...site.headings.map((title) => ({ title, price: '', was: '', img: null }))].slice(0, 6);
    if (!items.length) throw Object.assign(new Error('makeover'), { code: 'empty' });

    const brand = [site.themeColor, logo && imageColour(logo), icon && imageColour(icon), ...site.colors, ...items.map((x) => x.img && imageColour(x.img))]
      .find((c) => c && vivid(c)) || '#4f46e5';

    await show(site, items, logo || icon, palette(brand), stageModule);
    setStatus('');
    if (typeof window.gtag === 'function') window.gtag('event', 'makeover_shown');
  } catch (err) {
    clearTimeout(slow);
    if (id !== run) return;
    if (!err.code) console.error(err);
    setStatus(ERRORS[err.code] || ERRORS.other, true);
  } finally {
    if (id === run) setBusy(false);
  }
}

/* ---------- The rebuilt page ---------- */
async function show(site, items, logo, colours, { createStage }) {
  const win = $('mkWindow');
  for (const [k, v] of Object.entries(colours)) if (k !== 'hue') win.style.setProperty(`--mk-${k}`, v);
  $('mkAddress').textContent = site.host;

  const brand = $('mkBrand');
  brand.replaceChildren();
  const wide = logo && logo.naturalWidth / logo.naturalHeight > 1.6;
  if (logo) {
    const img = new Image();
    img.src = logo.src;
    img.alt = wide ? site.name : '';
    brand.append(img);
    brand.classList.toggle('on-dark', isPale(logo));
  } else brand.classList.remove('on-dark');
  if (!wide) brand.append(site.name);

  $('mkLinks').replaceChildren(...site.nav.slice(0, 5).map((label) => Object.assign(document.createElement('span'), { textContent: label })));
  $('mkHeadline').textContent = site.headline;
  $('mkDesc').textContent = site.description;
  $('mkDesc').hidden = !site.description;

  const store = site.kind === 'store';
  let bag = 0;
  $('mkBag').hidden = !store;
  $('mkBagCount').textContent = '0';
  const buy = $('mkBuy');
  buy.textContent = store ? 'Add to cart' : 'Show the next one';

  const onChange = (i) => {
    const it = items[i];
    const box = $('mkItem');
    $('mkItemTitle').textContent = it.title;
    const price = $('mkItemPrice');
    price.replaceChildren(it.price || '');
    if (it.was) price.append(Object.assign(document.createElement('s'), { textContent: it.was }));
    price.hidden = !it.price;
    box.classList.remove('is-changing');
    void box.offsetWidth; // restart the entrance animation
    box.classList.add('is-changing');
  };

  $('mkNote').textContent = `An automatic concept made from public content on ${site.host}. In a real project we design every page with you.`;
  result.hidden = false;
  if (stage) stage.dispose();
  stage = null;
  $('mkStage').replaceChildren();

  stage = await createStage($('mkStage'), items, { palette: colours, onChange });
  win.classList.toggle('is-flat', stage.flat);

  $('mkPrev').onclick = () => stage.go(-1);
  $('mkNext').onclick = () => stage.go(1);
  buy.onclick = () => {
    if (!store) { stage.go(1); return; }
    stage.hop();
    bag += 1;
    $('mkBagCount').textContent = String(bag);
    const el = $('mkBag');
    el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop');
  };

  $('mkCta').dataset.site = site.url;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  win.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
}

/** White logos (made for dark headers) need a dark plate to stay visible. */
function isPale(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let sum = 0, n = 0, clear = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 100) { clear++; continue; }
    sum += (d[i] + d[i + 1] + d[i + 2]) / 3; n++;
  }
  return n > 0 && clear > 100 && sum / n > 215;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = input.value.trim();
  if (!v) { setStatus('Enter your website address first.', true); input.focus(); return; }
  build(v);
});

// The hero's "View my site in 3D" bar runs the same preview.
const heroForm = $('heroTry');
if (heroForm) {
  heroForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('heroUrl').value.trim();
    if (!v) { $('heroUrl').focus(); return; }
    input.value = v;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('makeover').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    build(v);
  });
  // On phones the floating WhatsApp button would cover the bar.
  new IntersectionObserver(([e]) => document.body.classList.toggle('hero-try-in-view', e.isIntersecting)).observe(heroForm);
}

// Offer the free website check for the same site.
const auditSite = $('auditSite');
if (auditSite) form.addEventListener('submit', () => { if (!auditSite.value.trim()) auditSite.value = input.value.trim(); });

// Carry the address into the enquiry, unless the visitor already wrote something.
$('mkCta').addEventListener('click', (e) => {
  const message = $('message');
  if (message && !message.value.trim()) message.value = `I saw the 3D preview of ${e.currentTarget.dataset.site} and would like to talk about building it.`;
});

const shared = new URLSearchParams(window.location.search).get('site');
if (shared) { input.value = shared; build(shared); }

// On narrower screens the floating WhatsApp button would cover the preview's own buttons.
new IntersectionObserver(([e]) => document.body.classList.toggle('mk-in-view', e.isIntersecting), { threshold: 0.35 }).observe($('mkWindow'));
