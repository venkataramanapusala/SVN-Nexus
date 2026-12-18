/* ==========================================================================
   SVN Nexus — animated sample site: an electronics e-commerce store
   ("NOVAMART")

   A fictional marketplace drawn on a 2D canvas: the search bar types a
   query, the deal product rises on a glowing podium, a flash-sale timer
   ticks down, "Add to cart" flies the product into the cart, and a
   "Trending now" row scrolls past. Same interface as hero-store.js.
   Products are generic drawings: no real brands or logos.
   ========================================================================== */

import {
  clamp01, smooth, easeInOut, backOut, bump, ramp, cycle,
  shade, alpha, rr, text, measure, card, button, badge, statusBar, homeIndicator, checkCircle, makeScreen,
} from './hero-kit.js';

const UI = {
  bg: '#F6F4FF',
  ink: '#16123A',
  muted: '#6B6889',
  line: '#E6E2F7',
  violet: '#6D28D9',
  violet2: '#8B5CF6',
  pink: '#EC4899',
  hot: '#FF5A36',
  white: '#FFFFFF',
  green: '#16A34A',
};

const ITEMS = [
  { kind: 'headphones', name: 'Aura ANC Headphones', query: 'noise cancelling headphones', price: '₹4,999', mrp: '₹7,999', off: '38% off', color: '#2B2D42', accent: '#C9CCD8', glow: '#A78BFA' },
  { kind: 'watch', name: 'Pulse Fit Smartwatch', query: 'smartwatch with spo2', price: '₹3,499', mrp: '₹5,999', off: '42% off', color: '#1F2937', accent: '#22D3EE', glow: '#67E8F9' },
  { kind: 'phone', name: 'Nova 5G · 128 GB', query: '5g phone under 20000', price: '₹18,999', mrp: '₹24,999', off: '24% off', color: '#E9E6F5', accent: '#7C3AED', glow: '#F0ABFC' },
  { kind: 'speaker', name: 'Boom Mini Speaker', query: 'portable bluetooth speaker', price: '₹2,299', mrp: '₹3,999', off: '43% off', color: '#F97316', accent: '#FDBA74', glow: '#FDBA74' },
];
const N = ITEMS.length;
const HOLD = 2.3;
const MOVE = 0.7;
/** How long the showcase stays on this site: three items, ending on the third one's hold. */
export const SHOW = 2 * (HOLD + MOVE) + HOLD;

const TRENDING = [
  { kind: 'watch', name: 'Fit Band 3', price: '₹1,799', color: '#0F766E', accent: '#5EEAD4' },
  { kind: 'speaker', name: 'Party Box', price: '₹5,499', color: '#1E293B', accent: '#94A3B8' },
  { kind: 'headphones', name: 'Studio Pro', price: '₹8,999', color: '#E2E8F0', accent: '#475569' },
  { kind: 'phone', name: 'Nova Lite', price: '₹11,499', color: '#1F2937', accent: '#F472B6' },
  { kind: 'watch', name: 'Classic Steel', price: '₹6,299', color: '#9CA3AF', accent: '#FDE68A' },
  { kind: 'speaker', name: 'Pebble Go', price: '₹1,299', color: '#7C3AED', accent: '#C4B5FD' },
];

/* ---------------------------------------------------------------------------
   Products. Local units: centred on (0, 0), about 2 units tall.
   ------------------------------------------------------------------------- */

function drawHeadphones(ctx, p) {
  // Headband
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 0.17;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0.05, 0.72, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.strokeStyle = shade(p.color, 0.25);
  ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.arc(0, 0.05, 0.77, Math.PI * 1.2, Math.PI * 1.55); ctx.stroke();
  // Sliders
  ctx.fillStyle = '#B8BCC8';
  for (const s of [-1, 1]) { rr(ctx, s * 0.7 - 0.045, -0.05, 0.09, 0.32, 0.03); ctx.fill(); }
  // Cups
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 0.68, 0.48);
    const g = ctx.createLinearGradient(-0.3, -0.4, 0.3, 0.4);
    g.addColorStop(0, shade(p.color, 0.3));
    g.addColorStop(1, shade(p.color, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 0.27, 0.4, 0, 0, Math.PI * 2); ctx.fill();
    // Cushion facing inwards, with a metal ring on the cup
    ctx.fillStyle = shade(p.color, -0.45);
    ctx.beginPath(); ctx.ellipse(-s * 0.13, 0, 0.13, 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.ellipse(s * 0.03, 0, 0.17, 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(-0.08, -0.18, 0.05, 0.12, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawWatch(ctx, p, t) {
  // Straps
  const sg = ctx.createLinearGradient(-0.3, 0, 0.3, 0);
  sg.addColorStop(0, shade(p.color, -0.2));
  sg.addColorStop(0.5, shade(p.color, 0.15));
  sg.addColorStop(1, shade(p.color, -0.2));
  ctx.fillStyle = sg;
  rr(ctx, -0.3, -1.0, 0.6, 0.7, 0.12); ctx.fill();
  rr(ctx, -0.3, 0.3, 0.6, 0.7, 0.12); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0.52 + i * 0.11, 0.025, 0, Math.PI * 2); ctx.fill(); }
  // Case
  ctx.fillStyle = '#B9BDC9';
  rr(ctx, -0.5, -0.56, 1.0, 1.12, 0.26); ctx.fill();
  ctx.fillStyle = '#0B0B12';
  rr(ctx, -0.44, -0.5, 0.88, 1.0, 0.21); ctx.fill();
  ctx.fillStyle = '#9EA3B0';
  rr(ctx, 0.5, -0.18, 0.07, 0.2, 0.03); ctx.fill();
  // Screen: activity rings and time
  const tt = t || 0;
  const rings = [[0.3, '#F43F5E', 0.78], [0.22, '#A3E635', 0.6], [0.14, p.accent, 0.9]];
  ctx.lineCap = 'round';
  for (const [r, col, k] of rings) {
    ctx.strokeStyle = alpha(col.length === 7 ? col : '#22D3EE', 0.22);
    ctx.lineWidth = 0.065;
    ctx.beginPath(); ctx.arc(0, -0.08, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(0, -0.08, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k * (0.85 + 0.15 * Math.sin(tt * 0.8))); ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 0.13px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('10:09', 0, 0.38);
}

function drawPhoneProduct(ctx, p, t) {
  ctx.fillStyle = shade(p.color, -0.25);
  rr(ctx, -0.5, -1.0, 1.0, 2.0, 0.16); ctx.fill();
  ctx.fillStyle = '#0B0B12';
  rr(ctx, -0.46, -0.96, 0.92, 1.92, 0.13); ctx.fill();
  // Wallpaper
  ctx.save();
  rr(ctx, -0.43, -0.93, 0.86, 1.86, 0.11); ctx.clip();
  const g = ctx.createLinearGradient(-0.4, -0.9, 0.4, 0.9);
  g.addColorStop(0, '#312E81');
  g.addColorStop(0.5, p.accent);
  g.addColorStop(1, '#F472B6');
  ctx.fillStyle = g;
  ctx.fillRect(-0.5, -1, 1, 2);
  const tt = t || 0;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(-0.2 + Math.sin(tt * 0.6) * 0.06, 0.25, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.arc(0.3, -0.4 + Math.cos(tt * 0.5) * 0.05, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 0.26px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('10:09', 0, -0.45);
  ctx.restore();
  ctx.fillStyle = '#0B0B12';
  rr(ctx, -0.12, -0.9, 0.24, 0.07, 0.035); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(-0.43, -0.93); ctx.lineTo(-0.1, -0.93); ctx.lineTo(-0.43, 0.2); ctx.closePath(); ctx.fill();
}

function drawSpeaker(ctx, p) {
  const g = ctx.createLinearGradient(-0.6, 0, 0.6, 0);
  g.addColorStop(0, shade(p.color, -0.3));
  g.addColorStop(0.35, shade(p.color, 0.15));
  g.addColorStop(1, shade(p.color, -0.4));
  ctx.fillStyle = g;
  rr(ctx, -0.6, -0.8, 1.2, 1.6, 0.6); ctx.fill();
  // Grille
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = -0.48; y <= 0.5; y += 0.1) {
    for (let x = -0.4; x <= 0.41; x += 0.1) {
      if (x * x / 0.2 + y * y / 0.36 < 1) { ctx.beginPath(); ctx.arc(x + (Math.round(y * 10) % 2 ? 0.05 : 0), y, 0.025, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // Strap and buttons
  ctx.fillStyle = p.accent;
  rr(ctx, -0.18, -0.95, 0.36, 0.22, 0.08); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const x of [-0.16, 0, 0.16]) { ctx.beginPath(); ctx.arc(x, 0.64, 0.035, 0, Math.PI * 2); ctx.fill(); }
}

const DRAW = { headphones: drawHeadphones, watch: drawWatch, phone: drawPhoneProduct, speaker: drawSpeaker };

function product(ctx, p, x, y, size, t, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size, size);
  ctx.shadowColor = 'rgba(22,18,58,0.35)';
  ctx.shadowBlur = size * 0.25;
  ctx.shadowOffsetY = size * 0.12;
  DRAW[p.kind](ctx, p, t);
  ctx.restore();
}

function podium(ctx, x, y, rx, ry, t, glow) {
  // Light cone
  const cone = ctx.createLinearGradient(0, y - rx * 1.6, 0, y);
  cone.addColorStop(0, alpha(glow, 0));
  cone.addColorStop(1, alpha(glow, 0.35));
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.55, y - rx * 1.6); ctx.lineTo(x + rx * 0.55, y - rx * 1.6); ctx.lineTo(x + rx, y); ctx.lineTo(x - rx, y); ctx.closePath();
  ctx.fill();
  // Disc
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + ry * 0.45, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  const top = ctx.createLinearGradient(x - rx, y, x + rx, y);
  top.addColorStop(0, 'rgba(255,255,255,0.65)');
  top.addColorStop(1, 'rgba(255,255,255,0.35)');
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  // Rotating light streaks on the rim
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a = t * 1.6 + i * Math.PI;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a, a + 0.7); ctx.stroke();
  }
}

/* ---------------------------------------------------------------------------
   UI pieces
   ------------------------------------------------------------------------- */

function logo(ctx, x, y, s) {
  const g = ctx.createLinearGradient(x, y - s, x + s, y);
  g.addColorStop(0, UI.violet2);
  g.addColorStop(1, UI.pink);
  ctx.fillStyle = g;
  rr(ctx, x, y - s * 0.8, s, s, s * 0.3); ctx.fill();
  ctx.strokeStyle = UI.white;
  ctx.lineWidth = s * 0.13;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.28, y - s * 0.08); ctx.lineTo(x + s * 0.28, y - s * 0.52); ctx.lineTo(x + s * 0.72, y - s * 0.08); ctx.lineTo(x + s * 0.72, y - s * 0.52);
  ctx.stroke();
}

function cartIcon(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.1;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.4); ctx.lineTo(x - s * 0.32, y - s * 0.4); ctx.lineTo(x - s * 0.18, y + s * 0.18); ctx.lineTo(x + s * 0.38, y + s * 0.18); ctx.lineTo(x + s * 0.48, y - s * 0.24); ctx.lineTo(x - s * 0.28, y - s * 0.24);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x - s * 0.1, y + s * 0.38, s * 0.08, 0, Math.PI * 2); ctx.arc(x + s * 0.3, y + s * 0.38, s * 0.08, 0, Math.PI * 2); ctx.fill();
}

function searchBar(ctx, x, y, w, h, query, typed, t, focus) {
  ctx.fillStyle = UI.white;
  ctx.strokeStyle = focus ? UI.violet2 : UI.line;
  ctx.lineWidth = focus ? 2 : 1.5;
  rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = UI.muted; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 24, y + h / 2 - 1, 7, 0, Math.PI * 2); ctx.moveTo(x + 29, y + h / 2 + 4); ctx.lineTo(x + 34, y + h / 2 + 9); ctx.stroke();
  const fs = h * 0.36;
  const shown = query.slice(0, typed);
  if (shown.length) text(ctx, shown, x + 44, y + h / 2 + fs * 0.36, fs, 500, UI.ink);
  else text(ctx, 'Search for products, brands and more', x + 44, y + h / 2 + fs * 0.36, fs, 400, '#A3A0BC');
  if (focus && Math.floor(t * 2.4) % 2 === 0) {
    const cw = measure(ctx, shown, fs, 500);
    ctx.fillStyle = UI.violet;
    ctx.fillRect(x + 45 + cw, y + h * 0.26, 1.6, h * 0.48);
  }
}

function countdown(ctx, x, y, t, size, light) {
  let s = Math.max(0, 2 * 3600 + 14 * 60 + 37 - Math.floor(t));
  const parts = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((v) => String(v).padStart(2, '0'));
  const bw = size * 2.1, bh = size * 1.7;
  const frac = t - Math.floor(t);
  parts.forEach((v, i) => {
    const bx = x + i * (bw + size * 0.9);
    ctx.fillStyle = light ? 'rgba(255,255,255,0.18)' : UI.ink;
    rr(ctx, bx, y, bw, bh, size * 0.35); ctx.fill();
    // Seconds box flips slightly at each tick
    const flip = i === 2 ? Math.max(0, 1 - frac * 5) : 0;
    ctx.save();
    ctx.translate(bx + bw / 2, y + bh / 2);
    ctx.scale(1, 1 - 0.25 * flip);
    text(ctx, v, 0, size * 0.36, size, 800, UI.white, 'center');
    ctx.restore();
    if (i < 2) text(ctx, ':', bx + bw + size * 0.45, y + bh / 2 + size * 0.34, size, 800, UI.white, 'center');
  });
}

/* ---------------------------------------------------------------------------
   Screen
   ------------------------------------------------------------------------- */

export function createShopScreen(layout, pixelWidth) {
  const { canvas, ctx, W, H, scale } = makeScreen(layout, pixelWidth);

  function stage(c, t, cx, py, unit, rx) {
    // Current product rises from the podium, gets added, then flies away.
    const p = ITEMS[c.cur];
    podium(ctx, cx, py, rx, rx * 0.22, t, p.glow);
    const rise = c.prog > 0 ? (c.prog < 0.5 ? 1 - smooth(c.prog * 2) : smooth((c.prog - 0.5) * 2)) : 1;
    const enter = c.prog === 0 ? backOut(clamp01(c.ph / 0.45 + (c.idx === 0 && c.ph < 0.01 ? 1 : 0))) : rise;
    const k = c.prog > 0 ? rise : enter;
    const bob = Math.sin(t * 2) * unit * 0.05;
    const y = py - unit * 1.25 + (1 - k) * unit * 0.9 + bob;
    ctx.save();
    ctx.globalAlpha = clamp01(k * 1.4);
    product(ctx, p, cx, y, unit * (0.85 + 0.15 * k), t, Math.sin(t * 1.2) * 0.05);
    ctx.restore();
    return { x: cx, y };
  }

  function flyer(c, t, from, to, unit) {
    const f = c.prog === 0 ? (c.ph - 1.35) / 0.5 : -1;
    if (f <= 0 || f >= 1) return;
    const e = easeInOut(f);
    const x = from.x + (to.x - from.x) * e;
    const y = from.y + (to.y - from.y) * e - Math.sin(e * Math.PI) * unit * 0.7;
    ctx.save();
    ctx.globalAlpha = 1 - 0.3 * e;
    product(ctx, ITEMS[c.cur], x, y, unit * (0.5 - 0.42 * e), t, e * 2);
    ctx.restore();
  }

  function trendingRow(x, y, w, cardW, cardH, gap, t, sizeK) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y - 10, w, cardH + 30); ctx.clip();
    const span = TRENDING.length * (cardW + gap);
    const off = (t * 38) % span;
    for (let r = 0; r < 2; r++) {
      TRENDING.forEach((p, i) => {
        const cx = x + i * (cardW + gap) - off + r * span;
        if (cx > x + w || cx + cardW < x) return;
        card(ctx, cx, y, cardW, cardH, 16, UI.white, 'rgba(22,18,58,0.08)', 14, 4);
        ctx.fillStyle = '#F3F0FF';
        rr(ctx, cx + 10, y + 10, cardW - 20, cardH * 0.52, 12); ctx.fill();
        product(ctx, p, cx + cardW / 2, y + 10 + cardH * 0.26, cardH * 0.17, t);
        text(ctx, p.name, cx + 14, y + cardH * 0.74, 13 * sizeK, 700, UI.ink);
        text(ctx, p.price, cx + 14, y + cardH * 0.74 + 20 * sizeK, 13 * sizeK, 800, UI.violet);
      });
    }
    ctx.restore();
    // Edge fades
    for (const [ex, dir] of [[x, 1], [x + w, -1]]) {
      const g = ctx.createLinearGradient(ex, 0, ex + dir * 40, 0);
      g.addColorStop(0, UI.bg);
      g.addColorStop(1, 'rgba(246,244,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(dir > 0 ? ex : ex - 40, y - 10, 40, cardH + 30);
    }
  }

  function drawLaptop(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const p = ITEMS[c.cur];
    const ph = c.ph;
    const typed = c.prog > 0 ? p.query.length : Math.floor(clamp01(ph / 0.9) * p.query.length);
    const cartN = 2 + c.idx + (c.prog === 0 && ph > 1.85 ? 1 : 0);
    const press = bump(ph, 1.15, 1.4);

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);

    // Promo strip
    ctx.fillStyle = UI.ink;
    ctx.fillRect(0, 0, W, 32);
    text(ctx, 'Free delivery over ₹499  ·  Easy 10-day returns  ·  No-cost EMI on cards', W / 2, 21, 13, 600, '#D8D4F5', 'center', 0.5);

    // Nav
    ctx.fillStyle = UI.white;
    ctx.fillRect(0, 32, W, 74);
    logo(ctx, 40, 82, 32);
    text(ctx, 'novamart', 82, 78, 25, 800, UI.ink, 'left', -0.8);
    searchBar(ctx, 270, 46, 640, 46, p.query, typed, t, ph < 1.2 && c.prog === 0);
    text(ctx, 'Sign in', 960, 76, 15, 600, UI.ink);
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1066, 82); ctx.bezierCurveTo(1046, 68, 1052, 54, 1066, 63); ctx.bezierCurveTo(1080, 54, 1086, 68, 1066, 82);
    ctx.stroke();
    const cart = { x: 1160, y: 70 };
    cartIcon(ctx, cart.x, cart.y, 30, UI.ink);
    text(ctx, 'Cart', 1186, 77, 15, 600, UI.ink);
    badge(ctx, cart.x + 12, cart.y - 16, cartN, UI.hot, bump(ph, 1.82, 2.1), 11);
    ctx.fillStyle = UI.line;
    ctx.fillRect(0, 106, W, 1);

    // Categories
    let mx = 40;
    for (const m of ['Mobiles', 'Audio', 'Wearables', 'Laptops', 'Smart home', 'Gaming', 'Cameras', 'Deals of the day']) {
      const deal = m.startsWith('Deals');
      text(ctx, m, mx, 136, 15, deal ? 700 : 500, deal ? UI.hot : UI.muted);
      mx += measure(ctx, m, 15, 500) + 30;
    }

    // Hero banner
    const bx = 40, by = 156, bw = W - 80, bh = 400;
    ctx.save();
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, '#4C1D95');
    bg.addColorStop(0.55, UI.violet);
    bg.addColorStop(1, UI.pink);
    ctx.fillStyle = bg;
    rr(ctx, bx, by, bw, bh, 28); ctx.fill();
    ctx.clip();
    // Decorative orbs
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(bx + bw - 120, by + 40, 210, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 380, by + bh + 60, 160, 0, Math.PI * 2); ctx.fill();
    // Sparkles
    for (let i = 0; i < 14; i++) {
      const sx = bx + 560 + ((i * 97) % 620), sy = by + 30 + ((i * 53) % 330);
      const a = 0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.7);
      ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.5 * a})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1.5 + a * 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Banner copy
    ctx.fillStyle = UI.hot;
    rr(ctx, bx + 40, by + 38, 150, 30, 15); ctx.fill();
    text(ctx, 'BIG TECH DAYS', bx + 115, by + 58, 12.5, 800, UI.white, 'center', 1.5);
    text(ctx, 'Ends in', bx + 206, by + 59, 14, 600, '#E9D5FF');
    countdown(ctx, bx + 266, by + 36, t, 16, true);

    ctx.save();
    ctx.globalAlpha = c.fade;
    const sl = (1 - c.fade) * 10;
    text(ctx, p.name, bx + 40, by + 132 + sl, 40, 800, UI.white, 'left', -1);
    text(ctx, p.price, bx + 40, by + 186 + sl, 38, 800, UI.white, 'left', -0.5);
    const pw = measure(ctx, p.price, 38, 800);
    text(ctx, p.mrp, bx + 56 + pw, by + 184 + sl, 18, 500, '#D8B4FE');
    const mw = measure(ctx, p.mrp, 18, 500);
    ctx.fillStyle = '#D8B4FE';
    ctx.fillRect(bx + 56 + pw, by + 178 + sl, mw, 1.5);
    ctx.fillStyle = '#BBF7D0';
    rr(ctx, bx + 68 + pw + mw, by + 164 + sl, 82, 28, 14); ctx.fill();
    text(ctx, p.off, bx + 109 + pw + mw, by + 183 + sl, 13, 800, '#166534', 'center');
    ctx.restore();
    text(ctx, 'Delivery by tomorrow · No-cost EMI from ₹417/mo', bx + 40, by + 224, 15, 500, '#E9D5FF');

    const added = c.prog === 0 && ph > 1.4 && ph < 2.3;
    button(ctx, bx + 40 + 105, by + 290, 210, 56, added ? 'Added' : 'Add to cart', added ? UI.green : UI.white, added ? UI.white : UI.violet, press, 17, added ? null : cartIcon);
    if (added) checkCircle(ctx, bx + 40 + 105 - 46, by + 290, 10, 'rgba(255,255,255,0.3)', ramp(ph, 1.4, 1.7));
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.8;
    rr(ctx, bx + 270, by + 262, 150, 56, 28); ctx.stroke();
    text(ctx, 'Buy now', bx + 345, by + 296, 17, 700, UI.white, 'center');

    // Product stage
    const pos = stage(c, t, bx + bw - 300, by + bh - 70, 112, 160);
    // Off-sticker
    ctx.save();
    ctx.translate(bx + bw - 140, by + 92);
    ctx.rotate(0.18 + Math.sin(t * 2) * 0.04);
    const pop = c.prog === 0 ? backOut(clamp01(ph / 0.5)) : 1 - c.prog;
    ctx.scale(pop, pop);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 46 : 54;
      const a = (i / 24) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    text(ctx, p.off.split(' ')[0], 0, 4, 22, 800, UI.ink, 'center', -0.5);
    text(ctx, 'OFF', 0, 22, 11, 800, UI.ink, 'center', 1);
    ctx.restore();

    // Trending row
    text(ctx, 'Trending now', 40, 600, 20, 800, UI.ink, 'left', -0.3);
    text(ctx, 'View all', W - 40, 600, 14, 700, UI.violet, 'right');
    trendingRow(40, 616, W - 80, 186, 166, 16, t, 1);

    flyer(c, t, pos, cart, 112);

    // Toast
    const toast = c.prog === 0 ? ramp(ph, 1.85, 2.0) * (1 - ramp(ph, 2.6, 2.9)) : 0;
    if (toast > 0) {
      ctx.save();
      ctx.globalAlpha = toast;
      ctx.translate(0, (1 - toast) * -10);
      card(ctx, 930, 116, 300, 60, 14, UI.ink, 'rgba(22,18,58,0.35)', 24, 8);
      checkCircle(ctx, 962, 146, 14, UI.green, ramp(ph, 1.9, 2.2));
      text(ctx, 'Added to cart', 988, 141, 15, 700, UI.white);
      text(ctx, `${p.name} · ${p.price}`, 988, 161, 12.5, 500, '#C4B5FD');
      ctx.restore();
    }
  }

  function drawPhone(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const p = ITEMS[c.cur];
    const ph = c.ph;
    const cx = W / 2;
    const typed = c.prog > 0 ? p.query.length : Math.floor(clamp01(ph / 0.9) * p.query.length);
    const cartN = 2 + c.idx + (c.prog === 0 && ph > 1.85 ? 1 : 0);
    const press = bump(ph, 1.15, 1.4);

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    statusBar(ctx, W, UI.ink);
    logo(ctx, 22, 98, 28);
    text(ctx, 'novamart', 58, 94, 21, 800, UI.ink, 'left', -0.6);
    const cart = { x: W - 36, y: 84 };
    cartIcon(ctx, cart.x, cart.y, 26, UI.ink);
    badge(ctx, cart.x + 12, cart.y - 14, cartN, UI.hot, bump(ph, 1.82, 2.1), 10);
    searchBar(ctx, 18, 116, W - 36, 44, p.query, typed, t, ph < 1.2 && c.prog === 0);

    // Banner
    const bx = 18, by = 176, bw = W - 36, bh = 330;
    ctx.save();
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, '#4C1D95');
    bg.addColorStop(0.55, UI.violet);
    bg.addColorStop(1, UI.pink);
    ctx.fillStyle = bg;
    rr(ctx, bx, by, bw, bh, 24); ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(bx + bw - 40, by + 30, 150, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = UI.hot;
    rr(ctx, bx + 18, by + 18, 124, 26, 13); ctx.fill();
    text(ctx, 'BIG TECH DAYS', bx + 80, by + 35, 10.5, 800, UI.white, 'center', 1.2);
    countdown(ctx, bx + bw - 150, by + 16, t, 13, true);
    const pos = stage(c, t, cx, by + bh - 50, 82, 112);

    ctx.save();
    ctx.globalAlpha = c.fade;
    const sl = (1 - c.fade) * 8;
    text(ctx, p.name, 22, 550 + sl, 22, 800, UI.ink, 'left', -0.5);
    text(ctx, p.price, 22, 586 + sl, 24, 800, UI.ink);
    const pw = measure(ctx, p.price, 24, 800);
    text(ctx, p.mrp, 34 + pw, 585 + sl, 14, 500, UI.muted);
    const mw = measure(ctx, p.mrp, 14, 500);
    ctx.fillStyle = UI.muted;
    ctx.fillRect(34 + pw, 580 + sl, mw, 1.2);
    text(ctx, p.off, 44 + pw + mw, 585 + sl, 14, 800, UI.green);
    ctx.restore();
    text(ctx, 'Delivery by tomorrow', 22, 612, 13, 500, UI.muted);

    const added = c.prog === 0 && ph > 1.4 && ph < 2.3;
    button(ctx, cx, 658, W - 44, 52, added ? 'Added to cart' : 'Add to cart', added ? UI.green : UI.violet, UI.white, press, 16, added ? null : cartIcon);

    text(ctx, 'Trending now', 22, 718, 16, 800, UI.ink);
    trendingRow(0, 732, W, 132, 128, 12, t, 0.85);
    homeIndicator(ctx, W, H, UI.ink);

    flyer(c, t, pos, cart, 82);
  }

  function render(t) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (layout === 'phone') drawPhone(t); else drawLaptop(t);
  }

  return { canvas, render, width: W, height: H };
}

