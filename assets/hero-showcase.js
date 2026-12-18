/* ==========================================================================
   SVN Nexus — hero showcase: rotates the device screens through four
   animated sample sites (clothing store, café, hospital, e-commerce).

   createShowcaseScreen(layout, pixelWidth, offset) has the same interface as
   each site (→ { canvas, render(t) }), so hero3d.js and hero-screens.js use
   it as a drop-in screen. Each site plays three of its items, then the next
   site swipes in from the right like a scrolling carousel. The phone runs
   two sites ahead of the laptop (offset 2), so the two devices always show
   two different businesses side by side, and both swipe together.
   ========================================================================== */

import { createStoreScreen, SHOW as STORE_SHOW } from './hero-store.js';
import { createCafeScreen, SHOW as CAFE_SHOW } from './hero-cafe.js';
import { createHospitalScreen, SHOW as HOSPITAL_SHOW } from './hero-hospital.js';
import { createShopScreen, SHOW as SHOP_SHOW } from './hero-shop.js';

export const SITES = [
  { label: 'Clothing store', make: createStoreScreen, show: STORE_SHOW },
  { label: 'Café', make: createCafeScreen, show: CAFE_SHOW },
  { label: 'Hospital', make: createHospitalScreen, show: HOSPITAL_SHOW },
  { label: 'E-commerce', make: createShopScreen, show: SHOP_SHOW },
];

const SWIPE = 0.9; // seconds for one site to slide over the next
// Every site gets the same slot so laptop and phone swipe at the same moment;
// a site whose items finish early holds its last frame.
const SLOT = Math.max(...SITES.map((s) => s.show));
const LOOP = SITES.length * (SLOT + SWIPE);
/** Phone shows the site this many places ahead of the laptop. */
export const PHONE_OFFSET = 2;

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Which site is on screen at time t, its local time, and any swipe progress. */
export function showcaseAt(t, offset = 0) {
  const u = ((t % LOOP) + LOOP) % LOOP;
  const slot = Math.floor(u / (SLOT + SWIPE));
  const v = u - slot * (SLOT + SWIPE);
  const i = (slot + offset) % SITES.length;
  const show = SITES[i].show;
  if (v < SLOT) return { i, local: Math.min(v, show - 1e-3), swipe: 0 };
  return { i, local: show - 1e-3, swipe: easeInOut((v - SLOT) / SWIPE) };
}

export function createShowcaseScreen(layout, pixelWidth, offset = 0) {
  const W = layout === 'phone' ? 400 : 1280;
  const H = layout === 'phone' ? 900 : 800;
  const px = pixelWidth || W;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(px);
  canvas.height = Math.round(px * H / W);
  const ctx = canvas.getContext('2d');
  const screens = new Array(SITES.length).fill(null);
  const screen = (i) => (screens[i] ||= SITES[i].make(layout, px));

  let current = -1;
  let warming = false;
  const api = { canvas, render, width: W, height: H, onSiteChange: null };

  function render(t) {
    const { i, local, swipe } = showcaseAt(t, offset);
    const out = screen(i);
    out.render(local);
    if (swipe <= 0) {
      ctx.drawImage(out.canvas, 0, 0, canvas.width, canvas.height);
      // Build the next site ahead of its swipe, when the browser is idle.
      const j = (i + 1) % SITES.length;
      if (!screens[j] && !warming && local > 1) {
        warming = true;
        const warm = () => { screen(j).render(0); warming = false; };
        if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 1500 }); else setTimeout(warm, 0);
      }
    } else {
      const j = (i + 1) % SITES.length;
      const inc = screen(j);
      inc.render(0);
      const cw = canvas.width, ch = canvas.height;
      // Outgoing page drifts left (parallax) and dims; incoming slides in over it.
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
      ctx.globalAlpha = 1 - 0.45 * swipe;
      ctx.drawImage(out.canvas, -cw * 0.35 * swipe, 0, cw, ch);
      ctx.globalAlpha = 1;
      const x = cw * (1 - swipe);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = cw * 0.03;
      ctx.drawImage(inc.canvas, x, 0, cw, ch);
      ctx.restore();
    }
    const shown = swipe > 0.5 ? (i + 1) % SITES.length : i;
    if (shown !== current) {
      current = shown;
      if (api.onSiteChange) api.onSiteChange(shown, SITES[shown].label);
    }
  }

  return api;
}

/** Wires the "Live sample sites" float card in the hero to the laptop screen. */
export function bindSiteCard(container, laptopApi) {
  const card = container.querySelector('.float-sites');
  if (!card) return;
  const lap = card.querySelector('[data-hero-site="laptop"]');
  const ph = card.querySelector('[data-hero-site="phone"]');
  const dots = card.querySelectorAll('.fs-dots i');
  container.classList.add('is-showcase');
  laptopApi.onSiteChange = (i, label) => {
    const j = (i + PHONE_OFFSET) % SITES.length;
    lap.textContent = label;
    if (ph) ph.textContent = SITES[j].label;
    dots.forEach((d, k) => d.classList.toggle('is-on', k === i || k === j));
    // Restart the fade-in on the new labels.
    for (const el of [lap, ph]) {
      if (!el) continue;
      el.classList.remove('is-new');
      void el.offsetWidth;
      el.classList.add('is-new');
    }
  };
}
