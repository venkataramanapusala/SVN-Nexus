/* ==========================================================================
   SVN Nexus — animated "online clothing store" screens for the hero devices

   Draws a fictional fashion store (THREADLINE) on a 2D canvas: garments hang
   on a rail and slide through in turn (hoodies, shirts, caps, shoes) with a
   little pendulum swing. The same canvases are used as live textures on the
   WebGL laptop/phone (hero3d.js) and as flat overlays on the static image on
   phones (hero-screens.js). Everything is drawn in code: no images, no
   real brands or logos.
   ========================================================================== */

const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

const UI = {
  bg: '#F4EFE8',
  bg2: '#ECE4D9',
  ink: '#1E1B18',
  muted: '#7A716A',
  line: '#E2D9CD',
  accent: '#C2552B',
  white: '#FFFFFF',
};

export const PRODUCTS = [
  { kind: 'hoodie', cat: 'Hoodies', label: 'Hoodie', name: 'Cloud Fleece Hoodie', price: '₹1,899', color: '#7FA383' },
  { kind: 'tee', cat: 'Shirts', label: 'T-shirt', name: 'Everyday Cotton Tee', price: '₹699', color: '#EE7B5F' },
  { kind: 'cap', cat: 'Caps', label: 'Cap', name: 'Six-Panel Cotton Cap', price: '₹549', color: '#2E4A7D' },
  { kind: 'shoes', cat: 'Shoes', label: 'Sneakers', name: 'Street Runner Sneakers', price: '₹2,499', color: '#F7F6F2', accent: '#4F46E5' },
  { kind: 'shirt', cat: 'Shirts', label: 'Shirt', name: 'Linen Oxford Shirt', price: '₹1,299', color: '#9DC3E8' },
  { kind: 'hoodie', cat: 'Hoodies', label: 'Hoodie', name: 'Heavyweight Pullover', price: '₹2,199', color: '#E2A63B' },
  { kind: 'cap', cat: 'Caps', label: 'Cap', name: 'Washed Dad Cap', price: '₹499', color: '#8C2F39' },
  { kind: 'shoes', cat: 'Shoes', label: 'Sneakers', name: 'High-Top Canvas', price: '₹1,999', color: '#262A36', accent: '#F97316' },
];
const CATS = ['Hoodies', 'Shirts', 'Caps', 'Shoes'];
const SWATCHES = ['#7FA383', '#EE7B5F', '#2E4A7D', '#E2A63B', '#262A36'];

/* Timing: each item holds for HOLD seconds, then the rail slides for MOVE. */
const HOLD = 2.1;
const MOVE = 0.9;
/** How long the showcase stays on this site: three items, ending on the third one's hold. */
export const SHOW = 2 * (HOLD + MOVE) + HOLD;
const PERIOD = HOLD + MOVE;

const N = PRODUCTS.length;
const mod = (a, n) => ((a % n) + n) % n;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * (3 - 2 * x);
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

function railPosition(t) {
  const idx = Math.floor(t / PERIOD);
  const ph = t - idx * PERIOD;
  const prog = ph < HOLD ? 0 : easeInOut((ph - HOLD) / MOVE);
  return { pos: idx + prog, idx, ph, prog };
}

/* ---------------------------------------------------------------------------
   Garments. Local units: the hook sits on the rail at (0, 0); a garment is
   about 1.2 units wide and hangs about 1.1 units down.
   ------------------------------------------------------------------------- */

function hook(ctx) {
  ctx.strokeStyle = '#9AA0A8';
  ctx.lineWidth = 0.014;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0.13);
  ctx.lineTo(0, -0.004);
  ctx.arc(0.034, -0.004, 0.034, Math.PI, Math.PI * 2.3);
  ctx.stroke();
}

function hanger(ctx) {
  hook(ctx);
  ctx.strokeStyle = '#B98A5A';
  ctx.lineWidth = 0.034;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.44, 0.27);
  ctx.lineTo(0, 0.12);
  ctx.lineTo(0.44, 0.27);
  ctx.stroke();
}

function fabricShading(ctx, path) {
  ctx.save();
  ctx.clip(path);
  const g = ctx.createLinearGradient(-0.6, 0, 0.6, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.10)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = g;
  ctx.fillRect(-0.7, 0, 1.4, 1.3);
  const v = ctx.createLinearGradient(0, 0.1, 0, 1.15);
  v.addColorStop(0, 'rgba(0,0,0,0.10)');
  v.addColorStop(0.25, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = v;
  ctx.fillRect(-0.7, 0, 1.4, 1.3);
  ctx.restore();
}

function folds(ctx, color, lines) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.008;
  ctx.lineCap = 'round';
  for (const [x1, y1, cx, cy, x2, y2] of lines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
}

function drawHoodie(ctx, p) {
  const c = p.color;
  hanger(ctx);
  // Hood behind the neck
  ctx.fillStyle = shade(c, -0.22);
  ctx.beginPath();
  ctx.ellipse(0, 0.19, 0.22, 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = new Path2D();
  body.moveTo(-0.16, 0.15);
  body.lineTo(-0.40, 0.23);
  body.quadraticCurveTo(-0.51, 0.27, -0.535, 0.42);
  body.lineTo(-0.585, 0.93);
  body.lineTo(-0.44, 0.955);
  body.lineTo(-0.39, 0.52);
  body.lineTo(-0.375, 1.07);
  body.lineTo(0.375, 1.07);
  body.lineTo(0.39, 0.52);
  body.lineTo(0.44, 0.955);
  body.lineTo(0.585, 0.93);
  body.lineTo(0.535, 0.42);
  body.quadraticCurveTo(0.51, 0.27, 0.40, 0.23);
  body.lineTo(0.16, 0.15);
  body.quadraticCurveTo(0, 0.31, -0.16, 0.15);
  body.closePath();
  ctx.fillStyle = c;
  ctx.fill(body);

  // Ribbed hem and cuffs
  const rib = shade(c, -0.12);
  ctx.fillStyle = rib;
  ctx.fillRect(-0.375, 1.0, 0.75, 0.07);
  ctx.beginPath();
  ctx.moveTo(-0.578, 0.865); ctx.lineTo(-0.447, 0.893); ctx.lineTo(-0.44, 0.955); ctx.lineTo(-0.585, 0.93); ctx.closePath();
  ctx.moveTo(0.578, 0.865); ctx.lineTo(0.447, 0.893); ctx.lineTo(0.44, 0.955); ctx.lineTo(0.585, 0.93); ctx.closePath();
  ctx.fill();

  // Kangaroo pocket
  ctx.fillStyle = shade(c, -0.06);
  ctx.strokeStyle = shade(c, -0.25);
  ctx.lineWidth = 0.007;
  ctx.beginPath();
  ctx.moveTo(-0.2, 0.69); ctx.lineTo(0.2, 0.69); ctx.lineTo(0.27, 0.93); ctx.lineTo(-0.27, 0.93); ctx.closePath();
  ctx.fill(); ctx.stroke();

  folds(ctx, shade(c, -0.18), [
    [-0.3, 0.35, -0.26, 0.5, -0.29, 0.62],
    [0.31, 0.37, 0.27, 0.5, 0.3, 0.6],
    [-0.5, 0.5, -0.47, 0.65, -0.5, 0.8],
    [0.5, 0.5, 0.47, 0.65, 0.5, 0.8],
  ]);
  fabricShading(ctx, body);

  // Hood opening and drawstrings
  ctx.fillStyle = shade(c, -0.38);
  ctx.beginPath();
  ctx.moveTo(-0.16, 0.15);
  ctx.quadraticCurveTo(0, 0.31, 0.16, 0.15);
  ctx.quadraticCurveTo(0, 0.2, -0.16, 0.15);
  ctx.fill();
  ctx.strokeStyle = '#F5F1EA';
  ctx.lineWidth = 0.013;
  ctx.beginPath();
  ctx.moveTo(-0.055, 0.25); ctx.quadraticCurveTo(-0.07, 0.36, -0.06, 0.47);
  ctx.moveTo(0.055, 0.25); ctx.quadraticCurveTo(0.075, 0.35, 0.07, 0.44);
  ctx.stroke();
  ctx.fillStyle = '#C9C3BA';
  ctx.fillRect(-0.068, 0.46, 0.017, 0.04);
  ctx.fillRect(0.062, 0.43, 0.017, 0.04);
}

function drawTee(ctx, p) {
  const c = p.color;
  hanger(ctx);
  const body = new Path2D();
  body.moveTo(-0.15, 0.15);
  body.lineTo(-0.40, 0.22);
  body.lineTo(-0.62, 0.47);
  body.lineTo(-0.50, 0.58);
  body.lineTo(-0.385, 0.46);
  body.lineTo(-0.37, 1.0);
  body.quadraticCurveTo(0, 1.02, 0.37, 1.0);
  body.lineTo(0.385, 0.46);
  body.lineTo(0.50, 0.58);
  body.lineTo(0.62, 0.47);
  body.lineTo(0.40, 0.22);
  body.lineTo(0.15, 0.15);
  body.quadraticCurveTo(0, 0.28, -0.15, 0.15);
  body.closePath();
  ctx.fillStyle = c;
  ctx.fill(body);

  // Sleeve hems
  ctx.strokeStyle = shade(c, -0.18);
  ctx.lineWidth = 0.01;
  ctx.beginPath();
  ctx.moveTo(-0.595, 0.495); ctx.lineTo(-0.485, 0.595);
  ctx.moveTo(0.595, 0.495); ctx.lineTo(0.485, 0.595);
  ctx.moveTo(-0.37, 0.97); ctx.quadraticCurveTo(0, 0.99, 0.37, 0.97);
  ctx.stroke();

  // Chest print: a simple sun-over-waves mark (made up, not a brand)
  ctx.strokeStyle = '#FFF6EC';
  ctx.lineWidth = 0.016;
  ctx.beginPath();
  ctx.arc(0, 0.5, 0.09, Math.PI, 0);
  ctx.moveTo(-0.13, 0.535); ctx.quadraticCurveTo(-0.065, 0.5, 0, 0.535); ctx.quadraticCurveTo(0.065, 0.57, 0.13, 0.535);
  ctx.stroke();

  folds(ctx, shade(c, -0.15), [
    [-0.25, 0.62, -0.22, 0.78, -0.26, 0.92],
    [0.24, 0.66, 0.21, 0.8, 0.25, 0.93],
  ]);
  fabricShading(ctx, body);

  // Neck rib with the inside of the back neck
  ctx.fillStyle = shade(c, -0.32);
  ctx.beginPath();
  ctx.moveTo(-0.15, 0.15);
  ctx.quadraticCurveTo(0, 0.28, 0.15, 0.15);
  ctx.quadraticCurveTo(0, 0.19, -0.15, 0.15);
  ctx.fill();
  ctx.strokeStyle = shade(c, -0.12);
  ctx.lineWidth = 0.026;
  ctx.beginPath();
  ctx.moveTo(-0.15, 0.16);
  ctx.quadraticCurveTo(0, 0.29, 0.15, 0.16);
  ctx.stroke();
}

function drawShirt(ctx, p) {
  const c = p.color;
  hanger(ctx);
  const body = new Path2D();
  body.moveTo(-0.15, 0.15);
  body.lineTo(-0.39, 0.22);
  body.quadraticCurveTo(-0.49, 0.26, -0.51, 0.4);
  body.lineTo(-0.56, 0.95);
  body.lineTo(-0.45, 0.97);
  body.lineTo(-0.385, 0.5);
  body.lineTo(-0.375, 1.03);
  body.quadraticCurveTo(-0.2, 1.0, 0, 1.11);
  body.quadraticCurveTo(0.2, 1.0, 0.375, 1.03);
  body.lineTo(0.385, 0.5);
  body.lineTo(0.45, 0.97);
  body.lineTo(0.56, 0.95);
  body.lineTo(0.51, 0.4);
  body.quadraticCurveTo(0.49, 0.26, 0.39, 0.22);
  body.lineTo(0.15, 0.15);
  body.closePath();
  ctx.fillStyle = c;
  ctx.fill(body);

  // Cuffs
  ctx.fillStyle = shade(c, -0.1);
  ctx.beginPath();
  ctx.moveTo(-0.553, 0.88); ctx.lineTo(-0.44, 0.9); ctx.lineTo(-0.45, 0.97); ctx.lineTo(-0.56, 0.95); ctx.closePath();
  ctx.moveTo(0.553, 0.88); ctx.lineTo(0.44, 0.9); ctx.lineTo(0.45, 0.97); ctx.lineTo(0.56, 0.95); ctx.closePath();
  ctx.fill();

  // Fine check pattern
  ctx.save();
  ctx.clip(body);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  for (let x = -0.6; x <= 0.6; x += 0.07) { ctx.moveTo(x, 0); ctx.lineTo(x, 1.2); }
  for (let y = 0.15; y <= 1.15; y += 0.07) { ctx.moveTo(-0.6, y); ctx.lineTo(0.6, y); }
  ctx.stroke();
  ctx.restore();

  // Placket, buttons and chest pocket
  ctx.strokeStyle = shade(c, -0.22);
  ctx.lineWidth = 0.008;
  ctx.beginPath();
  ctx.moveTo(0.02, 0.27); ctx.lineTo(0.02, 1.08);
  ctx.moveTo(-0.025, 0.27); ctx.lineTo(-0.025, 1.08);
  ctx.stroke();
  ctx.strokeRect(-0.27, 0.42, 0.14, 0.15);
  ctx.fillStyle = '#FBFAF7';
  for (const y of [0.36, 0.52, 0.68, 0.84, 0.99]) {
    ctx.beginPath(); ctx.arc(0, y, 0.014, 0, Math.PI * 2); ctx.fill();
  }
  fabricShading(ctx, body);

  // Collar
  ctx.fillStyle = shade(c, -0.35);
  ctx.beginPath();
  ctx.moveTo(-0.15, 0.15); ctx.quadraticCurveTo(0, 0.12, 0.15, 0.15); ctx.lineTo(0, 0.28); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c, 0.12);
  ctx.strokeStyle = shade(c, -0.25);
  ctx.lineWidth = 0.007;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.16, 0.13);
    ctx.lineTo(s * 0.015, 0.29);
    ctx.lineTo(s * 0.13, 0.33);
    ctx.lineTo(s * 0.22, 0.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
}

function drawCap(ctx, p) {
  const c = p.color;
  hook(ctx);
  // Clip that holds the cap by its button
  ctx.strokeStyle = '#9AA0A8';
  ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.moveTo(0, 0.13); ctx.lineTo(0, 0.25); ctx.stroke();
  ctx.fillStyle = '#80868F';
  ctx.fillRect(-0.03, 0.2, 0.06, 0.05);

  // Back strap visible under the crown
  ctx.fillStyle = shade(c, -0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0.6, 0.3, 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crown
  const crown = new Path2D();
  crown.moveTo(-0.33, 0.6);
  crown.bezierCurveTo(-0.34, 0.2, 0.34, 0.2, 0.33, 0.6);
  crown.quadraticCurveTo(0, 0.66, -0.33, 0.6);
  crown.closePath();
  ctx.fillStyle = c;
  ctx.fill(crown);

  // Panel seams and eyelets
  ctx.strokeStyle = shade(c, -0.3);
  ctx.lineWidth = 0.008;
  ctx.beginPath();
  ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(-0.13, 0.36, -0.17, 0.62);
  ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(0.13, 0.36, 0.17, 0.62);
  ctx.moveTo(0, 0.3); ctx.lineTo(0, 0.63);
  ctx.stroke();
  ctx.fillStyle = shade(c, -0.35);
  for (const x of [-0.19, 0.19]) { ctx.beginPath(); ctx.arc(x, 0.4, 0.011, 0, Math.PI * 2); ctx.fill(); }

  // Front patch (abstract mark, no brand)
  ctx.fillStyle = '#F3EBDD';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-0.085, 0.43, 0.17, 0.09, 0.02); else ctx.rect(-0.085, 0.43, 0.17, 0.09);
  ctx.fill();
  ctx.strokeStyle = c;
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(-0.05, 0.495); ctx.lineTo(-0.015, 0.455); ctx.lineTo(0.015, 0.49); ctx.lineTo(0.05, 0.455);
  ctx.stroke();
  fabricShading(ctx, crown);

  // Button
  ctx.fillStyle = shade(c, -0.2);
  ctx.beginPath(); ctx.ellipse(0, 0.3, 0.03, 0.016, 0, 0, Math.PI * 2); ctx.fill();

  // Brim, curving toward the viewer
  const brim = new Path2D();
  brim.moveTo(-0.34, 0.6);
  brim.bezierCurveTo(-0.27, 0.8, 0.27, 0.8, 0.34, 0.6);
  brim.quadraticCurveTo(0, 0.67, -0.34, 0.6);
  brim.closePath();
  ctx.fillStyle = shade(c, -0.08);
  ctx.fill(brim);
  ctx.save();
  ctx.clip(brim);
  const g = ctx.createLinearGradient(0, 0.6, 0, 0.76);
  g.addColorStop(0, 'rgba(0,0,0,0.25)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(-0.4, 0.55, 0.8, 0.3);
  ctx.strokeStyle = shade(c, 0.2);
  ctx.lineWidth = 0.006;
  ctx.setLineDash([0.018, 0.012]);
  ctx.beginPath();
  ctx.moveTo(-0.29, 0.635); ctx.bezierCurveTo(-0.22, 0.77, 0.22, 0.77, 0.29, 0.635);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function shoe(ctx, p, mirror) {
  const c = p.color;
  const dark = p.color === '#262A36';
  ctx.save();
  if (mirror) ctx.scale(-1, 1);
  // Sole
  ctx.fillStyle = dark ? '#F1ECE2' : '#FFFFFF';
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.04);
  ctx.quadraticCurveTo(-0.32, 0.12, -0.24, 0.125);
  ctx.lineTo(0.27, 0.125);
  ctx.quadraticCurveTo(0.31, 0.12, 0.3, 0.04);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.moveTo(-0.27, 0.1); ctx.lineTo(0.28, 0.1); ctx.stroke();

  // Upper
  const upper = new Path2D();
  upper.moveTo(-0.3, 0.05);
  upper.quadraticCurveTo(-0.31, -0.04, -0.19, -0.06);
  upper.lineTo(-0.03, -0.1);
  upper.lineTo(0.1, dark ? -0.27 : -0.19);
  upper.quadraticCurveTo(0.18, dark ? -0.3 : -0.23, 0.25, dark ? -0.27 : -0.19);
  upper.quadraticCurveTo(0.31, -0.05, 0.3, 0.05);
  upper.closePath();
  ctx.fillStyle = c;
  ctx.fill(upper);
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.16)';
  ctx.stroke(upper);

  // Toe cap and heel panel in the accent colour
  ctx.save();
  ctx.clip(upper);
  ctx.fillStyle = dark ? '#3A3F4D' : '#ECEAE4';
  ctx.beginPath(); ctx.ellipse(-0.27, 0.03, 0.12, 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(0.14, 0.06); ctx.quadraticCurveTo(0.12, -0.08, 0.2, -0.3); ctx.lineTo(0.4, -0.3); ctx.lineTo(0.4, 0.06); ctx.closePath();
  ctx.fill();
  // Side swoop (generic curve, not a brand mark)
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 0.022;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-0.16, 0.0); ctx.quadraticCurveTo(-0.02, 0.06, 0.1, -0.06); ctx.stroke();
  const g = ctx.createLinearGradient(0, -0.3, 0, 0.08);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(-0.4, -0.35, 0.8, 0.45);
  ctx.restore();

  // Laces
  ctx.strokeStyle = dark ? '#F1ECE2' : '#C9C4BB';
  ctx.lineWidth = 0.01;
  ctx.beginPath();
  const top = dark ? -0.25 : -0.17;
  for (let i = 0; i < 4; i++) {
    const f = i / 3;
    const x = -0.02 + f * 0.11, y = -0.095 + f * (top + 0.095);
    ctx.moveTo(x - 0.03, y - 0.015); ctx.lineTo(x + 0.03, y + 0.02);
    ctx.moveTo(x - 0.03, y + 0.02); ctx.lineTo(x + 0.03, y - 0.015);
  }
  ctx.stroke();
  ctx.restore();
}

function drawShoes(ctx, p) {
  hook(ctx);
  const dark = p.color === '#262A36';
  const shoes = [
    { x: -0.19, y: 0.56, r: -0.22, mirror: false },
    { x: 0.18, y: 0.68, r: 0.2, mirror: true },
  ];
  // Laces from the hook down to each shoe's collar
  ctx.strokeStyle = dark ? '#E9E3D8' : '#BDB6AB';
  ctx.lineWidth = 0.011;
  for (const s of shoes) {
    const lx = (s.mirror ? -0.1 : 0.1) * 1.12;
    const ly = (dark ? -0.27 : -0.19) * 1.12;
    const gx = s.x + lx * Math.cos(s.r) - ly * Math.sin(s.r);
    const gy = s.y + lx * Math.sin(s.r) + ly * Math.cos(s.r);
    ctx.beginPath();
    ctx.moveTo(0, 0.13);
    ctx.quadraticCurveTo((gx) * 0.4, (gy + 0.13) * 0.5, gx, gy);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, 0.13); ctx.lineTo(0, 0.04); ctx.stroke();
  for (const s of shoes) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.r);
    ctx.scale(1.12, 1.12);
    shoe(ctx, p, s.mirror);
    ctx.restore();
  }
}

const DRAW = { hoodie: drawHoodie, tee: drawTee, shirt: drawShirt, cap: drawCap, shoes: drawShoes };

function drawItem(ctx, p, x, y, size, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  if (p.kind === 'cap') ctx.scale(1.3, 1.3);
  // Soft drop shadow on the wall behind the garment
  ctx.shadowColor = 'rgba(60,40,20,0.22)';
  ctx.shadowBlur = size * 0.06;
  ctx.shadowOffsetX = size * 0.02;
  ctx.shadowOffsetY = size * 0.04;
  DRAW[p.kind](ctx, p);
  ctx.restore();
}

/* ---------------------------------------------------------------------------
   Small UI helpers
   ------------------------------------------------------------------------- */

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function text(ctx, str, x, y, size, weight, color, align = 'left', spacing = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function bagIcon(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.09;
  ctx.lineJoin = 'round';
  rr(ctx, x - s * 0.42, y - s * 0.2, s * 0.84, s * 0.7, s * 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - s * 0.2, s * 0.2, Math.PI, 0);
  ctx.stroke();
}

function badge(ctx, x, y, n, pop) {
  const r = 11 * (1 + 0.35 * pop);
  ctx.fillStyle = UI.accent;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(n), x, y + 4.5, 13, 700, UI.white, 'center');
}

function rail(ctx, x1, x2, y) {
  const g = ctx.createLinearGradient(0, y - 6, 0, y + 6);
  g.addColorStop(0, '#D9DCE0');
  g.addColorStop(0.5, '#8E949C');
  g.addColorStop(1, '#5D636B');
  ctx.fillStyle = g;
  rr(ctx, x1, y - 5, x2 - x1, 10, 5);
  ctx.fill();
}

/* ---------------------------------------------------------------------------
   Screen factory
   ------------------------------------------------------------------------- */

export function createStoreScreen(layout, pixelWidth) {
  const W = layout === 'phone' ? 400 : 1280;
  const H = layout === 'phone' ? 900 : 800;
  const scale = (pixelWidth || W) / W;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');

  // Swing: one damped pendulum driven by the rail's acceleration.
  let theta = 0, omega = 0, lastT = null, lastPos = null, lastVel = 0;

  function swing(t, pos) {
    if (lastT === null || t < lastT || t - lastT > 0.25) {
      lastT = t; lastPos = pos; lastVel = 0;
      return;
    }
    const dt = Math.max(1e-3, t - lastT);
    const vel = (pos - lastPos) / dt;
    const acc = (vel - lastVel) / dt;
    const steps = Math.ceil(dt / 0.008);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      omega += (-38 * theta - 2.6 * omega + 0.05 * acc) * h;
      theta += omega * h;
    }
    lastT = t; lastPos = pos; lastVel = vel;
  }

  function cartCount(idx, ph) { return 2 + mod(idx, 7) + (ph > 1.35 && ph < HOLD + MOVE ? 1 : 0); }
  function pressAmount(ph) { return ph > 1.1 && ph < 1.4 ? Math.sin(((ph - 1.1) / 0.3) * Math.PI) : 0; }
  function popAmount(ph) { return ph > 1.35 && ph < 1.65 ? Math.sin(((ph - 1.35) / 0.3) * Math.PI) : 0; }

  function drawRail(cx, y, spacing, unit, pos, t, x1, x2) {
    rail(ctx, x1, x2, y);
    ctx.save();
    ctx.beginPath(); ctx.rect(x1, 0, x2 - x1, H); ctx.clip();
    const first = Math.floor(pos) - 3;
    // Draw far items first so the featured one is on top.
    const order = [];
    for (let j = first; j <= first + 6; j++) order.push(j);
    order.sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos));
    for (const j of order) {
      const d = j - pos;
      const x = cx + d * spacing;
      if (x < x1 - spacing || x > x2 + spacing) continue;
      const near = clamp01(1 - Math.abs(d));
      const size = unit * (0.78 + 0.22 * smooth(near));
      const idle = Math.sin(t * 1.6 + j * 1.9) * 0.018;
      const angle = theta * (0.8 + 0.4 * mod(j, 3) / 2) + idle;
      ctx.globalAlpha = 1 - 0.25 * clamp01(Math.abs(d) - 0.2);
      drawItem(ctx, PRODUCTS[mod(j, N)], x, y, size, angle);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // Rail end caps drawn over the hooks
    ctx.fillStyle = '#6B7179';
    ctx.beginPath(); ctx.arc(x1 + 4, y, 8, 0, Math.PI * 2); ctx.arc(x2 - 4, y, 8, 0, Math.PI * 2); ctx.fill();
  }

  function drawLaptop(t) {
    const { pos, idx, ph, prog } = railPosition(t);
    swing(t, pos);
    const cur = PRODUCTS[mod(idx + (prog > 0.5 ? 1 : 0), N)];
    const fade = prog > 0 ? Math.abs(prog - 0.5) * 2 : 1;

    // Background wall with a soft spotlight on the rail
    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    const cx = 880;
    const spot = ctx.createRadialGradient(cx, 360, 30, cx, 380, 430);
    spot.addColorStop(0, 'rgba(255,255,255,0.95)');
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(460, 70, W - 460, H - 70);
    ctx.fillStyle = UI.bg2;
    ctx.fillRect(460, 640, W - 460, H - 640);
    ctx.fillStyle = UI.line;
    ctx.fillRect(460, 640, W - 460, 2);

    // Nav bar
    ctx.fillStyle = UI.white;
    ctx.fillRect(0, 0, W, 72);
    ctx.fillStyle = UI.line;
    ctx.fillRect(0, 72, W, 1);
    text(ctx, 'THREADLINE', 56, 46, 24, 800, UI.ink, 'left', 4);
    const menu = ['New in', 'Hoodies', 'Shirts', 'Caps', 'Shoes', 'Sale'];
    let mx = 430;
    for (const m of menu) {
      const active = m === cur.cat;
      text(ctx, m, mx, 44, 17, active ? 700 : 500, m === 'Sale' ? UI.accent : active ? UI.ink : UI.muted);
      if (active) { ctx.fillStyle = UI.ink; ctx.fillRect(mx, 54, ctx.measureText(m).width, 3); }
      mx += ctx.measureText(m).width + 34;
    }
    // Search, wishlist, bag
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(1080, 34, 9, 0, Math.PI * 2); ctx.moveTo(1087, 41); ctx.lineTo(1094, 48); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1140, 46); ctx.bezierCurveTo(1118, 32, 1126, 18, 1140, 28); ctx.bezierCurveTo(1154, 18, 1162, 32, 1140, 46);
    ctx.stroke();
    bagIcon(ctx, 1200, 36, 26, UI.ink);
    badge(ctx, 1216, 22, cartCount(idx, ph), popAmount(ph));

    // Left column
    text(ctx, "WINTER DROP · 2026", 56, 140, 15, 700, UI.accent, 'left', 3);
    text(ctx, 'Fresh fits,', 56, 204, 54, 800, UI.ink, 'left', -1);
    text(ctx, 'on rotation.', 56, 264, 54, 800, UI.ink, 'left', -1);
    text(ctx, 'Hoodies, shirts, caps and shoes,', 56, 306, 18, 400, UI.muted);
    text(ctx, 'restocked every week.', 56, 332, 18, 400, UI.muted);

    ctx.fillStyle = UI.line;
    ctx.fillRect(56, 362, 360, 1);

    ctx.save();
    ctx.globalAlpha = fade;
    const slide = (1 - fade) * 10;
    // Category chip
    ctx.font = `700 13px ${FONT}`;
    const chipW = ctx.measureText(cur.label.toUpperCase()).width + 30;
    ctx.fillStyle = shade(cur.color, 0.75);
    rr(ctx, 56, 386 + slide, chipW, 28, 14); ctx.fill();
    text(ctx, cur.label.toUpperCase(), 56 + chipW / 2, 405 + slide, 13, 700, shade(cur.color === '#F7F6F2' ? '#4F46E5' : cur.color, -0.45), 'center', 1.5);
    text(ctx, cur.name, 56, 458 + slide, 30, 700, UI.ink, 'left', -0.5);
    text(ctx, cur.price, 56, 500 + slide, 28, 800, UI.ink);
    ctx.font = `800 28px ${FONT}`;
    const pw = ctx.measureText(cur.price).width;
    text(ctx, 'Free delivery', 56 + pw + 18, 497 + slide, 16, 500, '#2F7D57');
    ctx.restore();

    // Colours and sizes
    SWATCHES.forEach((s, i) => {
      const x = 70 + i * 36, y = 540;
      ctx.fillStyle = s;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      if (s === cur.color || (i === 4 && !SWATCHES.includes(cur.color))) {
        ctx.strokeStyle = UI.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.stroke();
      }
    });
    const sizes = cur.kind === 'shoes' ? ['7', '8', '9', '10'] : cur.kind === 'cap' ? ['One size'] : ['S', 'M', 'L', 'XL'];
    let sx = 56;
    sizes.forEach((s, i) => {
      ctx.font = `600 16px ${FONT}`;
      const w = Math.max(52, ctx.measureText(s).width + 30);
      const sel = i === 1 || sizes.length === 1;
      ctx.fillStyle = sel ? UI.ink : UI.white;
      ctx.strokeStyle = sel ? UI.ink : UI.line;
      ctx.lineWidth = 1.5;
      rr(ctx, sx, 572, w, 44, 10); ctx.fill(); ctx.stroke();
      text(ctx, s, sx + w / 2, 600, 16, 600, sel ? UI.white : UI.ink, 'center');
      sx += w + 10;
    });

    // Add to bag (presses itself once per item)
    const press = pressAmount(ph);
    ctx.save();
    ctx.translate(56 + 150, 674);
    ctx.scale(1 - 0.04 * press, 1 - 0.04 * press);
    ctx.fillStyle = press > 0.2 ? UI.accent : UI.ink;
    rr(ctx, -150, -29, 300, 58, 29); ctx.fill();
    bagIcon(ctx, -62, 2, 20, UI.white);
    text(ctx, 'Add to bag', 12, 6, 18, 700, UI.white, 'center');
    ctx.restore();
    ctx.strokeStyle = UI.line; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(56 + 300 + 40, 674, 29, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(396, 685); ctx.bezierCurveTo(378, 673, 384, 660, 396, 668); ctx.bezierCurveTo(408, 660, 414, 673, 396, 685);
    ctx.stroke();
    text(ctx, 'Easy 7-day returns · COD available', 56, 748, 15, 500, UI.muted);

    // The rail
    drawRail(cx, 140, 300, 330, pos, t, 486, W - 26);

    // Category pills under the rail
    let total = 0;
    ctx.font = `600 15px ${FONT}`;
    const widths = CATS.map((c) => ctx.measureText(c).width + 36);
    total = widths.reduce((a, b) => a + b, 0) + 12 * (CATS.length - 1);
    let px = cx - total / 2;
    CATS.forEach((c, i) => {
      const active = c === cur.cat;
      ctx.fillStyle = active ? UI.ink : UI.white;
      rr(ctx, px, 692, widths[i], 40, 20); ctx.fill();
      text(ctx, c, px + widths[i] / 2, 717, 15, 600, active ? UI.white : UI.ink, 'center');
      px += widths[i] + 12;
    });
    // Progress dots
    for (let i = 0; i < N; i++) {
      const a = mod(idx + (prog > 0.5 ? 1 : 0), N) === i;
      ctx.fillStyle = a ? UI.ink : '#CFC6B9';
      rr(ctx, cx - N * 9 + i * 18 + (a ? -4 : 0), 756, a ? 16 : 8, 8, 4); ctx.fill();
    }
  }

  function drawPhone(t) {
    const { pos, idx, ph, prog } = railPosition(t);
    swing(t, pos);
    const cur = PRODUCTS[mod(idx + (prog > 0.5 ? 1 : 0), N)];
    const fade = prog > 0 ? Math.abs(prog - 0.5) * 2 : 1;
    const cx = W / 2;

    ctx.fillStyle = UI.bg;
    ctx.fillRect(0, 0, W, H);
    const spot = ctx.createRadialGradient(cx, 330, 20, cx, 340, 260);
    spot.addColorStop(0, 'rgba(255,255,255,0.95)');
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 150, W, 420);

    // Status bar
    text(ctx, '9:41', 34, 38, 16, 700, UI.ink);
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.5;
    rr(ctx, 338, 26, 26, 13, 3.5); ctx.stroke();
    ctx.fillStyle = UI.ink; rr(ctx, 340.5, 28.5, 19, 8, 2); ctx.fill();
    ctx.fillRect(365.5, 30, 2, 5);
    for (let i = 0; i < 4; i++) ctx.fillRect(302 + i * 6, 36 - i * 3, 4, 3 + i * 3);

    // App header
    ctx.fillStyle = UI.ink;
    for (let i = 0; i < 3; i++) rr(ctx, 26, 76 + i * 7, i === 1 ? 14 : 20, 2.6, 1.3), ctx.fill();
    text(ctx, 'THREADLINE', cx, 92, 19, 800, UI.ink, 'center', 3);
    bagIcon(ctx, 362, 85, 22, UI.ink);
    badge(ctx, 376, 72, cartCount(idx, ph), popAmount(ph));

    // Category chips
    ctx.font = `600 14px ${FONT}`;
    const widths = CATS.map((c) => ctx.measureText(c).width + 28);
    const total = widths.reduce((a, b) => a + b, 0) + 8 * (CATS.length - 1);
    let px = cx - total / 2;
    CATS.forEach((c, i) => {
      const active = c === cur.cat;
      ctx.fillStyle = active ? UI.ink : UI.white;
      rr(ctx, px, 118, widths[i], 34, 17); ctx.fill();
      text(ctx, c, px + widths[i] / 2, 140, 14, 600, active ? UI.white : UI.ink, 'center');
      px += widths[i] + 8;
    });

    drawRail(cx, 192, 320, 285, pos, t, 8, W - 8);

    // Dots
    for (let i = 0; i < N; i++) {
      const a = mod(idx + (prog > 0.5 ? 1 : 0), N) === i;
      ctx.fillStyle = a ? UI.ink : '#CFC6B9';
      rr(ctx, cx - N * 7 + i * 14 + (a ? -3 : 0), 520, a ? 12 : 6, 6, 3); ctx.fill();
    }

    // Product sheet
    ctx.fillStyle = UI.white;
    ctx.shadowColor = 'rgba(60,40,20,0.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = -4;
    rr(ctx, 0, 552, W, H - 552, [28, 28, 0, 0]); ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.save();
    ctx.globalAlpha = fade;
    const slide = (1 - fade) * 8;
    text(ctx, cur.label.toUpperCase(), 28, 594 + slide, 12, 700, UI.accent, 'left', 2);
    text(ctx, cur.name, 28, 628 + slide, 23, 700, UI.ink, 'left', -0.3);
    text(ctx, cur.price, 28, 664 + slide, 22, 800, UI.ink);
    text(ctx, 'Free delivery', W - 28, 662 + slide, 14, 600, '#2F7D57', 'right');
    ctx.restore();

    const sizes = cur.kind === 'shoes' ? ['7', '8', '9', '10'] : cur.kind === 'cap' ? ['One size'] : ['S', 'M', 'L', 'XL'];
    let sx = 28;
    sizes.forEach((s, i) => {
      ctx.font = `600 15px ${FONT}`;
      const w = Math.max(56, ctx.measureText(s).width + 28);
      const sel = i === 1 || sizes.length === 1;
      ctx.fillStyle = sel ? UI.ink : UI.white;
      ctx.strokeStyle = sel ? UI.ink : UI.line;
      ctx.lineWidth = 1.5;
      rr(ctx, sx, 690, w, 42, 12); ctx.fill(); ctx.stroke();
      text(ctx, s, sx + w / 2, 716, 15, 600, sel ? UI.white : UI.ink, 'center');
      sx += w + 10;
    });

    const press = pressAmount(ph);
    ctx.save();
    ctx.translate(cx, 788);
    ctx.scale(1 - 0.04 * press, 1 - 0.04 * press);
    ctx.fillStyle = press > 0.2 ? UI.accent : UI.ink;
    rr(ctx, -(W - 56) / 2, -28, W - 56, 56, 28); ctx.fill();
    bagIcon(ctx, -58, 2, 19, UI.white);
    text(ctx, 'Add to bag', 12, 6, 17, 700, UI.white, 'center');
    ctx.restore();

    // Home indicator
    ctx.fillStyle = UI.ink;
    rr(ctx, cx - 64, H - 22, 128, 5, 2.5); ctx.fill();
  }

  function render(t) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (layout === 'phone') drawPhone(t); else drawLaptop(t);
  }

  return { canvas, render, width: W, height: H };
}
