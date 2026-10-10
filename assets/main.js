/* Keshav Raj — portfolio
   1. helpers   2. nav + reveal   3. 3D space   4. voice demo
   5. skills demo   6. classifier demo   7. robot guide */
(() => {
'use strict';

// ───────── 1. helpers ─────────
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
};
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// Runs fn only while el is on screen. Returns nothing; fn(visible) called on change.
function onVisible(el, fn, threshold = 0.25) {
  const io = new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold });
  io.observe(el);
}

// A cancellable timeline: every callback scheduled under a generation is dropped when it changes.
function Timeline() {
  let gen = 0, ids = [];
  return {
    at(ms, fn) { const g = gen; ids.push(setTimeout(() => { if (g === gen) fn(); }, ms)); },
    reset() { gen++; ids.forEach(clearTimeout); ids = []; },
  };
}

// ───────── 2. nav, reveal, tilt ─────────
const nav = $('#nav');
const menuBtn = $('#menuBtn');
const navList = $('#navList');
menuBtn.addEventListener('click', () => {
  const open = navList.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});
$$('#navList a').forEach(a => a.addEventListener('click', () => { navList.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }));

const navLinks = $$('#navList a');
const navTargets = navLinks.map(a => $(a.getAttribute('href')));
function updateNav() {
  nav.classList.toggle('scrolled', scrollY > 30);
  const mid = innerHeight * 0.4;
  let idx = -1;
  navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < mid) idx = i; });
  navLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
}

const revealIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
}), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
$$('.reveal').forEach(el => revealIO.observe(el));

if (finePointer && !reduceMotion) {
  $$('.tilt').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--hx', (-y * 4).toFixed(2) + 'deg');
      card.style.setProperty('--hy', (x * 5).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--hx', '0deg'); card.style.setProperty('--hy', '0deg'); });
  });
  // hero layers drift at different depths with the cursor
  const layers = $$('[data-depth]');
  addEventListener('pointermove', e => {
    if (scrollY > innerHeight) return;
    const mx = e.clientX / innerWidth - 0.5, my = e.clientY / innerHeight - 0.5;
    layers.forEach(el => { const d = +el.dataset.depth; el.style.translate = `${(-mx * d).toFixed(1)}px ${(-my * d * 0.6).toFixed(1)}px`; });
  }, { passive: true });
  const portrait = $('#portrait');
  addEventListener('pointermove', e => {
    if (!portrait) return;
    const r = portrait.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
    portrait.style.transform = `perspective(700px) rotateY(${clamp(dx * 22, -12, 12)}deg) rotateX(${clamp(-dy * 22, -12, 12)}deg)`;
  }, { passive: true });
}

// 3D scroll walkthrough: blocks rise out of depth, sit flat in the middle of
// the screen, and tilt back into depth as they leave.
const depthEls = reduceMotion ? [] : $$('.case, .grid-2 > .card, .ev, .proj, .about-grid > .card, .role-head');
depthEls.forEach(el => { el.classList.remove('reveal', 'in'); el.classList.add('depth'); });
function updateDepth() {
  const vh = innerHeight, mid = vh * 0.5, small = innerWidth < 760;
  depthEls.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;
    // distance from the middle line, 0 while the block spans it
    const d = r.top > mid ? (r.top - mid) / vh : r.bottom < mid ? (r.bottom - mid) / vh : 0;
    const a = clamp(Math.abs(d) - 0.12, 0, 1);
    const k = small ? 0.5 : 1;
    el.style.setProperty('--dz', (-a * 260 * k).toFixed(1) + 'px');
    el.style.setProperty('--rx', (Math.sign(d) * a * 22 * k).toFixed(2) + 'deg');
    el.style.setProperty('--dy', (Math.sign(d) * a * 40 * k).toFixed(1) + 'px');
    el.style.setProperty('--op', clamp(1 - a * 1.1, 0.15, 1).toFixed(3));
  });
}

// avatar bar chart grows when seen
$$('[data-bars]').forEach(box => onVisible(box, v => {
  if (v) $$('.fill', box).forEach(f => { f.style.width = f.dataset.w + '%'; });
}, 0.5));

// ───────── theme toggle (dark is the signature look; light on request) ─────────
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
(function Theme() {
  const btn = $('#themeBtn'); if (!btn) return;
  const meta = $('meta[name="theme-color"]');
  const sync = () => { if (meta) meta.setAttribute('content', document.documentElement.dataset.theme === 'light' ? '#eef2f8' : '#05070d'); };
  sync();
  btn.addEventListener('click', () => {
    const light = document.documentElement.dataset.theme !== 'light';
    if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
    store.set('kr-theme', light ? 'light' : 'dark'); sync();
    dispatchEvent(new Event('kr-theme'));
  });
})();

// ───────── 3. 3D space: skill constellation + scroll walkthrough ─────────
const Space = (() => {
  const api = { fly() {}, setSection() {} };
  const canvas = $('#space');
  if (!window.THREE || !canvas) return api;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return api; }

  const small = innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const isLight = () => document.documentElement.dataset.theme === 'light';
  scene.fog = new THREE.FogExp2(0x05070d, 0.0016);
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1200);

  const CLUSTERS = {
    voice:  { color: 0x4fe3c8, light: 0x0a8f7c, center: [-70, 14, -40],  skills: ['Go', 'VAD', 'Speech-to-text', 'Text-to-speech', 'Barge-in', 'Turn-taking', 'WebSockets', 'Pipecat', 'Prometheus', 'OpenTelemetry', 'k6', 'Video avatar'] },
    agents: { color: 0xffb547, light: 0xc26a00, center: [70, -8, -100],  skills: ['A2A 1.0', 'Agent runtime', 'Skills', 'Pipeline mode', 'Planned mode', 'LangGraph', 'MCP', 'Tool calling', 'Human-in-the-loop', 'Multi-agent', 'Trace analysis'] },
    ml:     { color: 0xff7eb6, light: 0xc02d6e, center: [-48, -28, -175], skills: ['Transformers', 'Distillation', 'ONNX int8', 'e5-small', 'PCA', 'PyTorch', 'Held-out eval', 'Embeddings'] },
    infra:  { color: 0x7aa2ff, light: 0x2f54c4, center: [58, 24, -250],  skills: ['PostgreSQL', 'Redis Streams', 'Kafka', 'Kubernetes', 'Docker', 'nginx', 'AI Gateway', 'JMeter'] },
  };

  // round, soft star sprite
  function dotTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const DOT = dotTexture();

  function labelTexture(text, color) {
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    const fs = 44; g.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    const w = Math.ceil(g.measureText(text).width) + 28; c.width = w; c.height = fs + 22;
    g.font = `600 ${fs}px Inter, system-ui, sans-serif`; g.textBaseline = 'middle';
    g.fillStyle = isLight() ? 'rgba(255,255,255,0.85)' : 'rgba(5,7,13,0.55)'; const r = 14;
    g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, c.height, r); g.arcTo(w, c.height, 0, c.height, r); g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
    g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillText(text, 14, c.height / 2 + 1);
    const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter;
    return { tex, aspect: w / c.height };
  }
  function labelSprite(text, color) {
    const { tex, aspect } = labelTexture(text, color);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    const h = small ? 1.5 : 2.2; s.scale.set(h * aspect, h, 1);
    return s;
  }

  const groups = {};
  Object.entries(CLUSTERS).forEach(([key, cl], ci) => {
    const grp = new THREE.Group(); grp.position.set(...cl.center); scene.add(grp);
    const n = cl.skills.length, R = 15, rand = rng(ci + 7);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963;
      pts.push(new THREE.Vector3(Math.cos(th) * rad * R * 1.25, y * R * 0.8, Math.sin(th) * rad * R).addScalar((rand() - 0.5) * 3));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: cl.color, size: 3.2, map: DOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    grp.add(stars);
    // connect each star to its two nearest neighbours
    const seg = [];
    pts.forEach((p, i) => {
      pts.map((q, j) => [j, p.distanceTo(q)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2)
        .forEach(([j]) => { if (i < j || true) seg.push(p, pts[j]); });
    });
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg),
      new THREE.LineBasicMaterial({ color: cl.color, transparent: true, opacity: 0.18, depthWrite: false }));
    grp.add(lines);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: cl.color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(46, 46, 1); grp.add(glow);
    const labels = pts.map((p, i) => { const s = labelSprite(cl.skills[i], cl.color); s.position.copy(p).add(new THREE.Vector3(0, 2.4, 0)); grp.add(s); return s; });
    groups[key] = { grp, labels, lines, stars, glow, cl, center: new THREE.Vector3(...cl.center), spin: (ci % 2 ? -1 : 1) * 0.05 };
  });

  // far dust
  const dustN = small ? 900 : 2000, dpos = new Float32Array(dustN * 3), dr = rng(99);
  for (let i = 0; i < dustN; i++) { dpos[i * 3] = (dr() - 0.5) * 700; dpos[i * 3 + 1] = (dr() - 0.5) * 420; dpos[i * 3 + 2] = 160 - dr() * 600; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xaab3c6, size: 1.7, map: DOT, transparent: true, opacity: 0.8, depthWrite: false }));
  scene.add(dust);

  // walkthrough camera stations
  const VIEWS = {
    overview: { pos: new THREE.Vector3(0, 8, 125), look: new THREE.Vector3(0, -2, -130) },
    quiet: { pos: new THREE.Vector3(0, 40, 160), look: new THREE.Vector3(0, 60, -130) },
  };
  Object.entries(groups).forEach(([k, g]) => {
    VIEWS[k] = { pos: g.center.clone().add(new THREE.Vector3(small ? 0 : 8, 3, small ? 56 : 48)), look: g.center.clone().add(new THREE.Vector3(small ? 0 : -16, 0, 0)) };
  });

  let active = 'overview', override = null;
  const camPos = VIEWS.overview.pos.clone(), camLook = VIEWS.overview.look.clone();
  camera.position.copy(camPos); camera.lookAt(camLook);
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
  });

  let last = performance.now(), running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { last = performance.now(); requestAnimationFrame(tick); } });
  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const key = override || active, view = VIEWS[key] || VIEWS.overview;
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 1.6);
    const tp = view.pos.clone().add(new THREE.Vector3(mx * 9, -my * 6, 0));
    camPos.lerp(tp, k); camLook.lerp(view.look, k);
    camera.position.copy(camPos); camera.lookAt(camLook);
    Object.entries(groups).forEach(([gk, g]) => {
      if (!reduceMotion) g.grp.rotation.y += g.spin * dt;
      const want = (key === 'overview' ? 0.6 : key === 'quiet' ? 0.04 : (gk === key ? 0.85 : 0.12)) * (small ? 0.55 : 1);
      g.labels.forEach(l => { l.material.opacity += (want - l.material.opacity) * Math.min(1, dt * 3); });
      g.lines.material.opacity += ((gk === key ? 0.4 : 0.16) - g.lines.material.opacity) * Math.min(1, dt * 3);
      g.stars.material.size += ((gk === key ? 4 : 3) - g.stars.material.size) * Math.min(1, dt * 3);
    });
    if (!reduceMotion) dust.rotation.y += dt * 0.006;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  api.setSection = key => { active = key; };
  api.fly = key => { override = key; $$('[data-fly]').forEach(b => b.classList.toggle('on', b.dataset.fly === key)); };
  api.clearOverride = () => { if (override) { override = null; $$('[data-fly]').forEach(b => b.classList.remove('on')); } };

  // light theme: ink-coloured stars on a daylight sky (additive glow vanishes on white)
  function applyTheme() {
    const light = isLight();
    scene.fog.color.setHex(light ? 0xeef2f8 : 0x05070d);
    Object.values(groups).forEach(g => {
      const col = light ? g.cl.light : g.cl.color;
      const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      g.stars.material.color.setHex(col); g.stars.material.blending = blend; g.stars.material.needsUpdate = true;
      g.lines.material.color.setHex(col);
      g.glow.material.color.setHex(col); g.glow.material.blending = blend; g.glow.material.opacity = light ? 0.08 : 0.12; g.glow.material.needsUpdate = true;
      g.labels.forEach((l, i) => {
        const { tex } = labelTexture(g.cl.skills[i], col);
        l.material.map.dispose(); l.material.map = tex; l.material.needsUpdate = true;
      });
    });
    dust.material.color.setHex(light ? 0x56607a : 0xaab3c6); dust.material.opacity = light ? 0.45 : 0.8;
  }
  applyTheme();
  addEventListener('kr-theme', applyTheme);
  return api;
})();

$$('.chip-btn').forEach(b => b.addEventListener('click', () => Space.fly(b.dataset.fly)));

// which section owns the middle of the screen → camera station
const clusterEls = $$('[data-cluster]');
function updateCluster() {
  const mid = innerHeight * 0.5; let key = 'overview';
  clusterEls.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) key = el.dataset.cluster; });
  Space.setSection(key);
  if (scrollY > innerHeight * 0.5 && Space.clearOverride) Space.clearOverride();
}
let scrollQueued = false;
addEventListener('scroll', () => {
  if (scrollQueued) return; scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; updateNav(); updateCluster(); updateDepth(); });
}, { passive: true });
addEventListener('resize', updateDepth);
updateNav(); updateCluster(); updateDepth();

// ───────── 4. voice pipeline demo ─────────
(function VoiceDemo() {
  const root = $('#voiceDemo'); if (!root) return;
  const stage = $('.vd-stage', root), logEl = $('[data-log]', root);
  const capU = $('[data-cap=user]', root), capB = $('[data-cap=bot]', root);
  const btnPlay = $('[data-vd=play]', root), btnInt = $('[data-vd=interrupt]', root);
  const NS = 'http://www.w3.org/2000/svg';
  const LAYOUT = {
    h: { vb: [960, 300], w: 164, h: 66, nodes: { caller: [95, 150], vad: [285, 56], stt: [480, 56], turn: [675, 56], brain: [865, 150], tts: [580, 246] } },
    v: { vb: [380, 312], w: 156, h: 58, nodes: { caller: [92, 42], vad: [288, 42], stt: [288, 156], turn: [288, 270], brain: [92, 270], tts: [92, 156] } },
  };
  const INFO = { caller: ['Caller', 'phone audio'], vad: ['VAD', 'is someone talking?'], stt: ['Speech-to-text', 'streaming'], turn: ['Turn', 'whose turn is it?'], brain: ['Brain', 'agent runtime + LLM'], tts: ['Text-to-speech', 'streaming audio'] };
  const SEGS = [['caller', 'vad'], ['vad', 'stt'], ['stt', 'turn'], ['turn', 'brain'], ['brain', 'tts'], ['tts', 'caller']];
  const TURNS = [
    { u: 'Hi, I need to move my dentist appointment to Friday.', b: 'Sure. Friday has two open slots, ten in the morning or three in the afternoon. Which one works better for you?' },
    { u: 'Three works.', b: "Done. You're booked for Friday at three, and a confirmation text is on its way." },
  ];
  const BARGE = { u: 'Actually, wait. Can we do Thursday instead?', b: 'Of course. Thursday has a four o\'clock slot. Should I book that?' };

  let layoutKey = null, paths = [], lens = [], nodeEls = {}, pktLayer;
  function build() {
    const key = stage.clientWidth < 500 ? 'v' : 'h';
    if (key === layoutKey) return; layoutKey = key;
    const L = LAYOUT[key]; stage.innerHTML = '';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${L.vb[0]} ${L.vb[1]}`); svg.setAttribute('class', 'lay-' + key);
    paths = []; lens = []; nodeEls = {};
    SEGS.forEach(([a, b]) => {
      const [ax, ay] = L.nodes[a], [bx, by] = L.nodes[b];
      const d = key === 'h'
        ? `M${ax} ${ay} C${(ax + bx) / 2} ${ay}, ${(ax + bx) / 2} ${by}, ${bx} ${by}`
        : `M${ax} ${ay} C${ax} ${(ay + by) / 2}, ${bx} ${(ay + by) / 2}, ${bx} ${by}`;
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'vd-path');
      svg.appendChild(p); paths.push(p);
    });
    pktLayer = document.createElementNS(NS, 'g'); svg.appendChild(pktLayer);
    Object.entries(L.nodes).forEach(([id, [x, y]]) => {
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'vd-node');
      g.innerHTML = `<rect x="${x - L.w / 2}" y="${y - L.h / 2}" width="${L.w}" height="${L.h}" rx="14"/>
        <text x="${x}" y="${y - (key === 'h' ? 3 : 2)}">${INFO[id][0]}</text><text class="sub" x="${x}" y="${y + (key === 'h' ? 20 : 15)}">${INFO[id][1]}</text>`;
      svg.appendChild(g); nodeEls[id] = g;
    });
    stage.appendChild(svg);
    lens = paths.map(p => p.getTotalLength());
    packets.forEach(p => { p.el = null; }); packets = [];
  }

  // packets travel along a route of segments
  let packets = [];
  function spawn(route, color, onArrive) {
    const el = document.createElementNS(NS, 'circle'); el.setAttribute('r', 5.5); el.setAttribute('fill', color);
    el.style.filter = `drop-shadow(0 0 4px ${color})`;
    pktLayer.appendChild(el);
    packets.push({ route, i: 0, t: 0, el, color, dead: false, life: 1, onArrive });
  }
  let rafOn = false, lastT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    packets = packets.filter(p => {
      if (p.dead) {
        p.life -= dt * 2.5; p.el.setAttribute('opacity', Math.max(0, p.life)); p.el.setAttribute('fill', css('--red'));
        if (p.life <= 0) { p.el.remove(); return false; }
        return true;
      }
      p.t += dt / 0.5;
      if (p.t >= 1) { p.t = 0; p.i++; if (p.i >= p.route.length) { p.el.remove(); p.onArrive && p.onArrive(); return false; } }
      const s = p.route[p.i], pt = paths[s].getPointAtLength(p.t * lens[s]);
      p.el.setAttribute('cx', pt.x); p.el.setAttribute('cy', pt.y);
      return true;
    });
    if (rafOn) requestAnimationFrame(frame);
  }
  function startRaf() { if (!rafOn) { rafOn = true; lastT = performance.now(); requestAnimationFrame(frame); } }
  function stopRaf() { rafOn = false; }

  function nodeState(id, cls) { const g = nodeEls[id]; if (!g) return; g.classList.remove('active', 'speaking', 'alert'); if (cls) g.classList.add(cls); }
  function clearNodes() { Object.keys(nodeEls).forEach(id => nodeState(id, null)); }

  let t0 = performance.now();
  function log(k, msg, cls = '') {
    const s = ((performance.now() - t0) / 1000).toFixed(1).padStart(5, '0');
    const d = document.createElement('div'); if (cls) d.className = cls;
    d.innerHTML = `<span class="t">${s}s</span>  <span class="k">${k}</span>${msg}`;
    logEl.appendChild(d); while (logEl.children.length > 6) logEl.firstChild.remove();
  }
  function typeWords(el, text, ms, tl) {
    const words = text.split(' '); el.textContent = '';
    words.forEach((w, i) => tl.at((ms / words.length) * i, () => { el.textContent = words.slice(0, i + 1).join(' '); }));
  }

  const tl = Timeline();
  let phase = 'idle', turnIdx = 0, playing = false, spokenWords = 0, botText = '';
  function runTurn(turn) {
    tl.reset(); clearNodes(); phase = 'listen';
    capB.innerHTML = '<span style="color:var(--faint)">…</span>';
    nodeState('caller', 'active'); nodeState('vad', 'active'); nodeState('stt', 'active');
    log('VAD', 'caller started speaking');
    const listenMs = 900 + turn.u.split(' ').length * 140;
    typeWords(capU, turn.u, listenMs, tl);
    for (let t = 0; t < listenMs; t += 120) tl.at(t, () => spawn([0, 1, 2], css('--cyan')));
    tl.at(listenMs + 500, () => {
      phase = 'think'; nodeState('caller', null); nodeState('vad', null); nodeState('stt', null);
      nodeState('turn', 'active'); log('STT', 'final transcript'); log('Turn', 'caller is done → send to the agent');
      spawn([3], css('--pink'), () => { nodeState('turn', null); nodeState('brain', 'active'); log('Brain', 'agent run started'); });
    });
    const speakAt = listenMs + 1700;
    tl.at(speakAt, () => {
      phase = 'speak'; botText = turn.b; spokenWords = 0;
      nodeState('tts', 'speaking'); nodeState('caller', 'speaking');
      log('TTS', 'first audio byte → caller');
      const words = turn.b.split(' '), per = 230;
      words.forEach((w, i) => tl.at(i * per, () => { spokenWords = i + 1; capB.textContent = words.slice(0, i + 1).join(' '); }));
      for (let t = 0; t < words.length * per; t += 120) tl.at(t, () => spawn([4, 5], css('--amber')));
      tl.at(words.length * per + 900, () => {
        phase = 'idle'; clearNodes(); log('Turn', 'agent finished speaking ✓', 'ok');
        tl.at(1600, () => { if (playing) runTurn(TURNS[++turnIdx % TURNS.length]); });
      });
    });
  }

  function interrupt() {
    if (!playing) { setPlaying(true); }
    if (phase !== 'speak' && phase !== 'think') { log('Hint', 'interrupt while the agent is talking'); return; }
    tl.reset(); phase = 'barge';
    log('VAD', 'caller is talking over the agent', 'bad');
    nodeState('caller', 'active');
    capU.textContent = BARGE.u.split(' ').slice(0, 2).join(' ') + '…';
    spawn([0], css('--red'), () => {
      nodeState('vad', 'alert'); log('VAD', 'barge-in confirmed → interrupt', 'bad');
      packets.forEach(p => { if (p.route[0] >= 3) p.dead = true; });
      const spoken = botText.split(' ').slice(0, Math.max(1, spokenWords)).join(' ');
      capB.innerHTML = `<s>${spoken}</s> <span style="color:var(--red)">— cut off</span>`;
      tl.at(250, () => { nodeState('turn', 'alert'); log('Turn', 'retire agent turn · keep caller turn', 'bad'); });
      tl.at(500, () => { nodeState('tts', 'alert'); log('TTS', 'flush queued audio · stop playback', 'bad'); });
      tl.at(750, () => { nodeState('brain', 'alert'); log('Brain', 'cancel run · wait for it to settle', 'bad'); });
      tl.at(1350, () => { clearNodes(); log('Brain', 'settled · nothing left in flight', 'ok'); });
      tl.at(1700, () => runTurn(BARGE));
    });
  }

  function setPlaying(on) {
    playing = on; btnPlay.textContent = on ? 'Pause' : 'Play';
    if (on) { startRaf(); if (phase === 'idle') runTurn(TURNS[turnIdx % TURNS.length]); }
    else { tl.reset(); phase = 'idle'; clearNodes(); packets.forEach(p => p.el.remove()); packets = []; stopRaf(); }
  }
  btnPlay.addEventListener('click', () => setPlaying(!playing));
  btnInt.addEventListener('click', interrupt);
  // used by the robot's "Try it": wait until the agent is talking, then cut in
  window.KR = window.KR || {};
  window.KR.interruptSoon = () => {
    if (!playing) setPlaying(true);
    let tries = 0;
    (function wait() {
      if (phase === 'speak') { setTimeout(interrupt, 700); return; }
      if (++tries < 60) setTimeout(wait, 150);
    })();
  };
  build();
  addEventListener('resize', () => { const was = playing; if (was) setPlaying(false); build(); if (was) setPlaying(true); });
  let userPaused = false;
  btnPlay.addEventListener('click', () => { userPaused = !playing; });
  onVisible(root, v => { if (v && !playing && !userPaused) { t0 = performance.now(); setPlaying(true); } else if (!v && playing) setPlaying(false); });
})();

// ───────── 5. skills: inline vs pipeline vs planned ─────────
(function SkillsDemo() {
  const root = $('#skillsDemo'); if (!root) return;
  const flow = $('[data-flow]', root), llmEl = $('[data-llm]', root), engEl = $('[data-eng]', root), explain = $('[data-explain]', root);
  const STEPS = [
    { k: 'tool', t: 'get_employee' },
    { k: 'ask', t: "collect Sofia's details", pause: true },
    { k: 'tool', t: 'check_eligibility' },
    { k: 'ask', t: 'confirm the summary', pause: true },
    { k: 'tool', t: 'add_dependent' },
  ];
  const MODES = {
    inline: {
      text: '<b>Inline:</b> the model decides every step. Each round-trip re-sends the skill, the tool schemas and the whole history.',
      rows: [...STEPS.map(s => ({ ...s, llm: true, k: 'LLM → ' + s.k })), { k: 'LLM', t: 'write the final reply', llm: true }],
    },
    pipeline: {
      text: '<b>Pipeline:</b> the skill author wrote the steps. The model only picks the skill, and a deterministic engine runs the rest.',
      rows: [{ k: 'LLM', t: 'load_skill → pick this skill', llm: true }, ...STEPS.map(s => ({ ...s, eng: true })), { k: 'display', t: 'reply from the step itself', eng: true }],
    },
    planned: {
      text: '<b>Planned:</b> the model writes the whole plan once, code checks it, and the engine runs it. Next time the plan comes from cache: zero planning calls.',
      rows: [{ k: 'LLM', t: 'load_skill → pick this skill', llm: true }, { k: 'LLM', t: 'write the plan (once, then cached)', llm: true },
        { k: 'code', t: 'validate: 16 checks + repair', eng: true }, ...STEPS.map(s => ({ ...s, eng: true, indent: true }))],
    },
  };
  const tl = Timeline();
  let mode = 'inline';
  function run() {
    tl.reset(); const M = MODES[mode];
    flow.innerHTML = ''; explain.innerHTML = M.text;
    let llm = 0, eng = 0; llmEl.textContent = '0'; engEl.textContent = '0';
    const els = M.rows.map(r => {
      const d = document.createElement('div'); d.className = 'sk-step' + (r.llm ? ' llm' : '') + (r.indent ? ' indent' : '');
      d.innerHTML = `<span class="k">${r.k}</span><span>${r.t}</span>`; flow.appendChild(d); return d;
    });
    let t = 300;
    M.rows.forEach((r, i) => {
      const dur = r.llm ? 900 : r.pause ? 1000 : 450;
      tl.at(t, () => { els[i].classList.add('run'); });
      tl.at(t + dur * 0.6, () => {
        if (r.llm) llmEl.textContent = ++llm; if (r.eng) engEl.textContent = ++eng;
        if (r.pause) els[i].classList.add('pause');
      });
      tl.at(t + dur, () => { els[i].classList.remove('run', 'pause'); els[i].classList.add('done'); });
      t += dur + 120;
    });
    tl.at(t + 2600, () => { const order = ['inline', 'pipeline', 'planned']; if (auto) setMode(order[(order.indexOf(mode) + 1) % 3]); });
  }
  let auto = true;
  function setMode(m) { mode = m; $$('[data-mode]', root).forEach(b => b.classList.toggle('on', b.dataset.mode === m)); run(); }
  $$('[data-mode]', root).forEach(b => b.addEventListener('click', () => { auto = false; setMode(b.dataset.mode); }));
  $('[data-sk=replay]', root).addEventListener('click', () => { auto = false; run(); });
  let started = false;
  onVisible(root, v => { if (v && !started) { started = true; run(); } else if (!v) { tl.reset(); started = false; } });
})();

// ───────── 6. classifier: teacher vs student ─────────
(function ClassifierDemo() {
  const root = $('#clsDemo'); if (!root) return;
  const msgEl = $('[data-msg]', root), tv = $('[data-tv]', root), tfBox = $('[data-tf]', root);
  const arcs = $('[data-arcs]', root), toksEl = $('[data-toks]', root), layers = $$('[data-layers] i', root), cap = $('[data-cap]', root);
  const vecs = $('[data-vecs]', root), mlp = $('[data-mlp]', root), sv = $('[data-sv]', root);
  const NS = 'http://www.w3.org/2000/svg';
  // toks: what the model reads; keys: the words that decide the answer
  const EX = [
    { lang: 'English', text: 'Confirm the details below so I can submit your claim.', ir: true,
      toks: ['Confirm', 'the', 'details', 'so', 'I', 'can', 'submit'], keys: [0] },
    { lang: 'English', text: 'Done, your laptop request is approved. Want me to also email you the receipt?', ir: false,
      toks: ['Done,', 'approved.', 'Want', 'me', 'to', 'also', 'email?'], keys: [0, 5] },
    { lang: 'Portuguese', text: 'Qual conta você quer usar para o pagamento?', ir: true,
      toks: ['Qual', 'conta', 'você', 'quer', 'usar', 'pagamento?'], keys: [0, 5] },
    { lang: 'Japanese', text: '申請を送信しました。承認されると通知が届きます。', ir: false,
      toks: ['申請を', '送信', 'しました。', '承認', 'されると', '通知'], keys: [2, 5] },
    { lang: 'English', text: 'Please upload the signed form to continue.', ir: true,
      toks: ['Please', 'upload', 'the', 'signed', 'form', 'to continue.'], keys: [1, 5] },
  ];
  const CAPS = [
    'Layer 1 · each word looks at its neighbours',
    'Layer 2 · context spreads across the whole reply',
    'Layer 3 · attention lands on the words that decide it',
  ];
  const tl = Timeline(); let idx = 0;
  function verdict(el, ir) { el.className = 'verdict ' + (ir ? 'ir' : 'nir'); el.textContent = ir ? 'input required' : 'no input needed'; }

  // one attention arc from token a to token b, drawn as a curve above the tokens
  function arc(pos, a, b, strength) {
    const x1 = pos[a].x, x2 = pos[b].x, y = pos[a].y, lift = Math.min(58, 14 + Math.abs(x2 - x1) * 0.32);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${x1} ${y} Q${(x1 + x2) / 2} ${y - lift} ${x2} ${y}`);
    p.style.strokeWidth = (0.8 + strength * 1.8).toFixed(2);
    p.style.opacity = (0.15 + strength * 0.75).toFixed(2);
    arcs.appendChild(p);
    const len = p.getTotalLength(); p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
    requestAnimationFrame(() => requestAnimationFrame(() => { p.style.strokeDashoffset = 0; }));
    return p;
  }
  function drawLayer(ex, pos, layer) {
    arcs.querySelectorAll('path').forEach(p => { p.style.opacity = 0; setTimeout(() => p.remove(), 400); });
    const n = pos.length, keys = ex.keys.filter(k => k < n);
    for (let i = 0; i < n; i++) {
      if (layer === 0) { if (i + 1 < n) arc(pos, i, i + 1, 0.35); }
      else if (layer === 1) { const j = (i + 2) % n; arc(pos, i, j, 0.3); keys.forEach(k => { if (k !== i) arc(pos, i, k, 0.35); }); }
      else keys.forEach(k => { if (k !== i) arc(pos, i, k, 0.95); });
    }
    if (layer === 2) $$('span', toksEl).forEach((t, k) => t.classList.toggle('key', keys.includes(k)));
  }

  function show() {
    tl.reset(); const ex = EX[idx % EX.length];
    msgEl.innerHTML = `<span class="lang">agent reply · ${ex.lang}</span>${ex.text}`;
    // teacher: tokens, then three attention layers that narrow onto the deciding words
    arcs.innerHTML = ''; layers.forEach(l => l.classList.remove('on')); cap.innerHTML = '&nbsp;';
    toksEl.innerHTML = ex.toks.map(t => `<span>${t}</span>`).join('');
    const chips = $$('span', toksEl);
    chips.forEach((c, k) => tl.at(60 + k * 50, () => c.classList.add('on')));
    tv.className = 'verdict'; tv.textContent = 'reading…';
    tl.at(450, () => {
      const box = tfBox.getBoundingClientRect();
      arcs.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      const pos = chips.map(c => { const r = c.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top - 2, vis: r.right <= box.right + 1 }; })
        .filter(p => p.vis);
      [0, 1, 2].forEach(L => tl.at(L * 750, () => {
        layers.forEach((l, k) => l.classList.toggle('on', k <= L));
        cap.textContent = CAPS[L];
        drawLayer(ex, pos, L);
      }));
      tl.at(3 * 750 + 100, () => verdict(tv, ex.ir));
    });
    // student: token vectors → average → small network, fast
    vecs.innerHTML = ''; mlp.classList.remove('on'); sv.className = 'verdict'; sv.textContent = '…';
    const vecEls = ex.toks.slice(0, 4).map(tok => {
      const v = document.createElement('div'); v.className = 'vec'; const r2 = rng(hash(tok));
      v.innerHTML = `<div class="bars">${Array.from({ length: 6 }, () => `<i style="height:${6 + Math.round(r2() * 30)}px"></i>`).join('')}</div><small>${tok}</small>`;
      vecs.appendChild(v); return v;
    });
    const avg = document.createElement('div'); avg.className = 'vec avg'; const r3 = rng(hash(ex.text) + 3);
    avg.innerHTML = `<div class="bars">${Array.from({ length: 6 }, () => `<i style="height:${8 + Math.round(r3() * 26)}px"></i>`).join('')}</div><small>average</small>`;
    vecs.appendChild(avg);
    vecEls.forEach((v, i) => tl.at(120 + i * 70, () => v.classList.add('on')));
    tl.at(120 + vecEls.length * 70 + 60, () => avg.classList.add('on'));
    tl.at(120 + vecEls.length * 70 + 200, () => mlp.classList.add('on'));
    tl.at(120 + vecEls.length * 70 + 340, () => verdict(sv, ex.ir));
    tl.at(7000, () => { idx++; show(); });
  }
  $('[data-cl=next]', root).addEventListener('click', () => { idx++; show(); });
  onVisible(root, v => { if (v) show(); else tl.reset(); });
})();

// ───────── 6a. tool runtime: first call vs next call ─────────
(function ToolRuntimeDemo() {
  const root = $('#trDemo'); if (!root) return;
  const flow = $('[data-tr-flow]', root), explain = $('[data-tr-explain]', root);
  const MODES = {
    first: {
      text: '<b>First call:</b> the tool\'s dependencies are built once into the shared cache. The build is atomic, so a parallel call waits for it instead of seeing half an environment.',
      rows: [
        { k: 'agent', t: 'calls get_weather(city)' }, { k: 'scheduler', t: 'picks a runtime pod from the pool' },
        { k: 'cache', t: 'no venv for this requirements hash', miss: true }, { k: 'build', t: 'install into temp dir → rename → mark complete', slow: true },
        { k: 'sandbox', t: 'run in an isolated subprocess, with a timeout' }, { k: 'result', t: 'returned to the agent' },
      ],
    },
    next: {
      text: '<b>Next call:</b> same requirements hash, so the cached venv is reused. No install. The call goes straight to the sandbox.',
      rows: [
        { k: 'agent', t: 'calls get_weather(city)' }, { k: 'scheduler', t: 'picks a runtime pod from the pool' },
        { k: 'cache', t: 'venv found for this hash · reuse', hit: true },
        { k: 'sandbox', t: 'run in an isolated subprocess, with a timeout' }, { k: 'result', t: 'returned to the agent' },
      ],
    },
  };
  const tl = Timeline(); let mode = 'first', auto = true;
  function run() {
    tl.reset(); const M = MODES[mode]; flow.innerHTML = ''; explain.innerHTML = M.text;
    const els = M.rows.map(r => {
      const d = document.createElement('div'); d.className = 'sk-step' + (r.miss || r.slow ? ' llm' : '');
      d.innerHTML = `<span class="k">${r.k}</span><span>${r.t}</span>`; flow.appendChild(d); return d;
    });
    let t = 250;
    M.rows.forEach((r, i) => {
      const dur = r.slow ? 1500 : 450;
      tl.at(t, () => els[i].classList.add('run'));
      tl.at(t + dur, () => { els[i].classList.remove('run'); els[i].classList.add('done'); });
      t += dur + 120;
    });
    tl.at(t + 2400, () => { if (auto) setMode(mode === 'first' ? 'next' : 'first'); });
  }
  function setMode(m) { mode = m; $$('[data-tr]', root).forEach(b => b.classList.toggle('on', b.dataset.tr === m)); run(); }
  $$('[data-tr]', root).forEach(b => b.addEventListener('click', () => { auto = false; setMode(b.dataset.tr); }));
  let started = false;
  onVisible(root, v => { if (v && !started) { started = true; run(); } else if (!v) { tl.reset(); started = false; } });
})();

// ───────── 6b. trace analyzer: symptom → rules → root cause → fix ─────────
(function TraceDemo() {
  const root = $('#taDemo'); if (!root) return;
  const tabs = $('.ta-symptoms', root), steps = $('[data-ta-steps]', root);
  const CASES = [
    {
      s: 'It keeps asking me again',
      user: '“I already gave my date of birth. Why does it keep asking?”',
      code: '<span class="rule">J1</span>no value was dropped · <span class="rule">G</span>no repair loop<br>No root cause from code → run the semantic pass.',
      llm: '<span class="rule">J2</span>Date of birth was requested in turns 3 and 5. The user gave it in turn 2.',
      owner: 'instructions',
      fix: 'The instructions say "collect all fields" but never say to check what the user already gave.',
      diff: '+ Before asking for a field, check the conversation.\n+ Ask only for values the user has not given.',
    },
    {
      s: 'The tool keeps failing',
      user: '“The booking tool errors and the agent just keeps trying.”',
      code: '<span class="rule">M</span>tool returned 422 · <span class="rule">G</span>same call retried 4× unchanged<br>Deterministic root cause found → skip the semantic pass.',
      llm: 'The tool rejects <code>start_date</code> as "12 March". The schema says only <i>string</i>, so the model has no format to follow.',
      owner: 'tool registration',
      fix: 'This is a tool contract problem, not a prompt problem.',
      diff: '+ "start_date": { "type": "string", "format": "date",\n+   "description": "YYYY-MM-DD, e.g. 2026-03-12" }',
    },
    {
      s: 'It never calls the tool',
      user: '“It says it created the ticket, but nothing shows up.”',
      code: '<span class="rule">P</span>tools bound, none called · <span class="rule">I</span><code>create_ticket</code> is never mentioned in the instructions',
      llm: 'The model answered from its own text. Nothing in the instructions links "raise an issue" to <code>create_ticket</code>.',
      owner: 'instructions',
      fix: 'Add a trigger, and forbid claiming success without a tool result.',
      diff: '+ When the user reports a problem, call create_ticket.\n+ Never say a ticket exists unless the tool returned its id.',
    },
    {
      s: "It's slow",
      user: '“Simple requests take forever.”',
      code: '<span class="rule">Q</span>9 loop iterations for 3 tool calls · <span class="rule">O</span>most of the time in repeated LLM calls · <span class="rule">L</span>tokens grow every turn',
      llm: 'Each step re-sends the whole history. The steps are always the same: look up, check, update.',
      owner: 'skill design',
      fix: 'A fixed sequence doesn\'t need the model at every step. Move it into a pipeline skill.',
      diff: '+ mode: pipeline\n+ steps: [lookup, check, update]   # LLM picks the skill once',
    },
  ];
  const tl = Timeline(); let cur = 0;
  tabs.innerHTML = CASES.map((c, i) => `<button data-i="${i}">${c.s}</button>`).join('');
  function show(i) {
    cur = i; tl.reset();
    $$('button', tabs).forEach(b => b.classList.toggle('on', +b.dataset.i === i));
    const c = CASES[i];
    steps.innerHTML = `
      <div class="ta-step user"><div class="lbl"><span>Builder</span></div><div class="body">${c.user}</div></div>
      <div class="ta-step code"><div class="lbl"><span>Code · digest + rules</span><span>exact counts</span></div><div class="body">${c.code}</div></div>
      <div class="ta-step llm"><div class="lbl"><span>Analyzer · root cause</span></div><div class="body">${c.llm}</div></div>
      <div class="ta-step fix"><div class="lbl"><span>Fix</span><span>owner: ${c.owner}</span></div><div class="body">${c.fix}</div><div class="diff">${c.diff}</div></div>`;
    $$('.ta-step', steps).forEach((el, k) => tl.at(150 + k * 650, () => el.classList.add('on')));
    tl.at(7500, () => { if (auto) show((cur + 1) % CASES.length); });
  }
  let auto = true;
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { auto = false; show(+b.dataset.i); } });
  onVisible(root, v => { if (v) show(cur); else tl.reset(); });
})();

// ───────── 6c. skills globe (3D, drag to spin) ─────────
(function SkillGlobe() {
  const root = $('#globe'); if (!root) return;
  const stage = $('.globe-stage', root), panel = $('[data-panel]', root);
  const GROUPS = {
    voice: { name: 'Voice', c: 'var(--cyan)' }, agents: { name: 'Agents', c: 'var(--amber)' }, ml: { name: 'ML', c: 'var(--pink)' },
    infra: { name: 'Infra', c: 'var(--blue)' }, lang: { name: 'Languages', c: 'var(--lang)' },
  };
  const W = {
    voice: ['Go voice-agent framework', '#voice'], skills: ['Agent skills: pipeline & planned', '#skills'], cls: ['Teacher-student classifier', '#classifier'],
    ta: ['Trace analyzer', '#devstudio'], rt: ['Agent runtime library', '#runtime'], a2a: ['A2A 1.0', '#a2a'], av: ['Video avatar', '#avatar'],
    tr: ['Tool runtime', '#toolrt'], exp: ['Earlier at IBM', '#experience'], side: ['Side projects', '#projects'], decide: ['How I decide', '#decide'],
  };
  const SK = [
    ['Barge-in & cancellation', 'voice', ['voice', 'rt']], ['VAD', 'voice', ['voice']], ['Speech-to-text', 'voice', ['voice']],
    ['Text-to-speech', 'voice', ['voice', 'decide']], ['Turn-taking', 'voice', ['voice']], ['WebSockets', 'voice', ['voice', 'side']],
    ['Pipecat', 'voice', ['voice']], ['Video avatar', 'voice', ['av']], ['Load testing (k6, JMeter)', 'voice', ['voice', 'decide']],
    ['Agent skills', 'agents', ['skills', 'ta']], ['Pipeline mode', 'agents', ['skills']], ['Planned mode', 'agents', ['skills']],
    ['A2A protocol', 'agents', ['a2a', 'exp', 'side']], ['MCP', 'agents', ['side']], ['LangGraph', 'agents', ['exp', 'side']],
    ['Tool calling', 'agents', ['skills', 'ta', 'tr']], ['Human-in-the-loop', 'agents', ['skills', 'a2a']], ['Multi-agent', 'agents', ['exp', 'side']],
    ['Trace analysis', 'agents', ['ta']], ['Agent runtime', 'agents', ['rt', 'voice']], ['Context engineering', 'agents', ['skills']],
    ['Transformers', 'ml', ['cls']], ['Distillation', 'ml', ['cls']], ['ONNX int8', 'ml', ['cls']], ['Embeddings', 'ml', ['cls']],
    ['PyTorch', 'ml', ['cls']], ['Eval design', 'ml', ['cls', 'decide']], ['LLM providers', 'ml', ['exp']],
    ['PostgreSQL', 'infra', ['exp', 'decide']], ['Redis', 'infra', ['skills', 'a2a', 'decide']], ['Kafka', 'infra', ['exp']],
    ['Docker', 'infra', ['exp', 'tr']], ['Kubernetes', 'infra', ['voice', 'tr']], ['Sandboxed execution', 'infra', ['tr']], ['Venv caching', 'infra', ['tr']], ['MongoDB', 'infra', ['exp']], ['nginx', 'infra', ['exp']],
    ['AI Gateway', 'infra', ['exp', 'a2a']], ['Prometheus', 'infra', ['voice', 'decide']], ['OpenTelemetry', 'infra', ['voice', 'rt']],
    ['Go', 'lang', ['voice', 'rt', 'a2a', 'cls']], ['Python', 'lang', ['skills', 'cls', 'tr', 'exp', 'side']], ['TypeScript', 'lang', ['ta']],
    ['JavaScript', 'lang', ['side']], ['SQL', 'lang', ['exp']], ['Java', 'lang', []], ['C++', 'lang', []],
  ];
  const n = SK.length;
  const tags = SK.map(([label, g, used], i) => {
    const phi = Math.acos(1 - 2 * (i + 0.5) / n), th = Math.PI * (1 + Math.sqrt(5)) * i;
    const el = document.createElement('button');
    el.className = 'gtag'; el.textContent = label; el.style.setProperty('--c', GROUPS[g].c);
    el.addEventListener('click', e => { if (moved) { e.preventDefault(); return; } select(i); });
    stage.appendChild(el);
    return { el, g, used, label, x: Math.sin(phi) * Math.cos(th), y: Math.cos(phi), z: Math.sin(phi) * Math.sin(th) };
  });

  let rx = -0.25, ry = 0, vy = 0.25, vx = 0, filter = 'all', sel = -1, dragging = false, moved = false, visible = false;
  function defaultPanel() {
    panel.style.setProperty('--c', 'var(--amber)');
    panel.innerHTML = `<p class="card-title">${n} skills</p><h3>Click a skill on the globe</h3>
      <p class="hint">You'll see where I used it, with links to the work. Colours match the groups above.</p>`;
  }
  function select(i) {
    sel = i; const t = tags[i], G = GROUPS[t.g];
    tags.forEach((o, k) => o.el.classList.toggle('sel', k === i));
    panel.style.setProperty('--c', G.c);
    const links = t.used.map(k => `<a href="${W[k][1]}">${W[k][0]}<span>→</span></a>`).join('');
    panel.innerHTML = `<span class="kicker" style="color:${G.c}">${G.name}</span><h3>${t.label}</h3>
      <p class="card-title" style="margin-top:12px">Where I used it</p>
      <div class="used">${links || '<p class="hint">Earlier projects and coursework.</p>'}</div>`;
    // turn the globe so the picked skill faces the viewer
    targetRy = -Math.atan2(t.x, t.z); targetRx = Math.atan2(t.y, Math.hypot(t.x, t.z)); vy = 0;
    const pr = panel.getBoundingClientRect();
    if (pr.bottom > innerHeight || pr.top < 60) panel.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  let targetRy = null, targetRx = null;
  $$('.globe-filters [data-g]', root).forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.g; $$('.globe-filters [data-g]', root).forEach(x => x.classList.toggle('on', x === b));
  }));

  // drag to spin (horizontal drags spin; vertical scroll still works on touch)
  let px = 0, py = 0, lastMove = 0;
  stage.addEventListener('pointerdown', e => { dragging = true; moved = false; px = e.clientX; py = e.clientY; stage.classList.add('dragging'); targetRy = targetRx = null; });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    ry += dx * 0.008; rx = clamp(rx - dy * 0.006, -1.5, 1.5); vy = dx * 0.5; vx = 0; lastMove = performance.now();
  }, { passive: true });
  addEventListener('pointerup', () => { if (!dragging) return; dragging = false; stage.classList.remove('dragging'); if (performance.now() - lastMove > 80) vy = 0.25; setTimeout(() => { moved = false; }, 0); });

  let last = performance.now();
  function frame(now) {
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) {
      if (targetRy !== null) {
        let d = targetRy - ry; d = Math.atan2(Math.sin(d), Math.cos(d));
        ry += d * Math.min(1, dt * 4); rx += (targetRx - rx) * Math.min(1, dt * 4);
        if (Math.abs(d) < 0.002 && Math.abs(targetRx - rx) < 0.002) { targetRy = targetRx = null; vy = 0.08; }
      } else {
        ry += vy * dt; vy += (0.25 * Math.sign(vy || 1) - vy) * Math.min(1, dt * 0.8);
      }
    }
    const narrow = stage.clientWidth < 420;
    const R = stage.clientWidth * (narrow ? 0.42 : 0.4), cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    tags.forEach((t, i) => {
      const x1 = t.x * cy + t.z * sy, z1 = -t.x * sy + t.z * cy;
      const y2 = t.y * cx - z1 * sx, z2 = t.y * sx + z1 * cx;
      const depth = (z2 + 1) / 2, scale = narrow ? 0.5 + depth * 0.5 : 0.6 + depth * 0.55;
      const off = filter !== 'all' && t.g !== filter;
      t.el.style.transform = `translate(-50%, -50%) translate3d(${(x1 * R).toFixed(1)}px, ${(-y2 * R).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      t.el.style.opacity = ((off ? 0.12 : 0.25 + depth * 0.75) * (i === sel ? 1 : 1)).toFixed(3);
      t.el.style.zIndex = String(Math.round(depth * 100) + (i === sel ? 200 : 0));
      t.el.style.pointerEvents = depth < 0.35 || off ? 'none' : 'auto';
    });
    requestAnimationFrame(frame);
  }
  defaultPanel();
  onVisible(stage, v => { visible = v; if (v) { last = performance.now(); requestAnimationFrame(frame); } }, 0.05);
  window.KR = window.KR || {};
  window.KR.spinGlobe = () => { targetRy = targetRx = null; vy = 6; };
})();

// ───────── 7. robot guide ─────────
const Bot = (() => {
  const bot = $('#bot'), btn = $('#botBtn'), bubble = $('#bubble'), svg = $('#botSvg'), eyes = $('#eyes'), spot = $('#spot'), ping = $('#botPing');
  const click = sel => () => { const b = $(sel); if (b) b.click(); };
  const STOPS = [
    { sel: '#globe', title: 'Skills', text: 'Every skill Keshav works with. Drag the globe, or tap a skill to jump to where he used it.',
      tryLabel: 'Spin it', tryFn: () => window.KR && window.KR.spinGlobe() },
    { sel: '#voiceDemo', title: 'Real-time voice', text: 'This Go voice framework runs 1,000 calls on 8–9 pods, where the Python version needed 80–100. Keshav worked across it; interruption was his standout.',
      tryLabel: '✋ Interrupt the agent for me', tryFn: () => window.KR && window.KR.interruptSoon() },
    { sel: '#skillsDemo', title: 'Agent skills', text: 'Same task, three ways to run it. Watch the LLM-call counter drop from inline to pipeline to planned.',
      tryLabel: 'Show me planned mode', tryFn: click('#skillsDemo [data-mode=planned]') },
    { sel: '#clsDemo', title: 'ML classifier', text: 'A teacher-student model: a transformer for accuracy, a tiny vector model for speed.',
      tryLabel: 'Next example', tryFn: click('[data-cl=next]') },
    { sel: '#taDemo', title: 'Trace analyzer', text: "Pick what a builder saw. The analyzer reads the trace, finds the root cause, and writes the fix.",
      tryLabel: 'Show another symptom', tryFn: () => { const bs = $$('.ta-symptoms button'); const i = bs.findIndex(b => b.classList.contains('on')); if (bs.length) bs[(i + 1) % bs.length].click(); } },
    { sel: '#decide', title: 'How he decides', text: 'Nothing ships on opinion. Every card is a question, a measurement and the decision it led to.' },
    { sel: '#awards', title: 'Awards', text: 'IBM Entrepreneur Award 2025, a hackathon win, and college topper.' },
    { sel: '#contact', title: 'Contact', text: "That's the tour. Thanks for stopping by! Email and LinkedIn are right here." },
  ];
  const JUMPS = [
    ['Skills', 0], ['Real-time voice', 1], ['Agent skills', 2], ['ML classifier', 3], ['Trace analyzer', 4], ['Awards', 6], ['Contact', 7],
  ];
  // single: a one-stop jump from the menu (no Next/Back). paused: the visitor scrolled away mid-stop.
  let pos = { x: 0, y: 0 }, touring = false, step = -1, interacted = false, single = false, paused = false, autoScroll = false;
  const size = () => ({ w: bot.offsetWidth, h: bot.offsetHeight });
  const vw = () => document.documentElement.clientWidth, vh = () => document.documentElement.clientHeight;
  const home = () => { const { w, h } = size(); return { x: vw() - w - (vw() < 640 ? 10 : 22), y: vh() - h - (vw() < 640 ? 10 : 18) }; };

  function moveTo(x, y, instant) {
    const dir = x > pos.x + 4 ? 'right' : x < pos.x - 4 ? 'left' : null;
    const dist = Math.hypot(x - pos.x, y - pos.y);
    pos = { x, y };
    bot.classList.toggle('instant', !!instant || reduceMotion);
    bot.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (!instant && dist > 30 && !reduceMotion) {
      bot.classList.add('flying'); bot.classList.toggle('right', dir === 'right');
      clearTimeout(moveTo.t); moveTo.t = setTimeout(() => bot.classList.remove('flying', 'right'), 1100);
    }
  }
  function setSide(side) { bot.classList.remove('side-left', 'side-right'); if (side) bot.classList.add('side-' + side); }
  function say(html) { bubble.innerHTML = html; bubble.classList.add('show'); }
  function hush() { bubble.classList.remove('show'); }
  function wave() { svg.classList.remove('wave'); void svg.offsetWidth; svg.classList.add('wave'); setTimeout(() => svg.classList.remove('wave'), 2100); }
  function point(on) { svg.classList.toggle('point', on); }

  // idle life: blink, eyes follow cursor
  (function blink() { setTimeout(() => { svg.classList.add('blink'); setTimeout(() => svg.classList.remove('blink'), 140); blink(); }, 2400 + Math.random() * 3200); })();
  addEventListener('pointermove', e => {
    const cx = pos.x + 42, cy = pos.y + 40;
    const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy) || 1;
    eyes.style.transform = `translate(${(dx / d * 3.2).toFixed(2)}px, ${(dy / d * 2.4).toFixed(2)}px)`;
  }, { passive: true });

  function menu() {
    interacted = true; ping.style.display = 'none'; store.set('kr-bot-seen', '1');
    setSide(null);
    say(`<button class="x" data-b="close" aria-label="Close">×</button>
      <div class="hi">Hi, I'm Keshav's guide bot 👋</div>
      I can't answer questions, but I can take you to the good parts.
      <div class="menu">
        <button class="main" data-b="tour">Take the full tour <span>~60 s</span></button>
        ${JUMPS.map(([l, i]) => `<button data-jump="${i}">${l} <span>→</span></button>`).join('')}
      </div>`);
  }

  async function scrollToEl(el) {
    const top = el.getBoundingClientRect().top + scrollY - (innerWidth < 860 ? 76 : 92);
    autoScroll = true;
    scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    let lastY = -1, still = 0;
    for (let i = 0; i < 30; i++) { await sleep(70); if (Math.abs(scrollY - lastY) < 1) { if (++still > 2) break; } else still = 0; lastY = scrollY; }
    autoScroll = false;
  }
  function placeSpot(el) {
    const r = el.getBoundingClientRect(), pad = 10;
    const top = Math.max(r.top - pad, 64), bottom = Math.min(r.bottom + pad, innerHeight - 8);
    Object.assign(spot.style, { left: r.left - pad + 'px', top: top + 'px', width: r.width + pad * 2 + 'px', height: Math.max(40, bottom - top) + 'px' });
    spot.classList.add('on');
  }
  // The robot stays docked bottom-right with its bubble above it, so it never
  // sits on a demo's controls. It hops when the page moves to the next stop.
  function hop() {
    if (reduceMotion) return;
    const hm = home(); moveTo(hm.x, hm.y - 46);
    setTimeout(() => moveTo(hm.x, hm.y), 520);
  }
  function stopBubble(i) {
    const s = STOPS[i];
    const nav = single
      ? `<div class="nav-row"><button class="ghost" data-b="menu">Menu</button><button class="go" data-b="end">Got it</button></div>`
      : `<div class="nav-row"><button class="ghost" data-b="end">End tour</button>${i > 0 ? '<button data-b="prev">Back</button>' : ''}<button class="go" data-b="next">${i === STOPS.length - 1 ? 'Finish' : 'Next →'}</button></div>`;
    const tryBtn = s.tryLabel ? `<button class="try" data-b="try">${s.tryLabel}</button>` : '';
    say(`${single ? '' : `<div class="step">${i + 1} / ${STOPS.length} · ${s.title}</div>`}<div>${s.text}</div>${tryBtn}${nav}`);
  }
  // keep the spotlight on its section if the section changes size (a "+" opened, phone rotated)
  const sizeWatch = window.ResizeObserver ? new ResizeObserver(() => { if (touring && !paused && spot.classList.contains('on')) placeSpot($(STOPS[step].sel)); }) : null;
  let goId = 0;
  async function go(i, isSingle) {
    const id = ++goId;
    step = i; single = !!isSingle; touring = true; paused = false; hush(); spot.classList.remove('on');
    const el = $(STOPS[i].sel); if (!el) return;
    if (sizeWatch) { sizeWatch.disconnect(); sizeWatch.observe(el); }
    await scrollToEl(el);
    if (id !== goId || !touring) return;
    placeSpot(el); setSide(null); hop();
    await sleep(reduceMotion ? 0 : 600);
    if (id !== goId || !touring) return;
    stopBubble(i);
  }
  function end(quiet) {
    goId++; touring = false; paused = false; step = -1; hush(); spot.classList.remove('on'); point(false);
    if (sizeWatch) sizeWatch.disconnect();
    const hm = home(); setSide(null); moveTo(hm.x, hm.y); if (!quiet) setTimeout(wave, 1100);
  }
  // The visitor scrolled or tapped a link away from the stop: lift the dimming and
  // offer to pick the tour back up. A one-stop jump just closes quietly.
  function pause() {
    if (single) { end(true); return; }
    paused = true; spot.classList.remove('on');
    say(`<div class="step">Tour paused · ${STOPS[step].title}</div><div>You scrolled away. Pick up where you left off?</div>
      <div class="nav-row"><button class="ghost" data-b="end">End tour</button><button class="go" data-b="resume">Resume</button></div>`);
  }
  function startTour() { interacted = true; ping.style.display = 'none'; store.set('kr-bot-seen', '1'); go(0, false); }

  btn.addEventListener('click', () => {
    if (touring && step >= 0) { paused ? pause() : stopBubble(step); return; }
    bubble.classList.contains('show') ? hush() : menu();
  });
  bubble.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.b;
    if (a === 'close') hush();
    else if (a === 'try') { const st = STOPS[step]; if (st && st.tryFn) st.tryFn(); }
    else if (a === 'tour') startTour();
    else if (a === 'menu') { end(true); menu(); }
    else if (a === 'resume') go(step, false);
    else if (a === 'next') step < STOPS.length - 1 ? go(step + 1, false) : end();
    else if (a === 'prev') go(Math.max(0, step - 1), false);
    else if (a === 'end') end();
    else if (b.dataset.jump) go(+b.dataset.jump, true);
  });
  $$('[data-tour-start]').forEach(b => b.addEventListener('click', startTour));
  addEventListener('keydown', e => {
    if (!touring) return;
    if (e.key === 'Escape') end();
    if (e.key === 'ArrowRight' && !single && !paused && bubble.classList.contains('show')) step < STOPS.length - 1 ? go(step + 1, false) : end();
  });
  addEventListener('scroll', () => {
    if (!touring || step < 0 || paused || autoScroll || !spot.classList.contains('on')) return;
    const el = $(STOPS[step].sel), r = el.getBoundingClientRect();
    if (r.bottom < 90 || r.top > innerHeight - 90) pause(); else placeSpot(el);
  }, { passive: true });
  addEventListener('resize', () => {
    if (touring && !paused && spot.classList.contains('on')) placeSpot($(STOPS[step].sel));
    const hm = home(); moveTo(hm.x, hm.y, true);
  });
  let tuckT;
  addEventListener('scroll', () => {
    if (vw() >= 760 || touring || bubble.classList.contains('show')) return;
    bot.classList.add('tuck'); clearTimeout(tuckT); tuckT = setTimeout(() => bot.classList.remove('tuck'), 900);
  }, { passive: true });

  // entrance: fly up from below, wave, then offer a tour once
  moveTo(home().x, innerHeight + 30, true);
  setTimeout(() => { const h0 = home(); moveTo(h0.x, h0.y); setTimeout(wave, 1000); }, 900);
  if (store.get('kr-bot-seen')) ping.style.display = 'none';
  setTimeout(() => {
    if (interacted || touring || store.get('kr-bot-seen') || scrollY > innerHeight * 1.5) return;
    say(`<button class="x" data-b="close" aria-label="Close">×</button><div class="hi">Hey there 👋</div>New here? I can walk you through the highlights in about a minute.
      <div class="menu"><button class="main" data-b="tour">Show me around <span>~60 s</span></button></div>`);
    wave();
  }, 6500);

  return { startTour };
})();

})();
