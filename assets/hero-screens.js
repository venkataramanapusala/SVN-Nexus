/* ==========================================================================
   SVN Nexus — live sample-site screens on the static hero image (phones, no WebGL)

   The static render already shows the store on both screens. Here we lay two
   small 2D canvases exactly over those screens (a CSS matrix3d perspective
   transform per screen) and play the rotating sample sites (hero-showcase.js),
   so phones get the same animation without loading Three.js. Skipped for
   reduced motion.
   ========================================================================== */

import { createShowcaseScreen, bindSiteCard } from './hero-showcase.js';

// Screen corners in the 1234×989 static image (top-left, top-right,
// bottom-left, bottom-right), projected from the same camera as hero3d.js.
const IMG_W = 1234;
const LAPTOP = [[489.03, 46.03], [1169.97, 67.02], [424.66, 489.41], [1100.36, 584.58]];
const PHONE = [[976.99, 242.82], [1162.74, 251.96], [920.86, 864.98], [1098.27, 936.88]];
// Phone body outline: the laptop screen is hidden where the phone sits in front of it.
const PHONE_BODY = [[917.2, 845.5], [968.9, 267], [971.7, 253.7], [977.3, 242.6], [984.8, 235.3], [993.2, 233],
  [1146.5, 239.7], [1172.9, 242.4], [1182.3, 245.7], [1189.9, 254.4], [1194.3, 267.2], [1194.9, 282],
  [1135.2, 911.8], [1131.9, 925.3], [1125.4, 935.3], [1116.7, 940.2], [1090.2, 942.1], [1080.7, 941.1],
  [934.6, 881], [927, 875.2], [921.1, 865.1], [917.8, 852.3]];

/* ---- 2D projective transform (unit rectangle → quad) ---- */
function adj(m) {
  return [
    m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
}
function mulMM(a, b) {
  const c = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let s = 0;
    for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j];
    c[3 * i + j] = s;
  }
  return c;
}
function mulMV(m, v) {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
function basis(p) {
  const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1];
  const v = mulMV(adj(m), [p[3][0], p[3][1], 1]);
  return mulMM(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
}
function matrix3d(w, h, quad) {
  const s = basis([[0, 0], [w, 0], [0, h], [w, h]]);
  const d = basis(quad);
  const t = mulMM(d, adj(s));
  const n = t.map((x) => x / t[8]);
  return `matrix3d(${n[0]},${n[3]},0,${n[6]},${n[1]},${n[4]},0,${n[7]},0,0,1,0,${n[2]},${n[5]},0,${n[8]})`;
}

export function mountScreens(container, img) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const layer = document.createElement('div');
  layer.className = 'hero-screens';
  layer.setAttribute('aria-hidden', 'true');

  // CSS size of each canvas before the perspective transform.
  const LAP_CSS = { w: 320, h: 200 };
  const PH_CSS = { w: 100, h: 225 };
  const lap = createShowcaseScreen('laptop', Math.round(LAP_CSS.w * dpr * 1.25));
  const ph = createShowcaseScreen('phone', Math.round(PH_CSS.w * dpr * 1.25));
  bindSiteCard(container, lap);

  const lapClip = document.createElement('div');
  lapClip.className = 'hero-screen-clip';
  for (const [c, size, radius] of [[lap.canvas, LAP_CSS, 0], [ph.canvas, PH_CSS, 11.5]]) {
    c.className = 'hero-screen';
    c.style.width = `${size.w}px`;
    c.style.height = `${size.h}px`;
    if (radius) c.style.borderRadius = `${radius}px`;
  }
  lapClip.appendChild(lap.canvas);
  layer.append(lapClip, ph.canvas);
  container.appendChild(layer);

  function layout() {
    const iw = img.clientWidth, ih = img.clientHeight;
    if (!iw || !ih) return;
    const k = iw / IMG_W;
    layer.style.left = `${img.offsetLeft}px`;
    layer.style.top = `${img.offsetTop}px`;
    layer.style.width = `${iw}px`;
    layer.style.height = `${ih}px`;
    const sc = (q) => q.map(([x, y]) => [x * k, y * k]);
    lap.canvas.style.transform = matrix3d(LAP_CSS.w, LAP_CSS.h, sc(LAPTOP));
    ph.canvas.style.transform = matrix3d(PH_CSS.w, PH_CSS.h, sc(PHONE));
    const hole = sc(PHONE_BODY).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    lapClip.style.clipPath = `path(evenodd, 'M0 0 H${iw} V${ih} H0 Z ${hole} Z')`;
  }
  layout();
  window.addEventListener('resize', layout, { passive: true });

  // Keep the overlay floating in step with the image's CSS float animation.
  const sync = () => {
    const a = img.getAnimations ? img.getAnimations()[0] : null;
    const b = layer.getAnimations ? layer.getAnimations()[0] : null;
    if (a && b && a.startTime !== null) b.startTime = a.startTime;
  };

  const t0 = performance.now();
  let raf = 0, running = false, last = -1;
  function tick(now) {
    const t = (now - t0) / 1000;
    if (t - last >= 1 / 30) {         // 30 fps is plenty for this
      last = t;
      lap.render(t);
      ph.render(t);
    }
    raf = requestAnimationFrame(tick);
  }
  lap.render(0); ph.render(0);
  requestAnimationFrame(() => { sync(); layer.classList.add('is-live'); });

  function play() { if (!running) { running = true; raf = requestAnimationFrame(tick); } }
  function pause() { if (running) { running = false; cancelAnimationFrame(raf); } }
  let inView = true;
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView && !document.hidden) play(); else pause();
  }).observe(container);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else if (inView) play(); });
  play();

  return { destroy() { pause(); layer.remove(); window.removeEventListener('resize', layout); } };
}
