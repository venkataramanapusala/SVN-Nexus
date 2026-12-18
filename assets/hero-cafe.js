/* ==========================================================================
   SVN Nexus — animated sample site: a specialty café ("EMBER & BEAN")

   A fictional café drawn on a 2D canvas: cups glide along the counter, milk
   is poured, latte art blooms on the crema, steam rises, and the "Order
   ahead" button places a pickup order. Same interface as hero-store.js
   (createXScreen(layout, pixelWidth) → { canvas, render(t) }).
   No images, no real brands.
   ========================================================================== */

import {
  SERIF, mod, clamp01, smooth, easeOut, bump, ramp, cycle,
  shade, alpha, rr, text, measure, card, button, badge, statusBar, homeIndicator, checkCircle, makeScreen,
} from './hero-kit.js';

const UI = {
  bg: '#1B130F',
  bg2: '#241914',
  surface: '#2C1F18',
  cream: '#F4E7D4',
  muted: '#B8A390',
  line: '#3C2C22',
  accent: '#E0904E',
  green: '#8CC79A',
  wood: '#3A2718',
};

const DRINKS = [
  { kind: 'hot', name: 'Classic Cappuccino', notes: 'Double ristretto · silky microfoam', price: '₹220', cup: '#C9714B', surface: '#B98352', foam: '#F6EAD7', art: 'heart', tile: 'Cappuccino' },
  { kind: 'iced', name: 'Iced Spanish Latte', notes: 'Condensed milk · cold espresso', price: '₹260', milk: '#EBDCC6', coffee: '#6A3E22', tile: 'Iced latte' },
  { kind: 'hot', name: 'Ceremonial Matcha', notes: 'Stone-ground matcha · oat milk', price: '₹240', cup: '#5E7F64', surface: '#8DB45F', foam: '#F3F0DF', art: 'rosetta', tile: 'Matcha' },
  { kind: 'hot', name: 'Hazelnut Mocha', notes: 'Dark chocolate · toasted hazelnut', price: '₹250', cup: '#EDE3D6', surface: '#6E402A', foam: '#F1DCC2', art: 'tulip', tile: 'Mocha' },
];
const N = DRINKS.length;
const HOLD = 2.3;
const MOVE = 0.8;
/** How long the showcase stays on this site: three items, ending on the third one's hold. */
export const SHOW = 2 * (HOLD + MOVE) + HOLD;

/* ---------------------------------------------------------------------------
   Cups. Local units: the rim's centre is (0, 0), rim half-width 1.
   ------------------------------------------------------------------------- */

function latteArt(ctx, d, k, t) {
  // Drawn in a flat circle of radius ~1, then squashed by the caller.
  if (k <= 0) return;
  ctx.fillStyle = d.foam;
  const s = 0.15 + 0.85 * easeOut(k);
  const wob = Math.sin(t * 2.2) * 0.015;
  ctx.save();
  ctx.translate(0.05, 0.05);
  ctx.rotate(wob);
  if (d.art === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, 0.5 * s);
    ctx.bezierCurveTo(-0.75 * s, -0.05 * s, -0.42 * s, -0.62 * s, 0, -0.28 * s);
    ctx.bezierCurveTo(0.42 * s, -0.62 * s, 0.75 * s, -0.05 * s, 0, 0.5 * s);
    ctx.fill();
    // Inner ring of the heart
    ctx.fillStyle = alpha('#000000', 0);
    ctx.strokeStyle = alpha('#8B5A34', 0.35);
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(0, 0.3 * s);
    ctx.bezierCurveTo(-0.45 * s, -0.02 * s, -0.25 * s, -0.4 * s, 0, -0.16 * s);
    ctx.stroke();
  } else if (d.art === 'rosetta') {
    const leaves = 6;
    for (let i = 0; i < leaves; i++) {
      const f = i / (leaves - 1);
      if (k < f * 0.8) break;
      const y = (0.48 - f * 0.9) * s;
      const w = (0.62 - f * 0.38) * s;
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.quadraticCurveTo(0, y - 0.32 * s, w, y);
      ctx.quadraticCurveTo(0, y - 0.12 * s, -w, y);
      ctx.fill();
    }
    ctx.strokeStyle = d.foam;
    ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(0, -0.55 * s); ctx.lineTo(0, 0.55 * s * clamp01(k * 1.2)); ctx.stroke();
  } else {
    // Tulip: stacked blobs
    for (let i = 0; i < 3; i++) {
      if (k < i * 0.28) break;
      const y = (0.3 - i * 0.3) * s;
      const r = (0.34 - i * 0.07) * s;
      ctx.beginPath();
      ctx.ellipse(0, y, r * 1.25, r, 0, Math.PI, 0);
      ctx.quadraticCurveTo(0, y + r * 0.9, -r * 1.25, y);
      ctx.fill();
    }
    ctx.strokeStyle = d.foam;
    ctx.lineWidth = 0.045;
    ctx.beginPath(); ctx.moveTo(0, -0.5 * s); ctx.lineTo(0, 0.45 * s); ctx.stroke();
  }
  ctx.restore();
}

function steam(ctx, t, k) {
  if (k <= 0) return;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x0 = (i - 1) * 0.32;
    for (let layer = 0; layer < 2; layer++) {
      ctx.strokeStyle = `rgba(255,244,230,${(layer ? 0.10 : 0.06) * k})`;
      ctx.lineWidth = layer ? 0.05 : 0.14;
      ctx.beginPath();
      for (let j = 0; j <= 24; j++) {
        const f = j / 24;
        const y = -0.25 - f * 1.5;
        const x = x0 + Math.sin(f * 5.5 - t * 2.4 + i * 2.1) * 0.13 * f + Math.sin(t * 0.7 + i) * 0.05 * f;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}

function pitcher(ctx, k, pour, milk) {
  // k: presence 0..1 (slides in/out), pour: 0..1 stream amount
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(k * 1.5);
  ctx.translate(1.05 + (1 - k) * 0.9, -1.55 - (1 - k) * 0.6);
  ctx.rotate(-0.62 * smooth(k));
  // Body
  const g = ctx.createLinearGradient(-0.45, 0, 0.45, 0);
  g.addColorStop(0, '#8D949C');
  g.addColorStop(0.35, '#F1F3F5');
  g.addColorStop(0.6, '#B7BEC6');
  g.addColorStop(1, '#6E757D');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-0.34, -0.42);
  ctx.lineTo(-0.62, -0.5); // spout
  ctx.lineTo(-0.38, -0.32);
  ctx.lineTo(-0.44, 0.42);
  ctx.quadraticCurveTo(0, 0.5, 0.44, 0.42);
  ctx.lineTo(0.34, -0.42);
  ctx.quadraticCurveTo(0, -0.38, -0.34, -0.42);
  ctx.fill();
  // Handle
  ctx.strokeStyle = '#7C838B';
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(0.36, -0.25); ctx.quadraticCurveTo(0.72, -0.15, 0.62, 0.12); ctx.quadraticCurveTo(0.55, 0.28, 0.42, 0.25);
  ctx.stroke();
  // Rim
  ctx.fillStyle = '#5F666E';
  ctx.beginPath(); ctx.ellipse(0, -0.41, 0.34, 0.05, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (pour > 0) {
    // Stream from the spout (world position) down to the cup.
    const sx = 1.05 + (1 - k) * 0.9 + (-0.62 * Math.cos(-0.62) - (-0.5) * Math.sin(-0.62));
    const sy = -1.55 - (1 - k) * 0.6 + (-0.62 * Math.sin(-0.62) + (-0.5) * Math.cos(-0.62));
    ctx.strokeStyle = milk;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.07 * pour;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx - 0.12, sy + 0.25, 0.08, -0.02);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.018 * pour;
    ctx.beginPath();
    ctx.moveTo(sx - 0.01, sy + 0.02);
    ctx.quadraticCurveTo(sx - 0.14, sy + 0.25, 0.06, -0.03);
    ctx.stroke();
  }
}

function drawHotCup(ctx, d, fill, art, steamK, t) {
  // Saucer
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0.04, 1.12, 1.7, 0.36, 0, 0, Math.PI * 2); ctx.fill();
  const sg = ctx.createLinearGradient(-1.6, 0, 1.6, 0);
  sg.addColorStop(0, shade(d.cup, -0.15));
  sg.addColorStop(0.4, shade(d.cup, 0.25));
  sg.addColorStop(1, shade(d.cup, -0.3));
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.ellipse(0, 1.0, 1.6, 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(d.cup, -0.12);
  ctx.beginPath(); ctx.ellipse(0, 0.97, 1.05, 0.2, 0, 0, Math.PI * 2); ctx.fill();

  // Handle
  ctx.strokeStyle = shade(d.cup, -0.1);
  ctx.lineWidth = 0.16;
  ctx.beginPath();
  ctx.moveTo(0.9, 0.22);
  ctx.bezierCurveTo(1.55, 0.12, 1.5, 0.8, 0.72, 0.7);
  ctx.stroke();

  // Body
  const body = new Path2D();
  body.moveTo(-1, 0);
  body.bezierCurveTo(-1, 0.55, -0.8, 0.9, -0.55, 0.96);
  body.quadraticCurveTo(0, 1.06, 0.55, 0.96);
  body.bezierCurveTo(0.8, 0.9, 1, 0.55, 1, 0);
  body.closePath();
  const bg = ctx.createLinearGradient(-1, 0, 1, 0);
  bg.addColorStop(0, shade(d.cup, -0.25));
  bg.addColorStop(0.3, shade(d.cup, 0.18));
  bg.addColorStop(0.45, shade(d.cup, 0.32));
  bg.addColorStop(1, shade(d.cup, -0.38));
  ctx.fillStyle = bg;
  ctx.fill(body);

  // Rim and contents
  ctx.fillStyle = shade(d.cup, 0.45);
  ctx.beginPath(); ctx.ellipse(0, 0, 1, 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0.012, 0.92, 0.26, 0, 0, Math.PI * 2); ctx.clip();
  const surf = ctx.createRadialGradient(0.1, 0.05, 0.05, 0, 0, 1);
  const base = fill > 0 ? d.surface : '#4A2A18';
  surf.addColorStop(0, shade(base, 0.12));
  surf.addColorStop(1, shade(base, -0.35));
  ctx.fillStyle = surf;
  ctx.fillRect(-1, -0.4, 2, 0.8);
  // Foam ring that spreads as the milk goes in
  if (fill > 0) {
    ctx.fillStyle = alpha('#FFF5E6', 0.18 * fill);
    ctx.beginPath(); ctx.ellipse(0.05, 0.02, 0.8 * fill, 0.22 * fill, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.scale(0.9, 0.26);
  latteArt(ctx, d, art, t);
  ctx.restore();
  // Inner shadow from the rim
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, -0.05, 0.95, 0.27, 0, Math.PI, 0); ctx.ellipse(0, 0.0, 0.95, 0.22, 0, 0, Math.PI, true); ctx.fill();
  ctx.restore();
  // Highlight on the body
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.ellipse(-0.45, 0.42, 0.12, 0.38, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.save();
  steam(ctx, t, steamK);
  ctx.restore();
}

function drawIcedGlass(ctx, d, fill, t) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0.04, 1.06, 0.95, 0.18, 0, 0, Math.PI * 2); ctx.fill();
  const top = -0.9;
  const glass = new Path2D();
  glass.moveTo(-0.82, top);
  glass.lineTo(-0.66, 0.98);
  glass.quadraticCurveTo(0, 1.08, 0.66, 0.98);
  glass.lineTo(0.82, top);
  glass.closePath();
  ctx.save();
  ctx.clip(glass);
  // Coffee bottom layer, milk on top that clouds down as it pours
  const level = top + 0.18;
  const cg = ctx.createLinearGradient(0, level, 0, 1.05);
  const mixY = 0.35 - 0.55 * fill;
  cg.addColorStop(0, d.milk);
  cg.addColorStop(clamp01((mixY - level) / (1.05 - level)), d.milk);
  cg.addColorStop(clamp01((mixY + 0.35 - level) / (1.05 - level)), shade(d.coffee, 0.18));
  cg.addColorStop(1, d.coffee);
  ctx.fillStyle = cg;
  ctx.fillRect(-1, level, 2, 2.2);
  // Swirl where milk meets coffee
  ctx.strokeStyle = alpha('#FFFFFF', 0.18);
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const x = -0.8 + i * 0.08;
    const y = mixY + 0.2 + Math.sin(i * 0.9 + t * 3) * 0.05;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Ice cubes bobbing near the top
  const cubes = [[-0.35, -0.55, 0.3], [0.22, -0.62, -0.2], [-0.05, -0.25, 0.5], [0.4, -0.2, 0.1]];
  cubes.forEach(([x, y, r], i) => {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.8 + i) * 0.025);
    ctx.rotate(r + Math.sin(t * 1.3 + i * 2) * 0.06);
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    rr(ctx, -0.17, -0.17, 0.34, 0.34, 0.06); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 0.018;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    rr(ctx, -0.12, -0.13, 0.09, 0.05, 0.02); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
  // Straw
  ctx.strokeStyle = UI.accent;
  ctx.lineWidth = 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0.1, 0.7); ctx.lineTo(-0.42, top - 0.1); ctx.lineTo(-0.72, top - 0.5); ctx.stroke();
  // Glass walls
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill(glass);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.025;
  ctx.stroke(glass);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.moveTo(-0.7, -0.75); ctx.lineTo(-0.6, 0.8); ctx.lineTo(-0.52, 0.8); ctx.lineTo(-0.6, -0.75); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.ellipse(0, top, 0.82, 0.12, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawDrink(ctx, d, x, y, size, state, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  if (d.kind === 'iced') {
    drawIcedGlass(ctx, d, state.fill, t);
  } else {
    drawHotCup(ctx, d, state.fill, state.art, state.steam, t);
  }
  if (state.pitcher > 0) pitcher(ctx, state.pitcher, state.pour, d.kind === 'iced' ? '#EFE3D2' : '#FBF3E6');
  ctx.restore();
}

/** Pour timeline for the drink in front, by phase ph within its hold. */
function pourState(ph, done) {
  if (done) return { fill: 1, art: 1, steam: 1, pitcher: 0, pour: 0 };
  return {
    pitcher: ph < 1.7 ? smooth(ph / 0.35) : 1 - smooth((ph - 1.7) / 0.4),
    pour: bump(ph, 0.3, 1.55) > 0 ? Math.min(1, bump(ph, 0.3, 1.55) * 2.2) : 0,
    fill: ramp(ph, 0.3, 1.1),
    art: ramp(ph, 0.75, 1.6),
    steam: ramp(ph, 1.2, 2.0),
  };
}

/* ---------------------------------------------------------------------------
   Icons
   ------------------------------------------------------------------------- */

function beanIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.34, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = UI.bg;
  ctx.lineWidth = s * 0.07;
  ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.bezierCurveTo(-s * 0.15, -s * 0.1, s * 0.15, s * 0.1, 0, s * 0.4); ctx.stroke();
  ctx.restore();
}

function cupIcon(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.4, y - s * 0.25);
  ctx.lineTo(x + s * 0.3, y - s * 0.25);
  ctx.lineTo(x + s * 0.22, y + s * 0.35);
  ctx.lineTo(x - s * 0.32, y + s * 0.35);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s * 0.36, y, s * 0.14, -Math.PI / 2, Math.PI / 2); ctx.stroke();
}

function clockRing(ctx, x, y, r, k, color) {
  ctx.strokeStyle = alpha('#FFFFFF', 0.12);
  ctx.lineWidth = r * 0.22;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
}

/* ---------------------------------------------------------------------------
   Screen
   ------------------------------------------------------------------------- */

export function createCafeScreen(layout, pixelWidth) {
  const { canvas, ctx, W, H, scale } = makeScreen(layout, pixelWidth);

  function counter(cx, y, spacing, unit, c, t, x1, x2) {
    // Cups glide along the counter; the one in front gets the pour.
    ctx.save();
    ctx.beginPath(); ctx.rect(x1, 0, x2 - x1, H); ctx.clip();
    const order = [];
    for (let j = c.idx - 2; j <= c.idx + 3; j++) order.push(j);
    order.sort((a, b) => Math.abs(b - c.pos) - Math.abs(a - c.pos));
    for (const j of order) {
      const dpos = j - c.pos;
      const x = cx + dpos * spacing;
      if (x < x1 - spacing || x > x2 + spacing) continue;
      const near = clamp01(1 - Math.abs(dpos));
      const size = unit * (0.62 + 0.38 * smooth(near));
      const d = DRINKS[mod(j, N)];
      const state = j < c.idx ? pourState(0, true) : j > c.idx ? { fill: 0, art: 0, steam: 0, pitcher: 0, pour: 0 } : pourState(c.ph, false);
      ctx.globalAlpha = 1 - 0.45 * clamp01(Math.abs(dpos) - 0.15);
      drawDrink(ctx, d, x, y + (1 - near) * unit * 0.25, size, state, t);
    }
    ctx.restore();
  }

  function sizes(x, y, h, gap, labels, sel, fsize) {
    let sx = x;
    labels.forEach((s, i) => {
      const w = Math.max(h, measure(ctx, s, fsize, 600) + 28);
      const on = i === sel;
      ctx.fillStyle = on ? UI.cream : 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = on ? UI.cream : UI.line;
      ctx.lineWidth = 1.5;
      rr(ctx, sx, y, w, h, h / 2); ctx.fill(); ctx.stroke();
      text(ctx, s, sx + w / 2, y + h / 2 + fsize * 0.36, fsize, 600, on ? UI.bg : UI.cream, 'center');
      sx += w + gap;
    });
  }

  function drawLaptop(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const d = DRINKS[c.cur];
    const orders = 1 + (c.idx % 3) + (c.ph > 1.95 ? 1 : 0);
    const press = bump(c.ph, 1.6, 1.95);
    const pop = bump(c.ph, 1.9, 2.25);

    // Background: warm dark with a lamp glow over the counter
    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    const cx = 905;
    const glow = ctx.createRadialGradient(cx, 330, 20, cx, 360, 470);
    glow.addColorStop(0, 'rgba(240,170,100,0.30)');
    glow.addColorStop(0.5, 'rgba(240,170,100,0.08)');
    glow.addColorStop(1, 'rgba(240,170,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 76, W, H - 76);
    // Counter top
    const wood = ctx.createLinearGradient(0, 560, 0, 640);
    wood.addColorStop(0, '#5A3A24');
    wood.addColorStop(1, UI.wood);
    ctx.fillStyle = wood;
    ctx.fillRect(470, 560, W - 470, 80);
    ctx.fillStyle = 'rgba(255,220,180,0.10)';
    ctx.fillRect(470, 560, W - 470, 2);

    // The counter with cups
    counter(cx, 410, 330, 120, c, t, 470, W);

    // Fade the counter into the page on the left
    const fadeL = ctx.createLinearGradient(470, 0, 640, 0);
    fadeL.addColorStop(0, UI.bg);
    fadeL.addColorStop(1, 'rgba(27,19,15,0)');
    ctx.fillStyle = fadeL;
    ctx.fillRect(470, 76, 170, 580);
    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 76, 470, H - 76);

    // Nav
    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, 76);
    ctx.fillStyle = UI.line;
    ctx.fillRect(0, 76, W, 1);
    beanIcon(ctx, 70, 38, 30, UI.accent);
    text(ctx, 'Ember & Bean', 94, 48, 27, 700, UI.cream, 'left', 0, SERIF);
    let mx = 430;
    for (const m of ['Menu', 'Order ahead', 'Reserve a table', 'Our roastery']) {
      const active = m === 'Menu';
      text(ctx, m, mx, 46, 17, active ? 700 : 500, active ? UI.cream : UI.muted);
      if (active) { ctx.fillStyle = UI.accent; ctx.fillRect(mx, 56, measure(ctx, m, 17, 700), 3); }
      mx += measure(ctx, m, 17, 500) + 34;
    }
    ctx.fillStyle = UI.green;
    ctx.beginPath(); ctx.arc(1026, 39, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha('#8CC79A', 0.3 * (0.5 + 0.5 * Math.sin(t * 3)));
    ctx.beginPath(); ctx.arc(1026, 39, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'Open now', 1040, 45, 15, 600, UI.green);
    ctx.fillStyle = UI.accent;
    rr(ctx, 1140, 20, 104, 38, 19); ctx.fill();
    cupIcon(ctx, 1166, 39, 20, UI.bg);
    text(ctx, 'Order', 1206, 45, 15, 700, UI.bg, 'center');
    badge(ctx, 1240, 20, orders, '#2F8F57', pop, 11);

    // Left column
    text(ctx, 'SPECIALTY COFFEE · ROASTED IN-HOUSE', 64, 142, 14, 700, UI.accent, 'left', 3);
    text(ctx, 'Slow coffee,', 64, 214, 62, 600, UI.cream, 'left', -1, SERIF);
    text(ctx, 'fast mornings.', 64, 284, 62, 'italic 600', UI.accent, 'left', -1, SERIF);
    text(ctx, 'Order ahead from your phone and skip', 64, 326, 18, 400, UI.muted);
    text(ctx, 'the queue. Your cup is ready when you are.', 64, 352, 18, 400, UI.muted);
    ctx.fillStyle = UI.line;
    ctx.fillRect(64, 384, 380, 1);

    ctx.save();
    ctx.globalAlpha = c.fade;
    const sl = (1 - c.fade) * 10;
    text(ctx, d.name, 64, 432 + sl, 32, 600, UI.cream, 'left', -0.3, SERIF);
    text(ctx, d.notes, 64, 462 + sl, 16, 500, UI.muted);
    text(ctx, d.price, 64, 506 + sl, 28, 800, UI.cream);
    const pw = measure(ctx, d.price, 28, 800);
    text(ctx, d.kind === 'iced' ? 'Served over ice' : 'Served hot', 64 + pw + 16, 503 + sl, 15, 600, UI.green);
    ctx.restore();

    sizes(64, 530, 42, 10, ['Small', 'Regular', 'Large'], 1, 15);
    text(ctx, 'Oat · Almond · Whole milk', 330, 557, 14, 500, UI.muted);

    button(ctx, 64 + 140, 634, 280, 58, 'Order ahead', press > 0.2 ? UI.cream : UI.accent, UI.bg, press, 18, cupIcon);
    // Pickup timer chip
    const ring = ramp(c.ph, 1.95, 2.3);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = UI.line; ctx.lineWidth = 1.5;
    rr(ctx, 360, 605, 170, 58, 29); ctx.fill(); ctx.stroke();
    clockRing(ctx, 390, 634, 13, 0.25 + 0.6 * ring, UI.green);
    text(ctx, 'Pickup in', 412, 628, 12, 500, UI.muted);
    text(ctx, '6 min', 412, 648, 17, 700, UI.cream);
    text(ctx, 'Free Wi-Fi · Pet friendly · Open 7 AM to 11 PM', 64, 724, 15, 500, UI.muted);

    // Menu tiles
    const tw = 168, gap = 14;
    const total = N * tw + (N - 1) * gap;
    let tx = cx - total / 2;
    DRINKS.forEach((dr, i) => {
      const on = i === c.cur;
      ctx.fillStyle = on ? 'rgba(224,144,78,0.14)' : 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = on ? UI.accent : UI.line;
      ctx.lineWidth = on ? 2 : 1.2;
      rr(ctx, tx, 670, tw, 84, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dr.kind === 'iced' ? '#A97B55' : dr.cup;
      ctx.beginPath(); ctx.arc(tx + 32, 712, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dr.kind === 'iced' ? dr.milk : dr.foam;
      ctx.beginPath(); ctx.arc(tx + 32, 712, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, dr.tile, tx + 58, 706, 15, 700, UI.cream);
      text(ctx, dr.price, tx + 58, 728, 14, 500, UI.muted);
      tx += tw + gap;
    });

    // Order confirmation toast
    const toast = clamp01(ramp(c.ph, 1.95, 2.15) - ramp(c.ph, 2.85, 3.05));
    if (toast > 0) {
      ctx.save();
      ctx.globalAlpha = toast;
      ctx.translate(0, (1 - toast) * -14);
      card(ctx, 900, 96, 340, 66, 16, '#FBF4EA', 'rgba(0,0,0,0.4)', 30, 10);
      checkCircle(ctx, 934, 129, 16, '#2F8F57', ramp(c.ph, 2.0, 2.3));
      text(ctx, `Order #${128 + c.idx} confirmed`, 962, 124, 16, 700, UI.bg);
      text(ctx, `${d.tile} · ready at 8:${String(20 + (c.idx % 6) * 5).padStart(2, '0')} AM`, 962, 146, 14, 500, '#7A6656');
      ctx.restore();
    }
  }

  function drawPhone(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const d = DRINKS[c.cur];
    const cx = W / 2;
    const orders = 1 + (c.idx % 3) + (c.ph > 1.95 ? 1 : 0);
    const press = bump(c.ph, 1.6, 1.95);

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(cx, 330, 10, cx, 340, 260);
    glow.addColorStop(0, 'rgba(240,170,100,0.30)');
    glow.addColorStop(1, 'rgba(240,170,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 120, W, 440);
    ctx.fillStyle = '#4A3020';
    ctx.fillRect(0, 462, W, 94);

    statusBar(ctx, W, UI.cream);
    beanIcon(ctx, 34, 86, 22, UI.accent);
    text(ctx, 'Ember & Bean', 52, 94, 21, 700, UI.cream, 'left', 0, SERIF);
    cupIcon(ctx, 352, 86, 24, UI.cream);
    badge(ctx, 372, 72, orders, UI.accent, bump(c.ph, 1.9, 2.25), 10);
    text(ctx, 'Good morning', 26, 140, 15, 500, UI.muted);
    text(ctx, 'What are you sipping?', 26, 168, 22, 600, UI.cream, 'left', 0, SERIF);

    counter(cx, 380, 300, 88, c, t, 0, W);

    for (let i = 0; i < N; i++) {
      const a = c.cur === i;
      ctx.fillStyle = a ? UI.accent : '#5A4436';
      rr(ctx, cx - N * 7 + i * 14 + (a ? -3 : 0), 530, a ? 12 : 6, 6, 3); ctx.fill();
    }

    // Sheet
    ctx.fillStyle = UI.surface;
    rr(ctx, 0, 556, W, H - 556, [28, 28, 0, 0]); ctx.fill();
    ctx.save();
    ctx.globalAlpha = c.fade;
    const sl = (1 - c.fade) * 8;
    text(ctx, d.name, 26, 604 + sl, 24, 600, UI.cream, 'left', 0, SERIF);
    text(ctx, d.notes, 26, 630 + sl, 14, 500, UI.muted);
    text(ctx, d.price, 26, 668 + sl, 22, 800, UI.cream);
    ctx.restore();
    // Pickup chip
    ctx.strokeStyle = UI.line; ctx.lineWidth = 1.5;
    rr(ctx, W - 150, 644, 124, 34, 17); ctx.stroke();
    clockRing(ctx, W - 130, 661, 8, 0.25 + 0.6 * ramp(c.ph, 1.95, 2.3), UI.green);
    text(ctx, 'Pickup 6 min', W - 114, 666, 13, 600, UI.cream);
    sizes(26, 698, 40, 8, ['Small', 'Regular', 'Large'], 1, 14);

    button(ctx, cx, 792, W - 52, 56, 'Order ahead', press > 0.2 ? UI.cream : UI.accent, UI.bg, press, 17, cupIcon);
    homeIndicator(ctx, W, H, UI.cream);

    const toast = clamp01(ramp(c.ph, 1.95, 2.15) - ramp(c.ph, 2.85, 3.05));
    if (toast > 0) {
      ctx.save();
      ctx.globalAlpha = toast;
      ctx.translate(0, (1 - toast) * -12);
      card(ctx, 18, 50, W - 36, 58, 16, '#FBF4EA', 'rgba(0,0,0,0.4)', 24, 8);
      checkCircle(ctx, 46, 79, 13, '#2F8F57', ramp(c.ph, 2.0, 2.3));
      text(ctx, `Order #${128 + c.idx} confirmed`, 68, 75, 14, 700, UI.bg);
      text(ctx, 'Ready for pickup in 6 min', 68, 95, 12, 500, '#7A6656');
      ctx.restore();
    }
  }

  function render(t) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (layout === 'phone') drawPhone(t); else drawLaptop(t);
  }

  return { canvas, render, width: W, height: H };
}

