/* ==========================================================================
   SVN Nexus — 3D carousel for the website makeover preview (Three.js)

   createStage(container, items, { palette, onChange }) → { go, hop, dispose, flat }

   Photos on a plain background are cut out and become thick stand-up
   figures; other photos become solid panels; items without a photo become
   panels with their title. They stand on podiums on a turning ring that can
   be dragged, swiped, clicked or stepped. Without WebGL the front item is
   shown as a plain picture (flat: true).
   ========================================================================== */

const VENDOR = new URL('./vendor/three/', import.meta.url).href;
const TEX = 512;

const makeCanvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/* ---------- Photo → cut-out ---------- */

/** True when nearly everything that is left hangs together. Loose text and scattered parts look better on a panel. */
function inOnePiece(d, w, h) {
  const CELL = 10, cw = Math.ceil(w / CELL), ch = Math.ceil(h / CELL);
  const filled = new Uint16Array(cw * ch);
  for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] >= 40) filled[((p / w / CELL) | 0) * cw + (((p % w) / CELL) | 0)]++;
  const seen = new Uint8Array(cw * ch);
  let all = 0, largest = 0;
  for (let s = 0; s < filled.length; s++) {
    if (filled[s] < 4 || seen[s]) continue;
    let size = 0;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const c = stack.pop();
      size += filled[c];
      const x = c % cw, y = (c / cw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, q = ny * cw + nx;
        if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[q] && filled[q] >= 4) { seen[q] = 1; stack.push(q); }
      }
    }
    all += size;
    largest = Math.max(largest, size);
  }
  return largest > all * 0.88;
}

/** Removes a plain background by filling in from the edges. Returns null when the background isn't plain. */
function cutOut(img) {
  const k = Math.min(1, 440 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;

  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const clear = edge.filter((p) => d[p * 4 + 3] < 40).length;

  if (clear < edge.length * 0.6) {
    const median = (o) => { const v = edge.map((p) => d[p * 4 + o]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const bg = [median(0), median(1), median(2)];
    const dist = (p) => Math.max(Math.abs(d[p * 4] - bg[0]), Math.abs(d[p * 4 + 1] - bg[1]), Math.abs(d[p * 4 + 2] - bg[2]));
    if (edge.filter((p) => dist(p) < 18).length < edge.length * 0.8) return null;
    const seen = new Uint8Array(w * h);
    const stack = [];
    for (const p of edge) if (!seen[p] && dist(p) < 18) { seen[p] = 1; stack.push(p); }
    while (stack.length) {
      const p = stack.pop();
      d[p * 4 + 3] = 0;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q >= 0 && q < w * h && !seen[q] && dist(q) < 18) { seen[q] = 1; stack.push(q); }
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  let x0 = w, y0 = h, x1 = 0, y1 = 0, kept = 0;
  for (let p = 0; p < w * h; p++) {
    if (d[p * 4 + 3] < 40) continue;
    const x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    kept++;
  }
  const share = kept / (w * h);
  if (share < 0.06 || share > 0.93 || !inOnePiece(d, w, h)) return null;
  return { canvas: c, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Square artwork standing on its bottom edge, with the outline used for its thickness. */
function figureArt(cut) {
  const rim = 11, room = TEX - 2 * (rim + 3);
  const k = room / Math.max(cut.w, cut.h);
  const w = cut.w * k, h = cut.h * k, x = (TEX - w) / 2, y = TEX - rim - 3 - h;
  const art = makeCanvas(TEX);
  const a = art.getContext('2d');
  a.imageSmoothingQuality = 'high';
  a.drawImage(cut.canvas, cut.x, cut.y, cut.w, cut.h, x, y, w, h);

  const outline = makeCanvas(TEX);
  const o = outline.getContext('2d');
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    o.drawImage(art, Math.cos(t) * rim, Math.sin(t) * rim);
  }
  o.drawImage(art, 0, 0);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#fff';
  o.fillRect(0, 0, TEX, TEX);

  const face = makeCanvas(TEX);
  const f = face.getContext('2d');
  f.drawImage(outline, 0, 0);
  f.drawImage(art, 0, 0);
  return { face, outline, aspect: 1 };
}

function wrap(ctx, text, width, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  if (lines.length > max) { lines.length = max; lines[max - 1] += '…'; }
  return lines;
}

/** Rounded panel: a photo, or the item's title when there is no photo. */
function panelArt(item, palette) {
  const img = item.img;
  const aspect = img ? Math.min(1.45, Math.max(0.75, img.naturalWidth / img.naturalHeight)) : 0.85;
  const w = aspect >= 1 ? TEX : Math.round(TEX * aspect), h = aspect >= 1 ? Math.round(TEX / aspect) : TEX;
  const shape = (ctx, inset, r) => { ctx.beginPath(); ctx.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r); };
  const outline = makeCanvas(w, h);
  const o = outline.getContext('2d');
  o.fillStyle = '#fff'; shape(o, 1, 40); o.fill();
  const face = makeCanvas(w, h);
  const f = face.getContext('2d');
  f.drawImage(outline, 0, 0);
  f.save();
  shape(f, 13, 29); f.clip();
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    f.fillStyle = '#fff'; f.fillRect(0, 0, w, h);
    f.imageSmoothingQuality = 'high';
    f.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  } else {
    f.fillStyle = palette.solid; f.fillRect(0, 0, w, h);
    f.fillStyle = '#fff';
    f.font = "800 50px 'Plus Jakarta Sans', Inter, sans-serif";
    const lines = wrap(f, item.title, w - 96, 6);
    lines.forEach((l, i) => f.fillText(l, 48, h - 56 - (lines.length - 1 - i) * 60));
  }
  f.restore();
  return { face, outline, aspect };
}

function artFor(item, palette) {
  const cut = item.img && cutOut(item.img);
  return cut ? figureArt(cut) : panelArt(item, palette);
}

/* ---------- Without WebGL ---------- */
function flatStage(container, items, { onChange, palette }) {
  let at = 0;
  const draw = () => {
    const { face } = artFor(items[at], palette);
    face.className = 'mk-flat';
    container.replaceChildren(face);
    onChange(at);
  };
  draw();
  return {
    flat: true,
    go: (d) => { at = (at + d + items.length) % items.length; draw(); },
    hop: () => {},
    dispose: () => container.replaceChildren(),
  };
}

/* ---------- 3D ---------- */
export async function createStage(container, items, opts) {
  const { palette, onChange } = opts;
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);

  let THREE, renderer;
  try {
    THREE = await import(`${VENDOR}three.module.min.js`);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    return flatStage(container, items, opts);
  }
  const { RoomEnvironment } = await import(`${VENDOR}RoomEnvironment.js`);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A ring needs a few figures to look full: repeat short lists.
  const n = items.length;
  const slots = [];
  while (slots.length < Math.max(5, n)) for (let i = 0; i < n; i++) slots.push(i);
  const total = slots.length;
  const STEP = (Math.PI * 2) / total;
  const RADIUS = Math.max(2.5, total * 0.42);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping;   // keep the photos' own colours
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-3.5, 7, RADIUS + 5);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0006;
  const reach = RADIUS + 2;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 30 });
  scene.add(sun, sun.target);

  const colour = (css) => new THREE.Color().setStyle(css.replace(/hsl\((\S+) (\S+) (\S+)\)/, 'hsl($1, $2, $3)'));
  const trash = [renderer, pmrem, env];
  const keep = (x) => { trash.push(x); return x; };

  /* Ring platform */
  const ring = new THREE.Group();
  scene.add(ring);
  const plateMat = [palette.bg3, palette.bg2, palette.bg3].map((c, i) => keep(new THREE.MeshStandardMaterial({ color: colour(c), roughness: 0.7, envMapIntensity: i === 1 ? 1 : 0.35 })));
  const plate = new THREE.Mesh(keep(new THREE.CylinderGeometry(RADIUS + 0.95, RADIUS + 1.02, 0.16, 96)), plateMat);
  plate.position.y = -0.08;
  plate.receiveShadow = true;
  scene.add(plate);
  const podiumGeo = keep(new THREE.CylinderGeometry(0.66, 0.7, 0.3, 64));
  const podiumMat = keep(new THREE.MeshStandardMaterial({ color: colour(palette.podium), roughness: 0.42 }));

  /* Figures: the face, an outline behind it, and stacked outlines in between for thickness */
  const LAYERS = 24, DEPTH = 0.15;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texture = (c) => {
    const t = keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const arts = [];
  const figures = [];
  const hits = [];
  const m4 = new THREE.Matrix4();
  for (let s = 0; s < total; s++) {
    const idx = slots[s];
    if (!arts[idx]) {
      const art = artFor(items[idx], palette);
      const size = 1.75 * (art.aspect === 1 ? 1 : 0.96);   // panels: same area whatever their shape
      const w = size * Math.sqrt(art.aspect), h = size / Math.sqrt(art.aspect);
      arts[idx] = {
        h,
        geo: keep(new THREE.PlaneGeometry(w, h)),
        // Unlit, so product photos keep their true colours.
        face: keep(new THREE.MeshBasicMaterial({ map: texture(art.face), alphaTest: 0.5, toneMapped: false, side: THREE.DoubleSide })),
        side: keep(new THREE.MeshStandardMaterial({ map: texture(art.outline), alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide })),
      };
      // Let the page breathe between items on slow devices.
      await new Promise((r) => setTimeout(r, 0));
    }
    const a = arts[idx];
    const spot = new THREE.Group();
    const angle = s * STEP;
    spot.position.set(Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS);
    spot.rotation.y = angle;
    ring.add(spot);

    const podium = new THREE.Mesh(podiumGeo, podiumMat);
    podium.position.y = 0.15;
    podium.castShadow = podium.receiveShadow = true;
    spot.add(podium);

    const figure = new THREE.Group();
    const layers = keep(new THREE.InstancedMesh(a.geo, a.side, LAYERS));
    for (let i = 0; i < LAYERS; i++) layers.setMatrixAt(i, m4.makeTranslation(0, a.h / 2, -DEPTH / 2 + (DEPTH * i) / LAYERS));
    layers.castShadow = true;
    figure.add(layers);
    const face = new THREE.Mesh(a.geo, a.face);
    face.position.set(0, a.h / 2, DEPTH / 2);
    const back = new THREE.Mesh(a.geo, a.face);   // seen when a figure spins
    back.position.set(0, a.h / 2, -DEPTH / 2 - 0.004);
    figure.add(face, back);
    figure.position.y = 0.3;
    spot.add(figure);
    face.userData.slot = podium.userData.slot = s;
    hits.push(face, podium);
    figures.push(figure);
  }

  /* ---------- Layout: figures to the right of the copy on wide screens ---------- */
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const wide = window.matchMedia('(min-width: 820px)').matches; // same breakpoint as style.css
    camera.aspect = w / h;
    camera.fov = 30;
    const dist = wide ? 7 * Math.max(1, 1.72 / camera.aspect) : 6.6 * Math.max(1, 0.82 / camera.aspect);
    camera.position.set(0, wide ? 2.7 : 2.9, RADIUS + dist);
    camera.lookAt(0, wide ? 1.0 : 0.95, RADIUS * 0.6);
    if (wide) camera.setViewOffset(w, h, -w * 0.215, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (calm) draw(0);
  }

  /* ---------- Movement ---------- */
  let aim = 0;              // slot the ring turns to (keeps counting past a full turn)
  let turn = calm ? 0 : -2.2; // current position, in slots: starts with a short spin-in
  let shown = -1;
  let idle = 0;
  let touched = false;
  let hopT = -1;
  const pointer = { x: 0, y: 0, cx: 0, cy: 0 };
  const wrapSlot = (v) => ((v % total) + total) % total;

  function announce() {
    const s = wrapSlot(Math.round(aim));
    if (s !== shown) { shown = s; onChange(slots[s]); }
  }
  function go(d, byUser = true) {
    aim = Math.round(aim) + d;
    if (byUser) touched = true;
    idle = 0;
    announce();
    if (calm) { turn = aim; draw(0); }
  }

  function draw(t, dt = 0) {
    turn += (aim - turn) * (1 - Math.exp(-dt * 4.2));
    ring.rotation.y = -turn * STEP;
    pointer.cx += (pointer.x - pointer.cx) * 0.07;
    pointer.cy += (pointer.y - pointer.cy) * 0.07;
    scene.rotation.y = pointer.cx * 0.1;
    scene.rotation.x = pointer.cy * 0.03;

    figures.forEach((figure, s) => {
      let off = wrapSlot(s - turn);
      if (off > total / 2) off -= total;
      const near = Math.max(0, 1 - Math.abs(off));
      const front = near * near * (3 - 2 * near);
      figure.scale.setScalar(0.92 + 0.3 * front);
      let y = 0.3 + front * (0.14 + (calm ? 0 : Math.sin(t * 1.7) * 0.05));
      // Figures keep their faces toward the visitor all the way round the ring.
      const world = Math.max(-0.5, Math.min(0.5, off * 0.32));
      let spin = world - off * STEP + front * (calm ? 0.22 : Math.sin(t * 0.8) * 0.42);
      if (hopT >= 0 && front > 0.5) {
        const k = Math.min(1, hopT / 0.8);
        y += Math.sin(k * Math.PI) * 0.55;
        spin += (1 - Math.pow(1 - k, 3)) * Math.PI * 2;
      }
      figure.position.y = y;
      figure.rotation.y = spin;
    });
    if (hopT >= 0) { hopT += dt; if (hopT > 0.8) hopT = -1; }
    renderer.render(scene, camera);
  }

  /* ---------- Drag, swipe and click ---------- */
  let drag = null;
  const ray = new THREE.Raycaster();
  const onDown = (e) => { drag = { id: e.pointerId, x: e.clientX, from: aim, moved: false }; };
  const onMove = (e) => {
    const r = container.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; touched = true; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); }
    if (drag.moved) { aim = drag.from - dx / Math.min(260, r.width * 0.35); idle = 0; announce(); if (calm) { turn = aim; draw(0); } }
  };
  const onUp = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const wasClick = !drag.moved && e.type === 'pointerup';
    drag = null;
    canvas.classList.remove('is-dragging');
    if (wasClick) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const hit = ray.intersectObjects(hits, false)[0];
      if (!hit) return;
      let off = wrapSlot(hit.object.userData.slot - Math.round(aim));
      if (off > total / 2) off -= total;
      if (off) go(off); else if (!calm) hopT = 0;
    } else go(0);
  };
  const onLeave = () => { pointer.x = pointer.y = 0; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);

  /* ---------- Loop (paused when off screen) ---------- */
  let raf = 0, last = 0, clock = 0, inView = true, dead = false;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    clock += dt;
    if (!drag) idle += dt;
    if (idle > (touched ? 9 : 3.6)) go(1, false);
    draw(clock, dt);
  };
  const update = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    if (!dead && !calm && inView && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; update(); });
  io.observe(container);
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  document.addEventListener('visibilitychange', update);

  resize();
  announce();
  draw(0);
  update();

  return {
    flat: false,
    go,
    hop: () => { idle = 0; touched = true; if (!calm) hopT = 0; },
    dispose() {
      dead = true;
      update();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', update);
      trash.reverse().forEach((x) => x.dispose());
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
