/* ============================================================
   نجوم سما — app.js
   كل الكلام مشفر في sky.json، بيتفك بالباسورد في المتصفح.
   ============================================================ */

const PAYLOAD_URL = 'sky.json';

const $ = (id) => document.getElementById(id);
const gate = $('gate'), gateForm = $('gateForm'), pw = $('pw'), gateErr = $('gateErr'), gateBtn = $('gateBtn');
const world = $('world'), starsBox = $('stars'), svg = document.querySelector('.lines'), constellation = $('constellation');
const intro = $('intro'), introBtn = $('introBtn'), introText = $('introText');
const scrim = $('scrim'), sheet = $('sheet'), sheetLabel = $('sheetLabel'), sheetText = $('sheetText');
const sheetClose = $('sheetClose'), sheetSign = $('sheetSign'), countEl = $('count'), hintEl = $('hint');
const finalStar = $('finalStar'), finalLabel = $('finalLabel'), tagline = $('tagline'), kicker = $('kicker');
const letter = $('letter'), letterText = $('letterText'), letterSign = $('letterSign'), letterClose = $('letterClose');
const soundBtn = $('soundBtn');

const AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
const arNum = (n) => String(n).split('').map(d => AR[+d] ?? d).join('');
const toLatin = (s) => s.replace(/[٠-٩]/g, d => String(AR.indexOf(d)));

const STORE = 'sama-stars-v1';
let opened = [];
try { opened = JSON.parse(localStorage.getItem(STORE) || '[]').filter(n => Number.isInteger(n)); } catch (e) { opened = []; }

let CONTENT = null, LINES = [], PTS = [], starEls = [], lineEls = [];

/* ======================= فك التشفير ======================= */
const b64ToBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const payloadPromise = fetch(PAYLOAD_URL, { cache: 'no-store' })
  .then((r) => { if (!r.ok) throw new Error('payload'); return r.json(); });

async function deriveKey(password, salt, iterations) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
  );
}

async function openWith(password) {
  const p = await payloadPromise;
  const key = await deriveKey(password, b64ToBytes(p.salt), p.iter);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(p.iv) }, key, b64ToBytes(p.ct));
  return { data: JSON.parse(new TextDecoder().decode(plain)), key };
}

/* ======================= الموسيقى (مشفرة) ======================= */
let MUSIC = null, PASS = null, musicTried = false;

async function loadMusic() {
  if (musicTried || !PASS) return;
  musicTried = true;
  try {
    const r = await fetch('song.json', { cache: 'no-store' });
    if (!r.ok) return;
    const p = await r.json();
    const key = await deriveKey(PASS, b64ToBytes(p.salt), p.iter);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(p.iv) }, key, b64ToBytes(p.ct));
    const url = URL.createObjectURL(new Blob([plain], { type: 'audio/mp4' }));
    const a = new Audio();
    a.src = url; a.loop = true; a.volume = 0.55; a.preload = 'auto';
    a.muted = !soundOn;
    MUSIC = a; window.__music = a;
  } catch (e) { /* الصوت مش أساسي */ }
}

function startMusic() {
  if (!MUSIC) return;
  if (MUSIC.paused) { MUSIC.play().catch(() => {}); }
}

/* ======================= صوت ======================= */
let ac = null;
let soundOn = localStorage.getItem('sama-sound') !== 'off';

function audio() {
  if (!soundOn) return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function chime(freq, when = 0, gain = 0.05) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 4200;
  o.type = 'sine'; o.frequency.value = freq;
  o2.type = 'sine'; o2.frequency.value = freq * 2.004;
  const g2 = a.createGain(); g2.gain.value = 0.28;
  o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(a.destination);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(MUSIC && !MUSIC.paused ? gain * 0.62 : gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  o.start(t); o2.start(t); o.stop(t + 1.6); o2.stop(t + 1.6);
}

function whoosh() {
  const a = audio(); if (!a) return;
  const dur = 1.4, sr = a.sampleRate;
  const buf = a.createBuffer(1, Math.floor(sr * dur), sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  const src = a.createBufferSource(); src.buffer = buf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
  bp.frequency.setValueAtTime(320, a.currentTime);
  bp.frequency.exponentialRampToValueAtTime(3200, a.currentTime + dur * 0.75);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.05, a.currentTime + 0.18);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  src.connect(bp); bp.connect(g); g.connect(a.destination);
  src.start();
}

function heartTone() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(f, i * 0.13, 0.045));
}

soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('sama-sound', soundOn ? 'on' : 'off');
  soundBtn.classList.toggle('off', !soundOn);
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  if (MUSIC) { MUSIC.muted = !soundOn; if (soundOn) startMusic(); }
  if (soundOn) chime(880);
});
soundBtn.classList.toggle('off', !soundOn);

/* ======================= السما ======================= */
const canvas = $('sky'), ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, bgStars = [], shooters = [], sparks = [], bloom = 0, glowSprite = null;

function makeGlowSprite() {
  const s = 64, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,252,242,1)');
  grd.addColorStop(0.18, 'rgba(255,246,220,.62)');
  grd.addColorStop(0.5, 'rgba(240,224,186,.14)');
  grd.addColorStop(1, 'rgba(240,224,186,0)');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  return c;
}

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSky();
}

function buildSky() {
  const n = Math.max(120, Math.min(300, Math.round((W * H) / 4200)));
  bgStars = [];
  for (let i = 0; i < n; i++) {
    const bright = Math.random() < 0.07;
    bgStars.push({
      x: Math.random() * W, y: Math.random() * H,
      r: bright ? 1.5 + Math.random() * 1.4 : 0.35 + Math.random() * 0.75,
      a: bright ? 0.55 + Math.random() * 0.35 : 0.18 + Math.random() * 0.42,
      sp: 0.35 + Math.random() * 1.1, ph: Math.random() * Math.PI * 2,
      dx: 0.15 + Math.random() * 0.35, dy: 0.15 + Math.random() * 0.35
    });
  }
}

function spawnShooter(x, y, dir, speed) {
  shooters.push({ x: x, y: y, vx: dir * speed, vy: speed * 0.62, age: 0, life: 0.9 + Math.random() * 0.5 });
}

function draw(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);

  for (const s of bgStars) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
    const x = s.x + Math.sin(t * s.dx + s.ph) * 3.5;
    const y = s.y + Math.cos(t * s.dy + s.ph) * 3.5;
    const alpha = Math.max(0, s.a * tw);
    if (s.r > 1.15) {
      const size = 10 + s.r * 3;
      ctx.globalAlpha = alpha * 0.9;
      ctx.drawImage(glowSprite, x - size / 2, y - size / 2, size, size);
    } else {
      ctx.globalAlpha = Math.min(1, alpha * 1.5);
      ctx.fillStyle = '#fffaf0';
      const d = s.r > 0.8 ? 1.6 : 1.1;
      ctx.fillRect(x - d / 2, y - d / 2, d, d);
    }
  }

  if (Math.random() < 0.0035 && shooters.length < 2) {
    const fromTop = Math.random() < 0.7;
    spawnShooter(fromTop ? Math.random() * W * 0.9 : W * (0.5 + Math.random() * 0.5),
      fromTop ? Math.random() * H * 0.35 : Math.random() * H * 0.4,
      Math.random() < 0.75 ? -1 : 1, 620 + Math.random() * 420);
  }

  ctx.globalAlpha = 1;
  for (let i = shooters.length - 1; i >= 0; i--) {
    const sh = shooters[i];
    sh.age += 1 / 60; sh.x += sh.vx / 60; sh.y += sh.vy / 60;
    const k = sh.age / sh.life;
    if (k >= 1) { shooters.splice(i, 1); continue; }
    const fade = Math.sin(Math.PI * k), tail = 0.16;
    const tx = sh.x - sh.vx * tail, ty = sh.y - sh.vy * tail;
    const grd = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
    grd.addColorStop(0, 'rgba(255,250,235,' + (0.85 * fade) + ')');
    grd.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.strokeStyle = grd; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.drawImage(glowSprite, sh.x - 7, sh.y - 7, 14, 14);
    ctx.globalAlpha = 1;
  }

  if (bloom > 0) {
    bloom -= 0.012;
    const r = Math.max(W, H) * (1.1 - bloom * 0.5);
    const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, r);
    g.addColorStop(0, 'rgba(255,246,220,' + (0.22 * Math.max(0, bloom)) + ')');
    g.addColorStop(1, 'rgba(255,246,220,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life -= 0.028;
    if (p.life <= 0) { sparks.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.drawImage(glowSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;

  requestAnimationFrame(draw);
}

/* ======================= القلب ======================= */
function heartPoints(n) {
  const N = 3000, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push({ x, y: -y });
  }
  const lens = [0]; let total = 0;
  for (let i = 1; i <= N; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lens.push(total);
  }
  const picked = [];
  for (let k = 0; k < n; k++) {
    const target = (total * k) / n;
    let i = 1; while (i < lens.length && lens[i] < target) i++;
    picked.push(pts[Math.min(i, N)]);
  }
  const xs = picked.map(p => p.x), ys = picked.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = 7;
  return picked.map(p => ({
    x: pad + ((p.x - minX) / (maxX - minX)) * (100 - pad * 2),
    y: pad + ((p.y - minY) / (maxY - minY)) * (100 - pad * 2)
  }));
}

function buildStars() {
  starsBox.innerHTML = ''; svg.innerHTML = '';
  starEls = []; lineEls = [];
  PTS = heartPoints(LINES.length);

  const box = constellation.getBoundingClientRect();
  PTS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'star';
    b.style.left = p.x + '%';
    b.style.top = p.y + '%';
    b.style.setProperty('--fx', ((0.5 - p.x / 100) * box.width).toFixed(1) + 'px');
    b.style.setProperty('--fy', ((0.5 - p.y / 100) * box.height).toFixed(1) + 'px');
    b.style.animationDelay = (0.1 + i * 0.085) + 's';
    b.setAttribute('aria-label', arNum(i + 1));
    b.innerHTML = '<span class="halo"></span><span class="dot"></span>';
    b.addEventListener('click', () => { ripple(p); openStar(i); });
    starsBox.appendChild(b);
    starEls.push(b);
  });

  for (let i = 0; i < PTS.length; i++) {
    const a = PTS[i], b2 = PTS[(i + 1) % PTS.length];
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y);
    ln.setAttribute('x2', b2.x); ln.setAttribute('y2', b2.y);
    ln.setAttribute('pathLength', '100');
    svg.appendChild(ln);
    lineEls.push(ln);
  }
}

function ripple(p) {
  const r = document.createElement('span');
  r.className = 'ripple';
  r.style.left = p.x + '%'; r.style.top = p.y + '%';
  r.style.marginLeft = '-6px'; r.style.marginTop = '-6px';
  constellation.appendChild(r);
  setTimeout(() => r.remove(), 950);
}

/* ======================= الحالة ======================= */
function save() { try { localStorage.setItem(STORE, JSON.stringify(opened)); } catch (e) {} }

function paint() {
  starEls.forEach((el, i) => el.classList.toggle('lit', opened.includes(i)));
  lineEls.forEach((ln, i) => {
    const a = i, b = (i + 1) % PTS.length;
    ln.classList.toggle('on', opened.includes(a) && opened.includes(b));
  });
  countEl.textContent = arNum(opened.length);
  if (opened.length === LINES.length) {
    finalStar.hidden = false;
    requestAnimationFrame(() => finalStar.classList.add('on'));
    hintEl.textContent = CONTENT.hintDone;
    tagline.textContent = CONTENT.taglineDone;
    constellation.classList.add('done');
  }
}

/* ======================= الكارت ======================= */
let sheetOpen = false, dragStart = 0, dragging = false;

function openSheet(label, text) {
  sheetLabel.textContent = label;
  sheetText.textContent = text;
  sheet.hidden = false; scrim.hidden = false;
  requestAnimationFrame(() => { scrim.classList.add('on'); sheet.classList.add('on'); });
  sheetOpen = true;
}

function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  scrim.classList.remove('on');
  sheet.classList.remove('on');
  sheet.style.transform = '';
  setTimeout(() => { if (!sheetOpen) { sheet.hidden = true; scrim.hidden = true; } }, 640);
}

function openStar(i) {
  startMusic();
  const s = LINES[i];
  openSheet(s.label, s.text);
  chime(440 * Math.pow(2, (i % 7) / 12), 0, 0.045);
  if (!opened.includes(i)) {
    opened.push(i); save(); paint();
    if (opened.length === LINES.length) setTimeout(heartTone, 500);
  }
}

/* ======================= الخطاب ======================= */
function openLetter() {
  startMusic();
  letterText.textContent = CONTENT.closing;
  letterSign.textContent = CONTENT.sign;
  letter.hidden = false;
  requestAnimationFrame(() => letter.classList.add('on'));
  chime(392, 0, 0.04); chime(587.33, 0.16, 0.035);
}

function closeLetter() {
  letter.classList.remove('on');
  setTimeout(() => { letter.hidden = true; }, 700);
  hintEl.textContent = CONTENT.hintShot;
}

/* ======================= الفتح ======================= */
function unlock() {
  gate.classList.add('gone');
  bloom = 1;
  whoosh();
  setTimeout(() => {
    gate.hidden = true;
    world.hidden = false;
    requestAnimationFrame(() => world.classList.add('in'));
    [523.25, 783.99, 1046.5].forEach((f, i) => chime(f, 0.25 + i * 0.18, 0.04));
    setTimeout(() => {
      if (opened.length === 0) {
        intro.hidden = false;
        requestAnimationFrame(() => intro.classList.add('on'));
      }
    }, 1500);
  }, 620);
}

let attempts = 0;
function fail() {
  attempts++;
  gateErr.textContent = attempts >= 3 ? 'مش دي. لو نسيتيه، اسألي اللي عملهولك.' : 'مش دي، جربي تاني';
  gateErr.classList.add('show');
  gate.classList.remove('shake');
  void gate.offsetWidth;
  gate.classList.add('shake');
  pw.select();
}

/* ======================= تطبيق المحتوى ======================= */
function applyContent() {
  kicker.textContent = CONTENT.kicker;
  tagline.textContent = CONTENT.tagline;
  hintEl.textContent = CONTENT.hint;
  introText.innerHTML = CONTENT.intro;
  introBtn.textContent = CONTENT.introBtn;
  finalLabel.textContent = CONTENT.finalLabel;
  sheetClose.textContent = CONTENT.close;
  sheetSign.textContent = CONTENT.sign;
  letterClose.textContent = CONTENT.close;
  LINES = CONTENT.lines;
  buildStars();
  paint();
}

/* ======================= الأحداث ======================= */
let busy = false;
gateForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const val = toLatin(pw.value.trim());
  if (!val) return;
  busy = true;
  gateBtn.disabled = true;
  const label = gateBtn.textContent;
  gateBtn.textContent = '...';
  try {
    const res = await openWith(val);
    CONTENT = res.data;
    applyContent();
    unlock();
    PASS = val;
    loadMusic();
  } catch (err) {
    fail();
  } finally {
    busy = false; gateBtn.disabled = false; gateBtn.textContent = label;
  }
});
pw.addEventListener('input', () => { gateErr.classList.remove('show'); });

introBtn.addEventListener('click', () => {
  intro.classList.remove('on');
  setTimeout(() => { intro.hidden = true; }, 900);
  startMusic();
  chime(660, 0, 0.04);
});

sheetClose.addEventListener('click', closeSheet);
scrim.addEventListener('click', closeSheet);
letterClose.addEventListener('click', closeLetter);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); if (!letter.hidden) closeLetter(); } });

sheet.addEventListener('touchstart', (e) => { dragStart = e.touches[0].clientY; dragging = true; }, { passive: true });
sheet.addEventListener('touchmove', (e) => {
  if (!dragging) return;
  const dy = e.touches[0].clientY - dragStart;
  if (dy > 0) sheet.style.transform = 'translateY(' + dy + 'px)';
}, { passive: true });
sheet.addEventListener('touchend', (e) => {
  if (!dragging) return;
  dragging = false;
  const dy = e.changedTouches[0].clientY - dragStart;
  if (dy > 70) closeSheet(); else sheet.style.transform = '';
}, { passive: true });

finalStar.addEventListener('click', openLetter);

const stage = document.querySelector('.stage');
stage.addEventListener('click', (e) => {
  if (e.target.closest('.star') || e.target.closest('.final-star')) return;
  spawnShooter(e.clientX + 60, e.clientY - 40, -1, 560 + Math.random() * 240);
});

window.addEventListener('pointermove', (e) => {
  if (world.hidden || sparks.length > 26) return;
  if (Math.random() > 0.35) return;
  sparks.push({ x: e.clientX + (Math.random() - 0.5) * 10, y: e.clientY + (Math.random() - 0.5) * 10, r: 3 + Math.random() * 5, life: 1 });
}, { passive: true });

window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(draw); });

/* ======================= بدء ======================= */
glowSprite = makeGlowSprite();
resize();
requestAnimationFrame(draw);
