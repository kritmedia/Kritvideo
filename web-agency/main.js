import * as THREE from './vendor/three.module.min.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;

const mouse = { x: 0, y: 0, nx: 0, ny: 0, inside: false };
addEventListener('pointermove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  mouse.nx = (e.clientX / innerWidth) * 2 - 1;
  mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
  mouse.inside = true;
}, { passive: true });

document.getElementById('year').textContent = new Date().getFullYear();

/* ------------------------------------------------------------------ */
/* Text splitting + reveal on scroll                                   */
/* ------------------------------------------------------------------ */
document.querySelectorAll('[data-split]').forEach((el) => {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');
});
document.querySelectorAll('.bento .svc').forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 110}ms`));
document.querySelectorAll('.quote').forEach((el, i) => { el.setAttribute('data-reveal', ''); el.style.setProperty('--d', `${i * 90}ms`); });

const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-reveal], [data-split]').forEach((el) => revealIO.observe(el));

/* ------------------------------------------------------------------ */
/* Procedural "website screen" textures for the tunnel walls           */
/* ------------------------------------------------------------------ */
const PALETTES = [
  ['#f4efe6', '#1b1b1b', '#d6402b'], ['#111216', '#f3f3f3', '#f5c242'], ['#e9ecf5', '#13204a', '#3b5bfd'],
  ['#f7e3e8', '#7a0f2e', '#e0336a'], ['#1d2a22', '#e9efe6', '#9fd18b'], ['#fbf6ee', '#3a2a1c', '#c08a4a'],
  ['#0d1b3d', '#ffffff', '#62a8ff'], ['#f2d64b', '#1a1a1a', '#e2452b'], ['#ece9e4', '#222', '#777'],
  ['#2a0f14', '#ffd7c2', '#ff6b3d'], ['#dfeef0', '#12343b', '#1f9bab'], ['#fff', '#111', '#ff3d7f'],
];
const WORDS = [
  ['Slow coffee.', 'Roasted on Sundays'], ['MAKE WAVES', 'Surf school & café'], ['Field Notes', 'A journal for walkers'],
  ['BRUT', 'Concrete homes'], ['Atelier Nº4', 'Tailoring since 1962'], ['Ride far.', 'Gravel bikes'],
  ['NIGHT MARKET', 'Street food, Fridays'], ['Bloom & Co', 'Flowers by the hour'], ['Studio Nine', 'Architecture'],
  ['Open Water', 'Sailing holidays'], ['HOT & READY', 'Pizza, 2am'], ['Quiet Hours', 'A boutique hotel'],
  ['Saffron', 'Modern Indian kitchen'], ['ORBIT', 'Project software'], ['Kiln', 'Handmade ceramics'],
  ['WILD GAME', 'Safari lodges'], ['Paper Moon', 'Bookshop & bar'], ['VOLT', 'Electric scooters'],
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function imageBlock(ctx, x, y, w, h, pal, seed) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  const hues = [[pal[2], pal[1]], ['#f3b17a', '#6b3b5a'], ['#7ec8d6', '#1e4b6e'], ['#b9d98a', '#2f5d3a']][seed % 4];
  g.addColorStop(0, hues[0]); g.addColorStop(1, hues[1]);
  ctx.save(); roundRect(ctx, x, y, w, h, 10); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + w * 0.68, y + h * 0.38, Math.min(w, h) * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w * 0.35, y + h * 0.55); ctx.lineTo(x + w * 0.6, y + h * 0.8);
  ctx.lineTo(x + w * 0.8, y + h * 0.62); ctx.lineTo(x + w, y + h); ctx.fill();
  ctx.restore();
}
function lines(ctx, x, y, w, n, color) {
  ctx.fillStyle = color; ctx.globalAlpha = 0.35;
  for (let i = 0; i < n; i++) ctx.fillRect(x, y + i * 12, w * (i === n - 1 ? 0.6 : 1), 5);
  ctx.globalAlpha = 1;
}
function makeSiteTexture(i) {
  const W = 512, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const pal = PALETTES[i % PALETTES.length];
  const [title, sub] = WORDS[i % WORDS.length];
  roundRect(ctx, 0, 0, W, H, 22); ctx.clip();
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  // nav
  ctx.fillStyle = pal[1]; ctx.font = '600 13px Arial'; ctx.textBaseline = 'middle';
  ctx.fillText(title.split(' ')[0].toUpperCase(), 22, 24);
  ctx.globalAlpha = 0.45; for (let k = 0; k < 3; k++) ctx.fillRect(W - 210 + k * 44, 22, 30, 4); ctx.globalAlpha = 1;
  ctx.fillStyle = pal[2]; roundRect(ctx, W - 74, 13, 54, 22, 11); ctx.fill();

  const serif = i % 3 === 0;
  const display = serif ? 'Georgia, serif' : (i % 3 === 1 ? 'Impact, "Arial Black", sans-serif' : '"Arial Black", Arial, sans-serif');
  const layout = i % 5;
  ctx.fillStyle = pal[1];
  if (layout === 0) {
    ctx.textAlign = 'center'; ctx.font = `${serif ? 'italic 400' : '900'} 64px ${display}`; ctx.fillText(title, W / 2, 128);
    ctx.font = '400 15px Arial'; ctx.globalAlpha = 0.7; ctx.fillText(sub, W / 2, 176); ctx.globalAlpha = 1;
    ctx.fillStyle = pal[2]; roundRect(ctx, W / 2 - 54, 204, 108, 32, 16); ctx.fill();
    imageBlock(ctx, 30, 256, 140, 90, pal, i); imageBlock(ctx, 186, 256, 140, 90, pal, i + 1); imageBlock(ctx, 342, 256, 140, 90, pal, i + 2);
  } else if (layout === 1) {
    ctx.font = `${serif ? '400' : '900'} 46px ${display}`;
    const parts = title.split(' ');
    ctx.fillText(parts[0], 26, 104); if (parts[1]) ctx.fillText(parts.slice(1).join(' '), 26, 154);
    lines(ctx, 28, 186, 190, 3, pal[1]);
    ctx.fillStyle = pal[2]; roundRect(ctx, 26, 236, 110, 34, 17); ctx.fill();
    imageBlock(ctx, 262, 58, 226, 236, pal, i);
  } else if (layout === 2) {
    imageBlock(ctx, 0, 0, W, H, pal, i);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = `${serif ? '400' : '900'} 58px ${display}`; ctx.fillText(title, W / 2, 158);
    ctx.font = '400 14px Arial'; ctx.fillText(sub.toUpperCase(), W / 2, 200);
  } else if (layout === 3) {
    ctx.font = `${serif ? '400' : '900'} 40px ${display}`; ctx.fillText(title, 26, 90);
    ctx.font = '400 13px Arial'; ctx.globalAlpha = 0.65; ctx.fillText(sub, 28, 126); ctx.globalAlpha = 1;
    for (let k = 0; k < 3; k++) { imageBlock(ctx, 26 + k * 158, 150, 146, 110, pal, i + k); lines(ctx, 26 + k * 158, 272, 110, 2, pal[1]); }
  } else {
    ctx.globalAlpha = 0.1; ctx.textAlign = 'center'; ctx.font = `900 150px ${display}`;
    ctx.fillText(title.split(' ')[0].toUpperCase(), W / 2, 170); ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(W / 2 - 20, 140, 10, W / 2, 170, 90);
    g.addColorStop(0, '#fff'); g.addColorStop(0.4, pal[2]); g.addColorStop(1, pal[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, 170, 84, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal[1]; ctx.font = '600 14px Arial'; ctx.fillText(sub, W / 2, 290);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; // seen from inside the cylinder
  return tex;
}

function spriteTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(26, 26, 2, 32, 32, 30);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#bdbdbd'); g.addColorStop(0.8, 'rgba(60,60,60,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.35, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/* ------------------------------------------------------------------ */
/* The dive: WebGL tunnel + particle logo                              */
/* ------------------------------------------------------------------ */
const dive = document.querySelector('.dive');
const hero = document.querySelector('[data-hero]');
const captions = [...document.querySelectorAll('[data-caption]')].map((el) => {
  const [a, b] = el.dataset.caption.split(',').map(Number); return { el, a, b };
});

let gl = null;
try { gl = initGL(); } catch (err) { console.warn('WebGL unavailable', err); document.body.classList.add('no-gl'); }

function initGL() {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 9, 44);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 140);

  // tunnel
  const R = 6, GAP = 1.9, RINGS = 36, PER = 12;
  const L = RINGS * GAP;
  const textures = Array.from({ length: 18 }, (_, i) => makeSiteTexture(i));
  const materials = textures.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, color: 0xdedede }));
  const arc = ((Math.PI * 2) / PER) * 0.84;
  const panelGeo = new THREE.CylinderGeometry(R, R, 1.45, 12, 1, true, -arc / 2, arc);
  panelGeo.rotateX(Math.PI / 2);
  const tunnel = new THREE.Group();
  const rings = [];
  let n = 0;
  for (let r = 0; r < RINGS; r++) {
    const ring = new THREE.Group();
    ring.position.z = -r * GAP;
    ring.rotation.z = Math.random() * Math.PI * 2;
    ring.userData.spin = (r % 2 ? 1 : -1) * (0.7 + Math.random() * 0.5);
    for (let k = 0; k < PER; k++) {
      if (Math.random() < 0.1) continue;
      const m = new THREE.Mesh(panelGeo, materials[(n++ * 7 + r) % materials.length]);
      m.rotation.z = (k / PER) * Math.PI * 2;
      ring.add(m);
    }
    rings.push(ring); tunnel.add(ring);
  }
  scene.add(tunnel);

  // drifting dust inside the tunnel
  const sprite = spriteTexture();
  const DUST = 2600;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * 4.8;
    dustPos[i * 3] = Math.cos(a) * rad; dustPos[i * 3 + 1] = Math.sin(a) * rad; dustPos[i * 3 + 2] = -Math.random() * (L + 6);
  }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, map: sprite, transparent: true, opacity: 0.55, depthWrite: false, color: 0xcfcfcf }));
  scene.add(dust);

  // the end: ring + glow + particle logo
  const endZ = -L - 1;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.018, 8, 160), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false }));
  halo.position.z = endZ - 0.4; scene.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.09, 8, 160), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
  halo2.position.z = endZ - 0.4; scene.add(halo2);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.z = endZ - 1.5; scene.add(glow);

  const logo = new THREE.Group(); logo.position.z = endZ; scene.add(logo);
  const COUNT = isTouch ? 3200 : 5200;
  const target = new Float32Array(COUNT * 3), start = new Float32Array(COUNT * 3), off = new Float32Array(COUNT * 3), vel = new Float32Array(COUNT * 3), delay = new Float32Array(COUNT);
  const lpos = new Float32Array(COUNT * 3);
  const logoGeo = new THREE.BufferGeometry(); logoGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const logoMat = new THREE.PointsMaterial({ size: 0.055, map: sprite, transparent: true, depthWrite: false, color: 0xe6e6e6, fog: false });
  logo.add(new THREE.Points(logoGeo, logoMat));

  function sampleGlyph() {
    const S = 260, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '400 250px "Instrument Serif", Georgia, serif';
    ctx.fillText('K', S / 2, S / 2 + 14); ctx.strokeText('K', S / 2, S / 2 + 14);
    const data = ctx.getImageData(0, 0, S, S).data;
    const pts = [];
    for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (data[(y * S + x) * 4 + 3] > 128) pts.push([x, y]);
    for (let i = 0; i < COUNT; i++) {
      const p = pts[(Math.random() * pts.length) | 0] || [S / 2, S / 2];
      target[i * 3] = ((p[0] + Math.random() * 2) / S - 0.5) * 4.2;
      target[i * 3 + 1] = -((p[1] + Math.random() * 2) / S - 0.5) * 4.2;
      target[i * 3 + 2] = (Math.random() - 0.5) * 0.55;
    }
  }
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1), rad = 3 + Math.random() * 7;
    start[i * 3] = Math.sin(b) * Math.cos(a) * rad; start[i * 3 + 1] = Math.sin(b) * Math.sin(a) * rad; start[i * 3 + 2] = Math.cos(b) * rad + 4;
    delay[i] = Math.random();
  }
  sampleGlyph();
  document.fonts?.load('250px "Instrument Serif"').then(sampleGlyph).catch(() => {});

  // interaction with the logo
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -endZ);
  const hit = new THREE.Vector3(), local = new THREE.Vector3();
  let spin = 0, spinVel = 0, dragging = false, lastX = 0;
  addEventListener('pointerdown', (e) => {
    if (state.p < 0.86 || e.target.closest('a,button')) return;
    dragging = true; lastX = e.clientX;
  });
  addEventListener('pointermove', (e) => { if (!dragging) return; spinVel = (e.clientX - lastX) * 0.006; spin += spinVel; lastX = e.clientX; });
  addEventListener('pointerup', () => { dragging = false; });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 700 ? 88 : 72; camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  const state = { p: 0, camZ: 2, sv: 0, lastY: scrollY, assembled: 0 };

  function frame(time) {
    const y = scrollY;
    const rect = dive.getBoundingClientRect();
    const visible = rect.bottom > 0;
    const raw = clamp(-rect.top / (rect.height - innerHeight));
    state.p = raw;
    const v = y - state.lastY; state.lastY = y;
    state.sv = lerp(state.sv, v, 0.08);

    // DOM overlays
    hero.style.opacity = 1 - smooth(0, 0.07, raw);
    hero.style.transform = `translateY(${-raw * 400}px) scale(${1 - raw * 0.6})`;
    captions.forEach((c) => c.el.classList.toggle('on', raw >= c.a && raw <= c.b));

    if (visible) {
      const t = easeInOut(clamp(raw / 0.92));
      const targetZ = lerp(2.5, endZ + 7.2, t);
      state.camZ = lerp(state.camZ, targetZ, reduceMotion ? 1 : 0.075);
      camera.position.set(lerp(camera.position.x, mouse.nx * 0.5, 0.04), lerp(camera.position.y, mouse.ny * 0.35, 0.04), state.camZ);
      camera.lookAt(0, 0, state.camZ - 12);

      const boost = reduceMotion ? 0 : clamp(state.sv, -80, 80) * 0.00045;
      rings.forEach((ring) => { ring.rotation.z += (0.0009 + boost) * ring.userData.spin; });
      dust.rotation.z += 0.0004 + boost * 0.5;

      // particle logo
      const a = smooth(0.66, 0.95, raw);
      raycaster.setFromCamera({ x: mouse.nx, y: mouse.ny }, camera);
      let mx = 1e9, my = 1e9;
      if (mouse.inside && raycaster.ray.intersectPlane(plane, hit)) { local.copy(hit); logo.worldToLocal(local); mx = local.x; my = local.y; }
      const interactive = a > 0.98 && !reduceMotion;
      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3;
        const k = clamp(a * 1.45 - delay[i] * 0.45);
        const e = 1 - Math.pow(1 - k, 3);
        let bx = lerp(start[i3], target[i3], e), by = lerp(start[i3 + 1], target[i3 + 1], e), bz = lerp(start[i3 + 2], target[i3 + 2], e);
        if (interactive) {
          const dx = bx + off[i3] - mx, dy = by + off[i3 + 1] - my, d2 = dx * dx + dy * dy;
          if (d2 < 0.5) { const f = (0.5 - d2) * 0.09 / (Math.sqrt(d2) + 0.05); vel[i3] += dx * f; vel[i3 + 1] += dy * f; vel[i3 + 2] += (Math.random() - 0.5) * f * 0.6; }
        }
        for (let j = 0; j < 3; j++) { vel[i3 + j] = (vel[i3 + j] - off[i3 + j] * 0.045) * 0.88; off[i3 + j] += vel[i3 + j]; }
        lpos[i3] = bx + off[i3]; lpos[i3 + 1] = by + off[i3 + 1]; lpos[i3 + 2] = bz + off[i3 + 2];
      }
      logoGeo.attributes.position.needsUpdate = true;
      logoMat.opacity = smooth(0.6, 0.75, raw);
      if (!dragging) { spinVel *= 0.95; spin += spinVel; spin = lerp(spin, Math.round(spin / (Math.PI * 2)) * Math.PI * 2, Math.abs(spinVel) < 0.002 ? 0.03 : 0); }
      logo.rotation.y = spin + Math.sin(time * 0.0006) * 0.18 * a;
      logo.rotation.x = Math.sin(time * 0.0004) * 0.06;
      const ringPulse = 0.75 + Math.sin(time * 0.002) * 0.15;
      halo.material.opacity = ringPulse; glow.material.opacity = 0.7 + a * 0.3;

      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { state };
}

/* ------------------------------------------------------------------ */
/* Nav, progress, footer wordmark                                       */
/* ------------------------------------------------------------------ */
const nav = document.getElementById('nav');
const bar = document.querySelector('.progress span');
const wordmark = document.querySelector('.wordmark span');
const footer = document.querySelector('.footer');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${scrollY / max})`;
  nav.classList.toggle('scrolled', scrollY > dive.offsetHeight - innerHeight * 0.6);
  const fr = footer.getBoundingClientRect();
  const t = clamp(1 - (fr.top - innerHeight * 0.4) / (innerHeight * 0.6));
  wordmark.style.setProperty('--wm', `${(1 - t) * 45}%`);
  updateWork();
}
addEventListener('scroll', onScroll, { passive: true });

/* ------------------------------------------------------------------ */
/* Services: particle icons                                             */
/* ------------------------------------------------------------------ */
const ICONS = {
  browser(c) {
    c.lineWidth = 7; roundRect(c, 6, 14, 88, 72, 9); c.stroke();
    c.fillRect(6, 28, 88, 5);
    [15, 24, 33].forEach((x) => { c.beginPath(); c.arc(x, 21, 3, 0, 7); c.fill(); });
    c.fillRect(16, 42, 32, 34); c.fillRect(56, 42, 28, 14); c.fillRect(56, 62, 28, 14);
  },
  code(c) {
    c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(34, 24); c.lineTo(10, 50); c.lineTo(34, 76); c.stroke();
    c.beginPath(); c.moveTo(66, 24); c.lineTo(90, 50); c.lineTo(66, 76); c.stroke();
    c.beginPath(); c.moveTo(57, 16); c.lineTo(43, 84); c.stroke();
  },
  nib(c) {
    c.beginPath(); c.moveTo(50, 4); c.lineTo(80, 46); c.lineTo(50, 96); c.lineTo(20, 46); c.closePath(); c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(50, 46, 8, 0, 7); c.fill(); c.fillRect(48.5, 52, 3, 46);
    c.globalCompositeOperation = 'source-over';
  },
  bag(c) {
    roundRect(c, 16, 36, 68, 58, 8); c.fill();
    c.lineWidth = 8; c.beginPath(); c.arc(50, 38, 17, Math.PI, 0); c.stroke();
  },
  chart(c) {
    c.fillRect(12, 64, 18, 30); c.fillRect(38, 50, 18, 44); c.fillRect(64, 36, 18, 58);
    c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(10, 42); c.lineTo(36, 24); c.lineTo(54, 34); c.lineTo(82, 12); c.stroke();
    c.beginPath(); c.moveTo(92, 4); c.lineTo(70, 8); c.lineTo(88, 26); c.closePath(); c.fill();
  },
};

class DotIcon {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.draw = ICONS[canvas.dataset.icon];
    this.active = false; this.started = false; this.mx = -1e4; this.my = -1e4;
    this.build();
    canvas.parentElement.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; });
    canvas.parentElement.addEventListener('pointerleave', () => { this.mx = this.my = -1e4; });
    new IntersectionObserver(([e]) => { this.active = e.isIntersecting; if (e.isIntersecting) this.started = true; }, { threshold: 0.2 }).observe(canvas);
  }
  build() {
    const dpr = Math.min(devicePixelRatio, 2);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h; this.canvas.width = w * dpr; this.canvas.height = h * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const o = off.getContext('2d');
    const size = Math.min(h * 0.62, 170);
    o.translate(w / 2 - size / 2, h * 0.55 - size / 2); o.scale(size / 100, size / 100);
    o.fillStyle = '#fff'; o.strokeStyle = '#fff'; this.draw(o);
    const data = o.getImageData(0, 0, w, h).data;
    this.pts = [];
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
      if (data[(y * w + x) * 4 + 3] > 100 && Math.random() < 0.85) {
        this.pts.push({ tx: x + Math.random() * 2, ty: y + Math.random() * 2, x: Math.random() * w, y: h + Math.random() * 80, vx: 0, vy: 0, r: 0.8 + Math.random() * 1.3, s: 110 + ((Math.random() * 140) | 0) });
      }
    }
  }
  tick() {
    if (!this.active || !this.pts) return;
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    for (const p of this.pts) {
      if (this.started) {
        p.vx += (p.tx - p.x) * 0.012; p.vy += (p.ty - p.y) * 0.012;
        const dx = p.x - this.mx, dy = p.y - this.my, d2 = dx * dx + dy * dy;
        if (d2 < 2500) { const f = (2500 - d2) / 2500 * 1.6; const d = Math.sqrt(d2) || 1; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
        p.vx *= 0.86; p.vy *= 0.86; p.x += p.vx; p.y += p.vy;
      }
      ctx.fillStyle = `rgb(${p.s},${p.s},${p.s})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
  }
}
const dotIcons = [...document.querySelectorAll('canvas.dots')].map((c) => new DotIcon(c));
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => dotIcons.forEach((d) => d.build()), 200); });
(function loop() { dotIcons.forEach((d) => d.tick()); requestAnimationFrame(loop); })();

/* ------------------------------------------------------------------ */
/* Selected work: pinned section with 3D cards                          */
/* ------------------------------------------------------------------ */
const PROJECTS = [
  { name: 'Morrow', tags: ['Watchmaker', '2026'], html: '<div class="mock m-morrow"><div class="bar">MORROW<span><i></i><i></i><i></i></span></div><div class="big">M-<b>07</b></div><div class="watch"></div><div class="cap">CALIBRE M-07</div></div>' },
  { name: 'Velo Noir', tags: ['Bicycle maker', '2026'], html: '<div class="mock m-velo"><div class="bar">VELO NOIR<span><i></i><i></i><i></i></span></div><div class="wheel w1"></div><div class="wheel w2"></div><div class="frame"></div><div class="stats"><span>7.9kg</span><span>24sp</span><span>Carbon</span><span>2026</span></div></div>' },
  { name: 'Pip & Fizz', tags: ['Sparkling tea', '2026'], html: '<div class="mock m-fizz"><div class="bar">PIP &amp; FIZZ<span><i></i><i></i><i></i></span></div><div class="head">SIP LOUD.<br>STAY FIZZY.</div><div class="band"></div><div class="can"></div></div>' },
  { name: 'Casa Alta', tags: ['Boutique hotel', '2025'], html: '<div class="mock m-casa"><div class="bar">CASA ALTA<span><i></i><i></i><i></i></span></div><div class="title">CASA ALTA</div><div class="arches"><span></span><span></span><span></span><span></span></div><div class="pool"></div></div>' },
  { name: 'Ledgerly', tags: ['Fintech SaaS', '2025'], html: '<div class="mock m-ledger"><div class="bar">LEDGERLY<span><i></i><i></i><i></i></span></div><div class="head">Books that balance themselves.</div><div class="btn">Start free</div><div class="chart"><span style="height:35%"></span><span style="height:55%"></span><span style="height:45%"></span><span style="height:75%"></span><span style="height:95%"></span></div></div>' },
  { name: 'Ember & Ash', tags: ['Grill house', '2025'], html: '<div class="mock m-ember"><div class="bar">EMBER &amp; ASH<span><i></i><i></i><i></i></span></div><div class="dot d1"></div><div class="dot d2"></div><div class="dot d3"></div><div class="head">FIRE-KISSED<br>SINCE 1998</div><div class="btn">ORDER NOW</div></div>' },
  { name: 'Nordlys', tags: ['Skincare', '2025'], html: '<div class="mock m-nord"><div class="bar">NORDLYS<span><i></i><i></i><i></i></span></div><div class="head">Light for<br>northern skin.</div><div class="bottle b1"></div><div class="bottle b2"></div></div>' },
];
const work = document.querySelector('.work');
const stage = document.querySelector('.work-stage');
const ruler = document.querySelector('.ruler');
const wTitle = document.querySelector('.work-title'), wTags = document.querySelector('.work-tags'), wCount = document.querySelector('.work-count');
const cards = PROJECTS.map((p) => {
  const d = document.createElement('div'); d.className = 'wcard'; d.innerHTML = p.html; stage.appendChild(d);
  const li = document.createElement('li'); li.textContent = p.name; ruler.appendChild(li);
  return d;
});
const rulerItems = [...ruler.children];
let workF = 0, workActive = -1, workTarget = 0;
function setActive(i) {
  if (i === workActive) return; workActive = i;
  rulerItems.forEach((li, k) => li.classList.toggle('active', k === i));
  const p = PROJECTS[i];
  wTitle.textContent = p.name;
  wTags.innerHTML = p.tags.map((t) => `<li>${t}</li>`).join('');
  wCount.textContent = `${String(i + 1).padStart(2, '0')} / ${String(PROJECTS.length).padStart(2, '0')}`;
  [wTitle, wTags, wCount].forEach((el) => { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
}
function updateWork() {
  const r = work.getBoundingClientRect();
  const p = clamp(-r.top / (r.height - innerHeight));
  const raw = p * (PROJECTS.length - 1);
  const base = Math.floor(raw);
  workTarget = Math.min(PROJECTS.length - 1, base + easeInOut(raw - base));
}
(function workLoop() {
  workF = lerp(workF, workTarget, reduceMotion ? 1 : 0.1);
  const mobile = innerWidth < 900;
  cards.forEach((card, i) => {
    const o = i - workF, ao = Math.abs(o);
    if (ao > 2.5) { card.style.visibility = 'hidden'; return; }
    card.style.visibility = 'visible';
    const tilt = ao < 0.5 && !isTouch ? (1 - ao * 2) : 0;
    const x = mobile ? o * 20 : -Math.min(ao, 2) * 17;
    const y = o * (mobile ? 55 : 72);
    const rz = -o * 14, rx = o * 28 + tilt * -mouse.ny * 6, ry = -10 * (1 - Math.min(ao, 1)) + tilt * mouse.nx * 8;
    const s = 1 - Math.min(ao, 1.5) * 0.28;
    card.style.transform = `translate3d(${x}vw, ${y}vh, ${-ao * 120}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})`;
    card.style.opacity = 1 - clamp(ao - 0.9, 0, 1);
    card.style.zIndex = 100 - Math.round(ao * 10);
  });
  setActive(Math.round(workF));
  requestAnimationFrame(workLoop);
})();

/* ------------------------------------------------------------------ */
/* Testimonials carousel: drag, arrows, progress                        */
/* ------------------------------------------------------------------ */
const carousel = document.querySelector('.carousel');
const cBar = document.querySelector('.carousel-ui .bar span');
const cursor = document.querySelector('.drag-cursor');
function updateCarouselBar() {
  const ratio = carousel.clientWidth / carousel.scrollWidth;
  const prog = carousel.scrollLeft / Math.max(1, carousel.scrollWidth - carousel.clientWidth);
  cBar.style.width = `${ratio * 100}%`;
  cBar.style.transform = `translateX(${prog * (1 / ratio - 1) * 100}%)`;
}
carousel.addEventListener('scroll', updateCarouselBar, { passive: true });
addEventListener('resize', updateCarouselBar);
document.querySelectorAll('.arrow').forEach((b) => b.addEventListener('click', () => {
  const step = carousel.querySelector('.quote').offsetWidth + 14;
  carousel.scrollBy({ left: step * Number(b.dataset.dir), behavior: 'smooth' });
}));
let dragX = null, dragStart = 0, moved = 0;
carousel.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  dragX = e.clientX; dragStart = carousel.scrollLeft; moved = 0;
  carousel.classList.add('dragging'); cursor.classList.add('down');
});
addEventListener('pointermove', (e) => {
  cursor.style.left = `${e.clientX}px`; cursor.style.top = `${e.clientY}px`;
  if (dragX === null) return;
  moved = e.clientX - dragX; carousel.scrollLeft = dragStart - moved;
});
addEventListener('pointerup', () => {
  if (dragX === null) return;
  dragX = null; carousel.classList.remove('dragging'); cursor.classList.remove('down');
});
carousel.addEventListener('click', (e) => { if (Math.abs(moved) > 6) { e.preventDefault(); moved = 0; } }, true);
if (!isTouch) {
  carousel.addEventListener('pointerenter', () => cursor.classList.add('on'));
  carousel.addEventListener('pointerleave', () => cursor.classList.remove('on'));
  carousel.querySelectorAll('a').forEach((a) => {
    a.addEventListener('pointerenter', () => cursor.classList.remove('on'));
    a.addEventListener('pointerleave', () => cursor.classList.add('on'));
  });
}

updateCarouselBar();
onScroll();
