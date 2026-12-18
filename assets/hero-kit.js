/* ==========================================================================
   SVN Nexus — shared 2D canvas helpers for the hero sample sites
   (hero-cafe.js, hero-hospital.js, hero-shop.js). No dependencies.
   ========================================================================== */

export const SANS = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
export const SERIF = "Fraunces, 'Playfair Display', Georgia, 'Times New Roman', serif";

export const mod = (a, n) => ((a % n) + n) % n;
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
export const backOut = (x) => { x = clamp01(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** 0 → 1 → 0 bump between a and b. */
export const bump = (t, a, b) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);
/** 0 before a, 1 after b, eased in between. */
export const ramp = (t, a, b) => smooth((t - a) / (b - a));

/** Items cycle: each holds for `hold` seconds, then changes over `move`. */
export function cycle(t, hold, move, n) {
  const period = hold + move;
  const idx = Math.floor(Math.max(0, t) / period);
  const ph = Math.max(0, t) - idx * period;
  const prog = ph < hold ? 0 : easeInOut((ph - hold) / move);
  const cur = mod(idx + (prog > 0.5 ? 1 : 0), n);
  const fade = prog > 0 ? Math.abs(prog - 0.5) * 2 : 1;
  return { idx, ph, prog, cur, fade, pos: idx + prog };
}

function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
export function shade(hex, amt) {
  const [r, g, b] = toRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  return `rgb(${Math.round((t - r) * p + r)},${Math.round((t - g) * p + g)},${Math.round((t - b) * p + b)})`;
}
export function alpha(hex, a) {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mix(h1, h2, k) {
  const a = toRgb(h1), b = toRgb(h2);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export function text(ctx, str, x, y, size, weight, color, align = 'left', spacing = 0, family = SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

export function measure(ctx, str, size, weight, family = SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
  return ctx.measureText(str).width;
}

/** Soft card with a drop shadow. */
export function card(ctx, x, y, w, h, r, fill, shadow = 'rgba(15,23,42,0.10)', blur = 24, dy = 8) {
  ctx.save();
  ctx.shadowColor = shadow;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = dy;
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

/** A pill button that presses itself (press: 0..1). */
export function button(ctx, cx, cy, w, h, label, fill, color, press = 0, size = 17, icon = null) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = 1 - 0.05 * press;
  ctx.scale(s, s);
  ctx.fillStyle = fill;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  const tw = measure(ctx, label, size, 700);
  const ix = icon ? -tw / 2 - 6 : 0;
  if (icon) icon(ctx, ix - 8, 0, size * 1.1, color);
  text(ctx, label, icon ? ix + 8 + tw / 2 : 0, size * 0.36, size, 700, color, 'center');
  ctx.restore();
}

/** Counter badge (pop: 0..1). */
export function badge(ctx, x, y, n, fill, pop = 0, r0 = 11) {
  const r = r0 * (1 + 0.35 * pop);
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(n), x, y + r0 * 0.41, r0 * 1.18, 700, '#FFFFFF', 'center');
}

/** Phone status bar (9:41, signal, battery). */
export function statusBar(ctx, W, color) {
  text(ctx, '9:41', 34, 38, 16, 700, color);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5;
  rr(ctx, W - 62, 26, 26, 13, 3.5); ctx.stroke();
  rr(ctx, W - 59.5, 28.5, 19, 8, 2); ctx.fill();
  ctx.fillRect(W - 34.5, 30, 2, 5);
  for (let i = 0; i < 4; i++) ctx.fillRect(W - 98 + i * 6, 36 - i * 3, 4, 3 + i * 3);
}

export function homeIndicator(ctx, W, H, color) {
  ctx.fillStyle = color;
  rr(ctx, W / 2 - 64, H - 22, 128, 5, 2.5);
  ctx.fill();
}

/** A small check mark in a circle (k: 0..1 draws it on). */
export function checkCircle(ctx, x, y, r, fill, k = 1) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r * (0.6 + 0.4 * backOut(k)), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const p = clamp01(k * 1.4);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.42, y + r * 0.02);
  if (p < 0.4) {
    const q = p / 0.4;
    ctx.lineTo(x - r * 0.42 + r * 0.28 * q, y + r * 0.02 + r * 0.28 * q);
  } else {
    ctx.lineTo(x - r * 0.14, y + r * 0.3);
    const q = (p - 0.4) / 0.6;
    ctx.lineTo(x - r * 0.14 + r * 0.56 * q, y + r * 0.3 - r * 0.6 * q);
  }
  ctx.stroke();
}

/** Creates the canvas for a screen at the given layout ('laptop' | 'phone'). */
export function makeScreen(layout, pixelWidth) {
  const W = layout === 'phone' ? 400 : 1280;
  const H = layout === 'phone' ? 900 : 800;
  const scale = (pixelWidth || W) / W;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, W, H, scale };
}
