/* ==========================================================================
   SVN Nexus — live sample-site screens on the static hero image (phones, no WebGL)

   The static render already shows the store on both screens. Here we lay two
   small 2D canvases exactly over those screens (a CSS matrix3d perspective
   transform per screen) and play the rotating sample sites (hero-showcase.js),
   so phones get the same animation without loading Three.js. Skipped for
   reduced motion.
   ========================================================================== */

import { createShowcaseScreen, bindSiteCard, PHONE_OFFSET } from './hero-showcase.js';

// Screen corners in the 1370×830 static image (top-left, top-right,
// bottom-left, bottom-right), projected from the same camera as hero3d.js.
const IMG_W = 1370;
const LAPTOP = [[258.39, 41.83], [1015.73, 46.69], [245.51, 510.9], [1003.38, 534.07]];
const PHONE = [[1044.01, 132.12], [1339.84, 136.45], [1026.88, 782.02], [1317.34, 788.49]];
// Phone body outline: the laptop screen is hidden where the phone sits in front of it.
const PHONE_BODY = [
  [1338.2, 465.6], [1348.8, 156.4], [1348.4, 153.2], [1347.7, 150.1], [1346.8, 147.0], [1345.5, 144.1], [1343.9, 141.3], [1342.1, 138.7],
  [1340.0, 136.2], [1337.7, 134.0], [1335.1, 132.1], [1332.4, 130.4], [1329.5, 129.0], [1326.5, 127.8], [1323.4, 127.0], [1320.2, 126.5],
  [1317.0, 126.3], [1063.9, 122.7], [1060.7, 123.2], [1057.6, 123.9], [1054.5, 124.9], [1051.6, 126.3], [1048.8, 127.9], [1046.2, 129.8],
  [1043.7, 131.9], [1041.5, 134.3], [1039.5, 136.8], [1037.8, 139.5], [1036.3, 142.4], [1035.2, 145.4], [1034.3, 148.6], [1033.8, 151.7],
  [1033.5, 154.9], [1017.8, 762.7], [1018.2, 765.7], [1018.9, 768.8], [1019.9, 771.7], [1021.2, 774.6], [1022.7, 777.3], [1024.5, 779.8],
  [1026.6, 782.1], [1028.9, 784.3], [1031.4, 786.2], [1034.0, 787.8], [1036.8, 789.2], [1039.8, 790.3], [1042.8, 791.2], [1045.9, 791.7],
  [1049.1, 791.9], [1297.4, 797.3], [1300.6, 796.9], [1303.7, 796.2], [1306.7, 795.3], [1309.6, 794.0], [1312.4, 792.5], [1315.0, 790.7],
  [1317.5, 788.6], [1319.7, 786.4], [1321.6, 783.9], [1323.4, 781.3], [1324.8, 778.5], [1326.0, 775.6], [1326.9, 772.6], [1327.5, 769.5]];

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
  const ph = createShowcaseScreen('phone', Math.round(PH_CSS.w * dpr * 1.25), PHONE_OFFSET);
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
