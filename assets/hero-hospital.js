/* ==========================================================================
   SVN Nexus — animated sample site: a multispeciality hospital ("Velora")

   A fictional hospital site drawn on a 2D canvas: a live ECG trace sweeps
   the vitals monitor, departments rotate, and a pointer books an
   appointment (department → date → slot → confirm). Same interface as
   hero-store.js. Doctors, names and the brand are invented.
   ========================================================================== */

import {
  mod, easeInOut, easeOut, bump, ramp, cycle,
  alpha, rr, text, measure, card, button, statusBar, homeIndicator, checkCircle, makeScreen,
} from './hero-kit.js';

const UI = {
  bg: '#F2F7F8',
  ink: '#0B2545',
  muted: '#5B6B7F',
  line: '#DCE6EA',
  teal: '#0E8A8C',
  tealSoft: '#DDF2F1',
  red: '#E5484D',
  white: '#FFFFFF',
  navy: '#0C1B33',
  ecg: '#3DDC97',
};

const DEPTS = [
  { name: 'Cardiology', icon: 'heart', doc: 'Dr. Ananya Rao', role: 'Senior Cardiologist', exp: '14 yrs', skin: '#C68B6E', hair: '#2B1B14', coat: '#E6F4F3', bpm: 72, day: 1, slot: 1 },
  { name: 'Neurology', icon: 'brain', doc: 'Dr. Vikram Menon', role: 'Consultant Neurologist', exp: '11 yrs', skin: '#B97F60', hair: '#1F1A17', coat: '#E8EEFB', bpm: 68, day: 2, slot: 3 },
  { name: 'Orthopaedics', icon: 'bone', doc: 'Dr. Sana Qureshi', role: 'Orthopaedic Surgeon', exp: '16 yrs', skin: '#D2A083', hair: '#3A2418', coat: '#FDF1E7', bpm: 76, day: 3, slot: 0 },
  { name: 'Paediatrics', icon: 'bear', doc: 'Dr. Arjun Iyer', role: 'Paediatrician', exp: '9 yrs', skin: '#A8735A', hair: '#191513', coat: '#FDEEF1', bpm: 84, day: 4, slot: 4 },
];
const N = DEPTS.length;
const HOLD = 2.4;
const MOVE = 0.6;
/** How long the showcase stays on this site: three items, ending on the third one's hold. */
export const SHOW = 2 * (HOLD + MOVE) + HOLD;
const DAYS = [['Mon', 15], ['Tue', 16], ['Wed', 17], ['Thu', 18], ['Fri', 19], ['Sat', 20]];
const SLOTS = ['9:30 AM', '10:30 AM', '11:15 AM', '12:00 PM', '4:30 PM', '6:00 PM'];

/* ---------------------------------------------------------------------------
   Icons (centred at x, y; s = size)
   ------------------------------------------------------------------------- */

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.38);
  ctx.bezierCurveTo(x - s * 0.62, y - s * 0.02, x - s * 0.34, y - s * 0.52, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.34, y - s * 0.52, x + s * 0.62, y - s * 0.02, x, y + s * 0.38);
  ctx.closePath();
}

function deptIcon(ctx, kind, x, y, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s * 0.09;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'heart') {
    heartPath(ctx, x, y + s * 0.04, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.3, y + s * 0.02); ctx.lineTo(x - s * 0.1, y + s * 0.02);
    ctx.lineTo(x - s * 0.02, y - s * 0.14); ctx.lineTo(x + s * 0.08, y + s * 0.16); ctx.lineTo(x + s * 0.14, y + s * 0.02);
    ctx.lineTo(x + s * 0.3, y + s * 0.02);
    ctx.stroke();
  } else if (kind === 'brain') {
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.34);
    ctx.bezierCurveTo(x - s * 0.18, y - s * 0.46, x - s * 0.44, y - s * 0.34, x - s * 0.4, y - s * 0.12);
    ctx.bezierCurveTo(x - s * 0.56, y + s * 0.02, x - s * 0.44, y + s * 0.32, x - s * 0.22, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.14, y + s * 0.42, x - s * 0.02, y + s * 0.38, x, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.02, y + s * 0.38, x + s * 0.14, y + s * 0.42, x + s * 0.22, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.44, y + s * 0.32, x + s * 0.56, y + s * 0.02, x + s * 0.4, y - s * 0.12);
    ctx.bezierCurveTo(x + s * 0.44, y - s * 0.34, x + s * 0.18, y - s * 0.46, x, y - s * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.34); ctx.lineTo(x, y + s * 0.3);
    ctx.moveTo(x - s * 0.3, y - s * 0.04); ctx.quadraticCurveTo(x - s * 0.16, y - s * 0.02, x - s * 0.14, y - s * 0.18);
    ctx.moveTo(x + s * 0.3, y + s * 0.06); ctx.quadraticCurveTo(x + s * 0.16, y + s * 0.04, x + s * 0.16, y + s * 0.2);
    ctx.stroke();
  } else if (kind === 'bone') {
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 4);
    const L = s * 0.3, r = s * 0.13;
    ctx.beginPath();
    ctx.moveTo(-L, -r * 0.55); ctx.lineTo(L, -r * 0.55);
    ctx.moveTo(-L, r * 0.55); ctx.lineTo(L, r * 0.55);
    ctx.stroke();
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx * L, -r * 0.75, r, sx > 0 ? -Math.PI * 0.85 : -Math.PI * 0.15 - Math.PI * 0.7, sx > 0 ? Math.PI * 0.35 : -Math.PI * 0.15 + Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx * L, r * 0.75, r, sx > 0 ? -Math.PI * 0.35 : Math.PI * 0.15, sx > 0 ? Math.PI * 0.85 : Math.PI * 1.35); ctx.stroke();
    }
  } else {
    // Teddy bear face
    ctx.beginPath(); ctx.arc(x - s * 0.26, y - s * 0.24, s * 0.12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + s * 0.26, y - s * 0.24, s * 0.12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = UI.white;
    ctx.beginPath(); ctx.arc(x, y + s * 0.04, s * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x - s * 0.11, y - s * 0.02, s * 0.035, 0, Math.PI * 2); ctx.arc(x + s * 0.11, y - s * 0.02, s * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.12, s * 0.07, s * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function crossLogo(ctx, x, y, s) {
  const g = ctx.createLinearGradient(x - s / 2, y - s / 2, x + s / 2, y + s / 2);
  g.addColorStop(0, '#15A6A3');
  g.addColorStop(1, '#0B6E7A');
  ctx.fillStyle = g;
  rr(ctx, x - s / 2, y - s / 2, s, s, s * 0.28); ctx.fill();
  ctx.fillStyle = UI.white;
  const a = s * 0.16, b = s * 0.34;
  rr(ctx, x - a / 2 - 0.5, y - b, a + 1, b * 2, a * 0.3); ctx.fill();
  rr(ctx, x - b, y - a / 2 - 0.5, b * 2, a + 1, a * 0.3); ctx.fill();
}

function phoneIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  rr(ctx, -s * 0.16, -s * 0.42, s * 0.32, s * 0.2, s * 0.08); ctx.fill();
  rr(ctx, -s * 0.16, s * 0.22, s * 0.32, s * 0.2, s * 0.08); ctx.fill();
  ctx.fillRect(-s * 0.16, -s * 0.3, s * 0.12, s * 0.6);
  ctx.restore();
}

function calIcon(ctx, x, y, s, color) {
  ctx.strokeStyle = color; ctx.lineWidth = s * 0.1; ctx.lineJoin = 'round';
  rr(ctx, x - s * 0.4, y - s * 0.32, s * 0.8, s * 0.7, s * 0.12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.4, y - s * 0.08); ctx.lineTo(x + s * 0.4, y - s * 0.08); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.2, y - s * 0.44); ctx.lineTo(x - s * 0.2, y - s * 0.24); ctx.moveTo(x + s * 0.2, y - s * 0.44); ctx.lineTo(x + s * 0.2, y - s * 0.24); ctx.stroke();
}

function avatar(ctx, d, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = UI.tealSoft;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  // Coat and shoulders
  ctx.fillStyle = UI.white;
  ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * 0.85, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = UI.teal;
  ctx.beginPath(); ctx.moveTo(x - r * 0.2, y + r * 0.45); ctx.lineTo(x, y + r * 0.8); ctx.lineTo(x + r * 0.2, y + r * 0.45); ctx.closePath(); ctx.fill();
  // Stethoscope
  ctx.strokeStyle = '#2C3E50'; ctx.lineWidth = r * 0.06;
  ctx.beginPath(); ctx.moveTo(x - r * 0.28, y + r * 0.48); ctx.quadraticCurveTo(x - r * 0.3, y + r * 0.85, x - r * 0.05, y + r * 0.9); ctx.stroke();
  // Neck, head, hair
  ctx.fillStyle = d.skin;
  ctx.fillRect(x - r * 0.12, y + r * 0.1, r * 0.24, r * 0.35);
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.08, r * 0.3, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.hair;
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.3, r * 0.32, r * 0.2, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - r * 0.06, y - r * 0.36, r * 0.3, r * 0.14, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** ECG trace for a monitor that sweeps left to right. */
function ecgValue(u) {
  // u: beat phase 0..1
  const g = (c, w, a) => a * Math.exp(-((u - c) * (u - c)) / (2 * w * w));
  return g(0.18, 0.025, 0.12) - g(0.34, 0.008, 0.14) + g(0.37, 0.012, 1) - g(0.405, 0.01, 0.32) + g(0.62, 0.045, 0.24);
}

function ecg(ctx, x, y, w, h, t, bpm, color) {
  const beat = 60 / bpm;
  const speed = w / 2.6; // px per second
  const head = (t * speed) % w;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y - h, w, h * 2); ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const seg = (from, to, glow) => {
    ctx.beginPath();
    for (let px = from; px <= to; px += 1.5) {
      const tt = t - (head - px) / speed;
      const v = ecgValue(mod(tt, beat) / beat);
      const yy = y - v * h * 0.85;
      if (px === from) ctx.moveTo(x + px, yy); else ctx.lineTo(x + px, yy);
    }
    ctx.lineWidth = glow ? 5 : 2;
    ctx.strokeStyle = glow ? alpha(color, 0.18) : color;
    ctx.stroke();
  };
  // Older trace (after the gap) is dimmer
  const gap = 18;
  if (head + gap < w) {
    ctx.globalAlpha = 0.45;
    // previous sweep: shift time back by one sweep
    const prevT = t - w / speed;
    const save = t;
    t = prevT;
    seg(head + gap, w, false);
    t = save;
    ctx.globalAlpha = 1;
  }
  seg(0, head, true);
  seg(0, head, false);
  const vHead = ecgValue(mod(t, beat) / beat);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x + head, y - vHead * h * 0.85, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = alpha(color, 0.25);
  ctx.beginPath(); ctx.arc(x + head, y - vHead * h * 0.85, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function pointer(ctx, x, y, press, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (1 - 0.12 * press), s * (1 - 0.12 * press));
  if (press > 0) {
    ctx.fillStyle = alpha(UI.teal, 0.25 * press);
    ctx.beginPath(); ctx.arc(0, 0, 26 * (1.4 - press * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = UI.ink;
  ctx.strokeStyle = UI.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 24); ctx.lineTo(6, 18.5); ctx.lineTo(10.5, 28); ctx.lineTo(14.5, 26); ctx.lineTo(10, 16.8); ctx.lineTo(17.5, 16.5);
  ctx.closePath();
  ctx.stroke(); ctx.fill();
  ctx.restore();
}

/** Walks a pointer through waypoints [time, x, y, click?]. */
function pointerPath(ph, pts) {
  let i = 0;
  while (i < pts.length - 1 && ph > pts[i + 1][0]) i++;
  const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
  const k = b[0] > a[0] ? easeInOut((ph - a[0]) / (b[0] - a[0])) : 1;
  let press = 0;
  for (const p of pts) if (p[3]) press = Math.max(press, bump(ph, p[0] + 0.02, p[0] + 0.22));
  return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, press };
}

/* ---------------------------------------------------------------------------
   Screen
   ------------------------------------------------------------------------- */

export function createHospitalScreen(layout, pixelWidth) {
  const { canvas, ctx, W, H, scale } = makeScreen(layout, pixelWidth);

  function vitals(x, y, w, h, d, t, compact) {
    card(ctx, x, y, w, h, 18, UI.navy, 'rgba(12,27,51,0.35)', 30, 12);
    const beat = 60 / d.bpm;
    const pulse = Math.exp(-mod(t - 0.37 * beat, beat) * 7);
    ctx.fillStyle = UI.red;
    ctx.save();
    ctx.translate(x + 26, y + 30);
    ctx.scale(1 + 0.18 * pulse, 1 + 0.18 * pulse);
    heartPath(ctx, 0, 0, 22);
    ctx.fill();
    ctx.restore();
    text(ctx, 'Live vitals', x + 44, y + 35, compact ? 13 : 14, 600, '#9FB3C8');
    text(ctx, String(d.bpm), x + w - 58, y + 38, compact ? 22 : 26, 800, UI.white, 'right');
    text(ctx, 'bpm', x + w - 52, y + 37, 12, 600, '#9FB3C8');
    // Grid
    ctx.strokeStyle = 'rgba(61,220,151,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = x + 16; gx < x + w - 10; gx += 16) { ctx.moveTo(gx, y + 52); ctx.lineTo(gx, y + h - 14); }
    for (let gy = y + 56; gy < y + h - 10; gy += 16) { ctx.moveTo(x + 14, gy); ctx.lineTo(x + w - 14, gy); }
    ctx.stroke();
    ecg(ctx, x + 14, y + h - 24, w - 28, (h - 70) * 0.9, t, d.bpm, UI.ecg);
  }

  function chip(x, y, w, h, label, on, size, sub) {
    ctx.fillStyle = on ? UI.teal : UI.white;
    ctx.strokeStyle = on ? UI.teal : UI.line;
    ctx.lineWidth = 1.5;
    rr(ctx, x, y, w, h, 12); ctx.fill(); ctx.stroke();
    if (sub) {
      text(ctx, sub, x + w / 2, y + h * 0.4, size * 0.8, 600, on ? '#CFF1EE' : UI.muted, 'center');
      text(ctx, label, x + w / 2, y + h * 0.78, size * 1.25, 800, on ? UI.white : UI.ink, 'center');
    } else {
      text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, size, 600, on ? UI.white : UI.ink, 'center');
    }
  }

  function drawLaptop(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const d = DEPTS[c.cur];
    const ph = c.ph;
    const pickDay = ph > 0.62 || c.prog > 0 ? d.day : DEPTS[mod(c.cur - 1, N)].day;
    const pickSlot = ph > 1.02 && c.prog === 0;
    const press = bump(ph, 1.42, 1.66);
    const done = ramp(ph, 1.62, 1.85) * (1 - ramp(ph, 2.55, 2.85));

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    // Soft teal blobs
    const g1 = ctx.createRadialGradient(980, 380, 10, 980, 380, 520);
    g1.addColorStop(0, 'rgba(14,138,140,0.16)');
    g1.addColorStop(1, 'rgba(14,138,140,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    // Nav
    ctx.fillStyle = UI.white;
    ctx.fillRect(0, 0, W, 76);
    ctx.fillStyle = UI.line;
    ctx.fillRect(0, 76, W, 1);
    crossLogo(ctx, 76, 38, 36);
    text(ctx, 'Velora', 104, 38, 22, 800, UI.ink, 'left', -0.3);
    text(ctx, 'HOSPITALS', 105, 56, 10, 700, UI.teal, 'left', 3);
    let mx = 380;
    for (const m of ['Departments', 'Find a doctor', 'Health checks', 'Patient portal']) {
      text(ctx, m, mx, 45, 16, 500, m === 'Find a doctor' ? UI.ink : UI.muted);
      if (m === 'Find a doctor') { ctx.fillStyle = UI.teal; ctx.fillRect(mx, 55, measure(ctx, m, 16, 500), 3); }
      mx += measure(ctx, m, 16, 500) + 32;
    }
    const ep = (t * 0.8) % 1;
    ctx.strokeStyle = alpha(UI.red, 0.5 * (1 - ep));
    ctx.lineWidth = 2;
    rr(ctx, 1030 - ep * 6, 18 - ep * 6, 210 + ep * 12, 40 + ep * 12, 20 + ep * 6); ctx.stroke();
    ctx.fillStyle = UI.red;
    rr(ctx, 1030, 18, 210, 40, 20); ctx.fill();
    phoneIcon(ctx, 1056, 38, 22, UI.white);
    text(ctx, 'Emergency 24/7', 1148, 44, 16, 700, UI.white, 'center');

    // Left column
    ctx.fillStyle = UI.tealSoft;
    rr(ctx, 64, 118, 268, 32, 16); ctx.fill();
    ctx.fillStyle = UI.teal;
    ctx.beginPath(); ctx.arc(84, 134, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'MULTISPECIALITY CARE · 24/7', 98, 139, 12, 700, UI.teal, 'left', 1.5);
    text(ctx, 'Expert care,', 64, 222, 60, 800, UI.ink, 'left', -1.5);
    text(ctx, 'minutes away.', 64, 290, 60, 800, UI.teal, 'left', -1.5);
    text(ctx, 'Book a specialist in under a minute, get', 64, 334, 18, 400, UI.muted);
    text(ctx, 'lab reports online and skip the waiting room.', 64, 360, 18, 400, UI.muted);
    // Search
    card(ctx, 64, 392, 470, 60, 30, UI.white, 'rgba(11,37,69,0.08)', 18, 6);
    ctx.strokeStyle = UI.muted; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(96, 420, 8, 0, Math.PI * 2); ctx.moveTo(102, 426); ctx.lineTo(108, 432); ctx.stroke();
    ctx.save();
    ctx.globalAlpha = c.fade;
    text(ctx, `${d.name} near you`, 118, 428, 16, 500, UI.ink);
    ctx.restore();
    ctx.fillStyle = UI.ink;
    rr(ctx, 424, 400, 102, 44, 22); ctx.fill();
    text(ctx, 'Search', 475, 428, 15, 700, UI.white, 'center');
    // Feature row
    const feats = [['24/7', 'Emergency & ICU'], ['Online', 'Lab reports'], ['Cashless', 'Insurance']];
    feats.forEach(([a, b], i) => {
      const fx = 64 + i * 160;
      text(ctx, a, fx, 504, 24, 800, UI.ink, 'left', -0.5);
      text(ctx, b, fx, 528, 14, 500, UI.muted);
    });

    // Vitals monitor card (left, below)
    vitals(64, 566, 300, 150, d, t, false);
    // Lab report card
    card(ctx, 384, 566, 190, 150, 18, UI.white, 'rgba(11,37,69,0.10)', 24, 8);
    ctx.fillStyle = UI.tealSoft;
    rr(ctx, 402, 584, 40, 48, 8); ctx.fill();
    ctx.strokeStyle = UI.teal; ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(410, 598 + i * 10); ctx.lineTo(434 - (i === 2 ? 8 : 0), 598 + i * 10); } ctx.stroke();
    text(ctx, 'Blood report', 402, 656, 15, 700, UI.ink);
    const rep = ramp(mod(t, 6), 0.5, 3.5);
    ctx.fillStyle = UI.line;
    rr(ctx, 402, 670, 152, 6, 3); ctx.fill();
    ctx.fillStyle = rep >= 1 ? '#18A058' : UI.teal;
    rr(ctx, 402, 670, 152 * Math.max(0.04, rep), 6, 3); ctx.fill();
    text(ctx, rep >= 1 ? 'Ready to download' : 'Processing…', 402, 698, 13, 600, rep >= 1 ? '#18A058' : UI.muted);

    // Booking card
    const bx = 640, by = 104, bw = 576, bh = 620;
    card(ctx, bx, by, bw, bh, 26, UI.white, 'rgba(11,37,69,0.14)', 50, 18);
    calIcon(ctx, bx + 42, by + 44, 24, UI.teal);
    text(ctx, 'Book an appointment', bx + 64, by + 52, 22, 800, UI.ink, 'left', -0.3);
    text(ctx, 'Avg. wait under 10 min', bx + bw - 30, by + 50, 13, 600, '#18A058', 'right');

    // Department tiles
    const tw = 122, th = 92, tg = 12;
    DEPTS.forEach((dp, i) => {
      const tx = bx + 30 + i * (tw + tg), ty = by + 80;
      const on = i === c.cur;
      ctx.fillStyle = on ? UI.tealSoft : UI.white;
      ctx.strokeStyle = on ? UI.teal : UI.line;
      ctx.lineWidth = on ? 2 : 1.5;
      rr(ctx, tx, ty, tw, th, 16); ctx.fill(); ctx.stroke();
      const bob = on ? Math.sin(t * 4) * 1.5 : 0;
      deptIcon(ctx, dp.icon, tx + tw / 2, ty + 36 + bob, 34, on ? UI.teal : UI.muted);
      text(ctx, dp.name, tx + tw / 2, ty + 76, 13, 700, on ? UI.teal : UI.ink, 'center');
    });

    // Doctor
    const dy = by + 196;
    ctx.save();
    ctx.globalAlpha = c.fade;
    const sl = (1 - c.fade) * 8;
    avatar(ctx, d, bx + 66, dy + 44 + sl, 36);
    text(ctx, d.doc, bx + 116, dy + 38 + sl, 20, 800, UI.ink, 'left', -0.3);
    text(ctx, `${d.role} · ${d.exp} experience`, bx + 116, dy + 62 + sl, 14, 500, UI.muted);
    ctx.restore();
    ctx.fillStyle = '#E3F6EC';
    rr(ctx, bx + bw - 150, dy + 26, 120, 30, 15); ctx.fill();
    ctx.fillStyle = '#18A058';
    ctx.beginPath(); ctx.arc(bx + bw - 134, dy + 41, 4, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'Available today', bx + bw - 124, dy + 46, 12, 700, '#18A058');
    ctx.fillStyle = UI.line;
    ctx.fillRect(bx + 30, dy + 92, bw - 60, 1);

    // Dates
    const dateY = by + 306;
    text(ctx, 'Choose a date', bx + 30, dateY, 14, 700, UI.ink);
    const dw = 78, dg = 9.6;
    DAYS.forEach(([wd, n], i) => {
      chip(bx + 30 + i * (dw + dg), dateY + 14, dw, 62, String(n), i === pickDay, 14, wd);
    });
    // Slots
    const slotY = by + 406;
    text(ctx, 'Available slots', bx + 30, slotY, 14, 700, UI.ink);
    const sw = 164, sh = 42, sg = 12;
    SLOTS.forEach((s, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const on = pickSlot && i === d.slot;
      const pop = on ? 1 + 0.06 * bump(ph, 1.02, 1.25) : 1;
      ctx.save();
      const sx = bx + 30 + col * (sw + sg), sy = slotY + 14 + row * (sh + 10);
      ctx.translate(sx + sw / 2, sy + sh / 2);
      ctx.scale(pop, pop);
      chip(-sw / 2, -sh / 2, sw, sh, s, on, 15);
      ctx.restore();
    });
    // Confirm
    const btnY = by + bh - 58;
    button(ctx, bx + bw / 2, btnY, bw - 60, 56, done > 0.5 ? 'Appointment booked' : 'Confirm appointment', done > 0.5 ? '#18A058' : UI.teal, UI.white, press, 17);
    if (done > 0.5) checkCircle(ctx, bx + bw / 2 - 118, btnY, 11, 'rgba(255,255,255,0.25)', ramp(ph, 1.62, 1.9));

    // Pointer walks through the booking
    const tiles = (i) => [bx + 30 + i * (tw + tg) + tw / 2 + 8, by + 80 + 50];
    const dayPos = [bx + 30 + d.day * (dw + dg) + dw / 2 + 6, dateY + 14 + 36];
    const slotPos = [bx + 30 + (d.slot % 3) * (sw + sg) + sw / 2 + 10, slotY + 14 + Math.floor(d.slot / 3) * (sh + 10) + 24];
    const btnPos = [bx + bw / 2 + 60, btnY + 6];
    const [tx0, ty0] = tiles(c.cur);
    const p = c.prog > 0
      ? { x: btnPos[0] + (tiles(mod(c.idx + 1, N))[0] - btnPos[0]) * c.prog, y: btnPos[1] + (tiles(mod(c.idx + 1, N))[1] - btnPos[1]) * c.prog, press: bump(c.prog, 0.75, 1) }
      : pointerPath(ph, [[0, tx0, ty0], [0.15, tx0, ty0], [0.6, dayPos[0], dayPos[1], 1], [1.0, slotPos[0], slotPos[1], 1], [1.4, btnPos[0], btnPos[1], 1], [2.4, btnPos[0], btnPos[1]]]);
    pointer(ctx, p.x, p.y, p.press);

    // Confirmation toast
    if (done > 0) {
      ctx.save();
      ctx.globalAlpha = done;
      ctx.translate(0, (1 - done) * 12);
      const ty = by + bh + 8;
      card(ctx, bx + 70, ty, bw - 140, 62, 16, UI.ink, 'rgba(11,37,69,0.35)', 30, 10);
      checkCircle(ctx, bx + 104, ty + 31, 15, '#18A058', ramp(ph, 1.7, 2.0));
      text(ctx, 'Appointment confirmed', bx + 130, ty + 26, 16, 700, UI.white);
      text(ctx, `${d.doc} · ${DAYS[d.day][0]} ${DAYS[d.day][1]}, ${SLOTS[d.slot]}`, bx + 130, ty + 46, 13, 500, '#A9BCD0');
      ctx.restore();
    }
  }

  function drawPhone(t) {
    const c = cycle(t, HOLD, MOVE, N);
    const d = DEPTS[c.cur];
    const ph = c.ph;
    const cx = W / 2;
    const pickDay = ph > 0.62 || c.prog > 0 ? d.day : DEPTS[mod(c.cur - 1, N)].day;
    const pickSlot = ph > 1.02 && c.prog === 0;
    const press = bump(ph, 1.42, 1.66);
    const done = ramp(ph, 1.62, 1.85) * (1 - ramp(ph, 2.55, 2.85));

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    statusBar(ctx, W, UI.ink);
    crossLogo(ctx, 40, 86, 30);
    text(ctx, 'Velora', 64, 85, 19, 800, UI.ink);
    text(ctx, 'HOSPITALS', 65, 100, 8, 700, UI.teal, 'left', 2.5);
    const ep = (t * 0.8) % 1;
    ctx.fillStyle = alpha(UI.red, 0.3 * (1 - ep));
    ctx.beginPath(); ctx.arc(W - 40, 86, 18 + ep * 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = UI.red;
    ctx.beginPath(); ctx.arc(W - 40, 86, 18, 0, Math.PI * 2); ctx.fill();
    phoneIcon(ctx, W - 40, 86, 20, UI.white);

    text(ctx, 'Hello! How can we', 24, 150, 24, 800, UI.ink, 'left', -0.5);
    text(ctx, 'help you today?', 24, 180, 24, 800, UI.teal, 'left', -0.5);

    // Department tiles
    const tw = 82, tg = 8;
    DEPTS.forEach((dp, i) => {
      const tx = 24 + i * (tw + tg), ty = 202;
      const on = i === c.cur;
      ctx.fillStyle = on ? UI.teal : UI.white;
      ctx.strokeStyle = on ? UI.teal : UI.line;
      ctx.lineWidth = 1.5;
      rr(ctx, tx, ty, tw, 84, 16); ctx.fill(); ctx.stroke();
      deptIcon(ctx, dp.icon, tx + tw / 2, ty + 34, 30, on ? UI.white : UI.teal);
      text(ctx, dp.name, tx + tw / 2, ty + 70, 10.5, 700, on ? UI.white : UI.ink, 'center');
    });

    vitals(24, 304, W - 48, 120, d, t, true);

    // Doctor card
    card(ctx, 24, 444, W - 48, 86, 18, UI.white, 'rgba(11,37,69,0.08)', 16, 6);
    ctx.save();
    ctx.globalAlpha = c.fade;
    avatar(ctx, d, 64, 487, 26);
    text(ctx, d.doc, 102, 482, 16, 800, UI.ink);
    text(ctx, d.role, 102, 503, 12, 500, UI.muted);
    ctx.restore();
    ctx.fillStyle = '#18A058';
    ctx.beginPath(); ctx.arc(W - 48, 487, 5, 0, Math.PI * 2); ctx.fill();

    // Dates (5)
    text(ctx, 'Choose a date', 24, 560, 13, 700, UI.ink);
    const dw = 62, dg = 7;
    DAYS.slice(0, 5).forEach(([wd, n], i) => chip(24 + i * (dw + dg), 572, dw, 58, String(n), i === pickDay, 12, wd));
    // Slots (first 3 then 3)
    text(ctx, 'Available slots', 24, 660, 13, 700, UI.ink);
    const sw = (W - 48 - 16) / 3;
    SLOTS.forEach((s, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      chip(24 + col * (sw + 8), 672 + row * 46, sw, 38, s, pickSlot && i === d.slot, 12.5);
    });
    button(ctx, cx, 820, W - 48, 54, done > 0.5 ? 'Appointment booked' : 'Confirm appointment', done > 0.5 ? '#18A058' : UI.teal, UI.white, press, 16);
    homeIndicator(ctx, W, H, UI.ink);

    // Tap ripples instead of a pointer on the phone
    const taps = [[0.6, 24 + d.day * (dw + dg) + dw / 2, 601], [1.0, 24 + (d.slot % 3) * (sw + 8) + sw / 2, 691 + Math.floor(d.slot / 3) * 46], [1.4, cx, 820]];
    for (const [at, x, y] of taps) {
      const k = (ph - at) / 0.45;
      if (k > 0 && k < 1 && c.prog === 0) {
        ctx.fillStyle = alpha(UI.ink, 0.18 * (1 - k));
        ctx.beginPath(); ctx.arc(x, y, 10 + 26 * easeOut(k), 0, Math.PI * 2); ctx.fill();
      }
    }

    if (done > 0) {
      ctx.save();
      ctx.globalAlpha = done;
      ctx.translate(0, (1 - done) * -12);
      card(ctx, 16, 48, W - 32, 62, 16, UI.ink, 'rgba(11,37,69,0.35)', 24, 8);
      checkCircle(ctx, 46, 79, 14, '#18A058', ramp(ph, 1.7, 2.0));
      text(ctx, 'Appointment confirmed', 70, 75, 14, 700, UI.white);
      text(ctx, `${DAYS[d.day][0]} ${DAYS[d.day][1]}, ${SLOTS[d.slot]} · ${d.doc}`, 70, 95, 11.5, 500, '#A9BCD0');
      ctx.restore();
    }
  }

  function render(t) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (layout === 'phone') drawPhone(t); else drawLaptop(t);
  }

  return { canvas, render, width: W, height: H };
}


