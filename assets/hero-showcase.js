/* ==========================================================================
   SVN Nexus — hero showcase: rotates the device screens through four
   animated sample sites (clothing store, café, hospital, e-commerce).

   createShowcaseScreen(layout, pixelWidth) has the same interface as each
   site (→ { canvas, render(t) }), so hero3d.js and hero-screens.js use it as
   a drop-in screen. Each site plays three of its items, then the next site
   swipes in from the right like a scrolling carousel.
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
const LOOP = SITES.reduce((a, s) => a + s.show + SWIPE, 0);

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Which site is on screen at time t, its local time, and any swipe progress. */
export function showcaseAt(t) {
  let u = ((t % LOOP) + LOOP) % LOOP;
  for (let i = 0; i < SITES.length; i++) {
    const s = SITES[i];
    if (u < s.show) return { i, local: u, swipe: 0 };
    u -= s.show;
    if (u < SWIPE) return { i, local: s.show - 1e-3, swipe: easeInOut(u / SWIPE) };
    u -= SWIPE;
  }
  return { i: 0, local: 0, swipe: 0 };
}

export function createShowcaseScreen(layout, pixelWidth) {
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
    const { i, local, swipe } = showcaseAt(t);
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

/** Wires the "Live sample" float card in the hero to a showcase screen. */
export function bindSiteCard(container, screenApi) {
  const card = container.querySelector('.float-sites');
  if (!card) return;
  const value = card.querySelector('[data-hero-site]');
  const dots = card.querySelectorAll('.fs-dots i');
  container.classList.add('is-showcase');
  screenApi.onSiteChange = (i, label) => {
    value.textContent = label;
    dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
    // Restart the fade-in on the new label.
    value.classList.remove('is-new');
    void value.offsetWidth;
    value.classList.add('is-new');
  };
}
