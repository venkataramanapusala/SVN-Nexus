/* ==========================================================================
   SVN Nexus — Interactive 3D hero (Three.js / WebGL)

   Progressive enhancement:
   - The static render (assets/hero-3d-devices.webp) is the LCP image and is
     what phones, reduced-motion users and no-WebGL browsers see.
   - On tablet/desktop, after the page has loaded and the browser is idle, this
     module lazy-loads Three.js (self-hosted), builds the same laptop + phone scene
     framed exactly like the static image, cross-fades to it, then animates:
     gentle float, slow sway and a tilt that follows the mouse.
   - Both screens show live, animated sample sites that rotate every ~9 s
     (assets/hero-showcase.js): a clothing store, a café, a hospital and an
     electronics store. Where the 3D scene doesn't run
     (phones, no WebGL), hero-screens.js animates the same sites as overlays
     on the static image instead. Reduced-motion users get the still image.
   - Rendering pauses when the hero is off screen or the tab is hidden.
   ========================================================================== */

// Three.js r170 (MIT), self-hosted in assets/vendor/three/ so there is no third-party dependency.
const VENDOR = new URL('./vendor/three/', import.meta.url).href;

// Every .hero-visual is one laptop + phone pair; data-site-offset picks which
// sample site the pair starts on, so two pairs show different businesses.
const containers = [...document.querySelectorAll('.hero-visual')];

const wideEnough = window.matchMedia('(min-width: 768px)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// On data saver or a 2G connection the still image is the hero: nothing more is downloaded.
// "3g" is left out on purpose: browsers report it for ordinary broadband with a high delay.
const conn = navigator.connection || {};
const lightOnly = Boolean(conn.saveData) || /^(slow-2g|2g)$/.test(conn.effectiveType || '');

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

function whenIdle(fn) {
  const run = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
}

/** Phones: the still image is enough until the visitor touches or scrolls, or the page has settled. */
function whenSettled(fn) {
  const events = ['pointerdown', 'touchstart', 'scroll', 'keydown'];
  let timer = 0;
  const go = () => {
    clearTimeout(timer);
    events.forEach((e) => window.removeEventListener(e, go));
    whenIdle(fn);
  };
  events.forEach((e) => window.addEventListener(e, go, { passive: true }));
  whenIdle(() => { timer = setTimeout(go, 4000); });
}

const siteOffset = (container) => Number(container.dataset.siteOffset) || 0;

function mountFlatScreens(container, fallbackImg) {
  import('./hero-screens.js')
    .then(({ mountScreens }) => mountScreens(container, fallbackImg, siteOffset(container)))
    .catch(() => { /* keep the static image */ });
}

if (!reducedMotion && !lightOnly) {
  const use3d = wideEnough && webglAvailable();
  for (const container of containers) {
    const fallbackImg = container.querySelector('.hero-device');
    if (!fallbackImg) continue;
    if (use3d) whenIdle(() => { mount(container, fallbackImg).catch(() => mountFlatScreens(container, fallbackImg)); });
    else whenSettled(() => mountFlatScreens(container, fallbackImg));
  }
}

async function mount(container, fallbackImg) {
  const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { createShowcaseScreen }] = await Promise.all([
    import(`${VENDOR}three.module.min.js`),
    import(`${VENDOR}RoundedBoxGeometry.js`),
    import(`${VENDOR}RoomEnvironment.js`),
    import('./hero-showcase.js'),
  ]);

  /* ---------- Renderer & canvas (same box as the static image) ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.className = 'hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  /* ---------- Scene, environment, camera ---------- */
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;

  // The static image is a 1370×830 crop of a 1600×1200 render; setViewOffset
  // reproduces that framing so the cross-fade is seamless.
  // The canvas extends MARGIN render-pixels past the image on every side so
  // the devices never clip while they move.
  const FULL_W = 1600, FULL_H = 1200, CROP = { x: 140, y: 180, w: 1370, h: 830 }, MARGIN = 160;
  const camera = new THREE.PerspectiveCamera(26, FULL_W / FULL_H, 0.1, 100);
  camera.position.set(5.2, 2.7, 7.8);
  camera.lookAt(0.45, 0.95, 0.1);
  camera.setViewOffset(FULL_W, FULL_H, CROP.x - MARGIN, CROP.y - MARGIN, CROP.w + 2 * MARGIN, CROP.h + 2 * MARGIN);

  /* ---------- Screen textures: live 2D canvases (rotating sample sites) ---------- */
  // Laptop and phone show the same site: the desktop and mobile versions.
  const offset = siteOffset(container);
  const laptopScreen = createShowcaseScreen('laptop', 1280, offset);
  const phoneScreen = createShowcaseScreen('phone', 400, offset);
  laptopScreen.render(0);
  phoneScreen.render(0);
  const canvasTex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const laptopTex = canvasTex(laptopScreen.canvas);
  const phoneTex = canvasTex(phoneScreen.canvas);
  let lastScreenT = 0;

  /* ---------- Materials ---------- */
  const alu = new THREE.MeshPhysicalMaterial({ color: 0x5b606a, metalness: 1, roughness: 0.38, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x08090b, metalness: 0.1, roughness: 0.8 });
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.75, envMapIntensity: 0.3 });
  const screenMat = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });

  /* ---------- Laptop ---------- */
  const rig = new THREE.Group();          // everything that floats/tilts
  scene.add(rig);
  // Base pose: both devices turned toward the visitor (camera sits ~34° to the right).
  const RIG_YAW = 0.42;
  rig.rotation.y = RIG_YAW;

  const LW = 3.4, LD = 2.3;
  const base = new THREE.Mesh(new RoundedBoxGeometry(LW, 0.1, LD, 6, 0.05), alu);
  base.position.y = 0.05;
  base.castShadow = true;
  rig.add(base);

  const kbWell = new THREE.Mesh(new THREE.BoxGeometry(LW * 0.86, 0.004, LD * 0.42), deck);
  kbWell.position.set(0, 0.101, -0.32);
  rig.add(kbWell);

  // Keys as one instanced mesh (90 keys, 1 draw call).
  const keyGeo = new THREE.BoxGeometry(0.17, 0.012, 0.15);
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, 90);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 15; col++) {
      m.makeTranslation(-LW * 0.41 + col * 0.2 + 0.05, 0.106, -0.32 - LD * 0.19 + row * 0.155 + 0.03);
      keys.setMatrixAt(k++, m);
    }
  }
  rig.add(keys);

  const trackpad = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.006, 0.72, 4, 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0x50555e, metalness: 1, roughness: 0.5 }));
  trackpad.position.set(0, 0.1, 0.62);
  rig.add(trackpad);

  const hinge = new THREE.Group();
  hinge.position.set(0, 0.1, -LD / 2 + 0.02);
  rig.add(hinge);

  const lidH = 2.2;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(LW, lidH, 0.07, 6, 0.03), alu);
  lid.position.set(0, lidH / 2, -0.035);
  lid.castShadow = true;
  hinge.add(lid);

  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.06, lidH - 0.06),
    new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.1, clearcoat: 1 }));
  bezel.position.set(0, lidH / 2, 0.001);
  hinge.add(bezel);

  const sw = LW - 0.22, sh = sw * 0.625;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat(laptopTex));
  screen.position.set(0, lidH / 2 + 0.03, 0.003);
  hinge.add(screen);

  const glare = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0 }));
  glare.position.set(0, lidH / 2 + 0.03, 0.006);
  hinge.add(glare);
  hinge.rotation.x = -0.2;

  /* ---------- Phone ---------- */
  const phone = new THREE.Group();
  rig.add(phone);
  const pw = 0.96, ph = pw * 2.164;
  const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(pw, ph, 0.09, 8, 0.1),
    new THREE.MeshPhysicalMaterial({ color: 0x1b1e25, metalness: 0.9, roughness: 0.25, clearcoat: 1 }));
  phoneBody.castShadow = true;
  phone.add(phoneBody);

  const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.06, ph - 0.06), screenMat(phoneTex));
  pScreen.position.z = 0.0465;
  const mask = document.createElement('canvas');
  mask.width = 256; mask.height = 554;
  const g = mask.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 554);
  g.fillStyle = '#fff'; g.beginPath();
  if (g.roundRect) g.roundRect(0, 0, 256, 554, 30); else g.rect(0, 0, 256, 554);
  g.fill();
  pScreen.material.alphaMap = new THREE.CanvasTexture(mask);
  pScreen.material.transparent = true;
  phone.add(pScreen);

  const island = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.042, 0.004, 6, 0.02), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  island.position.set(0, ph / 2 - 0.075, 0.05);
  phone.add(island);

  const PHONE_POS = new THREE.Vector3(2.12, (ph / 2) * Math.cos(0.12) + 0.01, 1.2);
  const PHONE_ROT = new THREE.Euler(-0.12, 0.1, 0);
  phone.position.copy(PHONE_POS);
  phone.rotation.copy(PHONE_ROT);

  /* ---------- Lights & contact shadow ---------- */
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 8;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb9c2ff, 1.3);
  rim.position.set(-3, 5, -8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9eeaff, 0.6);
  fill.position.set(6, 1, -2);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.6 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------- Sizing ---------- */
  function resize() {
    const iw = fallbackImg.clientWidth;
    const ih = fallbackImg.clientHeight;
    if (!iw || !ih) return;
    const scale = iw / CROP.w;
    const pad = MARGIN * scale;
    const w = Math.round(iw + 2 * pad);
    const h = Math.round(ih + 2 * pad);
    renderer.setSize(w, h, false);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.left = `${fallbackImg.offsetLeft - pad}px`;
    canvas.style.top = `${fallbackImg.offsetTop - pad}px`;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  /* ---------- Interaction: tilt toward the pointer ---------- */
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  /* ---------- Render loop (paused when not visible) ---------- */
  const clock = new THREE.Clock();
  let running = false;
  let rafId = 0;
  let shown = false;

  function frame() {
    const t = clock.getElapsedTime();
    current.x += (target.x - current.x) * 0.05;
    current.y += (target.y - current.y) * 0.05;

    // Ease in the motion over the first 1.5 s so the cross-fade is seamless.
    const amp = Math.min(1, t / 1.5);
    const ease = amp * amp * (3 - 2 * amp);

    rig.rotation.y = RIG_YAW + ease * (Math.sin(t * 0.35) * 0.08 + current.x * 0.16);
    rig.rotation.x = ease * (current.y * 0.05);
    rig.position.y = ease * (Math.sin(t * 0.9) * 0.05);

    phone.position.y = PHONE_POS.y + ease * (Math.sin(t * 1.2 + 1.2) * 0.07 + 0.04);
    phone.rotation.y = PHONE_ROT.y + ease * (Math.sin(t * 0.6) * 0.08 - current.x * 0.1);
    phone.rotation.z = ease * Math.sin(t * 0.8) * 0.025;

    // Redraw the store screens at ~30 fps.
    if (t - lastScreenT >= 1 / 30) {
      lastScreenT = t;
      laptopScreen.render(t);
      phoneScreen.render(t);
      laptopTex.needsUpdate = true;
      phoneTex.needsUpdate = true;
    }

    renderer.render(scene, camera);

    if (!shown) {
      shown = true;
      container.classList.add('is-3d');      // CSS cross-fades image → canvas
    }
    rafId = requestAnimationFrame(frame);
  }

  function play() { if (!running) { running = true; if (!clock.running) clock.start(); rafId = requestAnimationFrame(frame); } }
  function pause() { if (running) { running = false; cancelAnimationFrame(rafId); } }

  let inView = true;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && !document.hidden) play(); else pause();
  }).observe(container);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(); else if (inView) play();
  });

  play();
}
