// Kretivco option 3: scroll position drives each chapter's frames
const root = document.documentElement;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (calm) root.classList.add('calm');

// Contact links
const WA = '60193663805';
const MSG = { event: "Hi Kretivco, I'd like to plan an event.", print: "Hi Kretivco, I'd like a quote for printing.", brand: "Hi Kretivco, I'd like a free brand checkup.", tech: "Hi Kretivco, I'd like to talk about a system for my business." };
document.querySelectorAll('[data-wa]').forEach(a => {
  const text = MSG[a.dataset.wa] || "Hi Kretivco, I'd like to talk about a project.";
  a.href = `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
  a.target = '_blank'; a.rel = 'noopener';
});

const small = matchMedia('(max-width: 899px)').matches;
const pad = i => String(i).padStart(3, '0');

function chapter(sec) {
  const n = +sec.dataset.frames;
  const dir = `${sec.dataset.base}/${small ? 's' : 'l'}/`;
  const canvas = sec.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const steps = [...sec.querySelectorAll('.steps li')];
  const bar = sec.querySelector('.build__bar');
  const imgs = new Array(n);
  let shown = -1, want = 0, loading = false;

  function draw(i) {
    // Nearest frame already loaded, so a fast scroll never shows a blank
    let j = i;
    while (j > 0 && !(imgs[j] && imgs[j].complete && imgs[j].naturalWidth)) j--;
    const img = imgs[j];
    if (!img || !img.naturalWidth || j === shown) return;
    if (canvas.width !== img.naturalWidth) { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; }
    ctx.drawImage(img, 0, 0);
    shown = j;
  }
  function load(i) {
    if (imgs[i]) return imgs[i];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { if (Math.abs(i - want) < 3 || i === 0) draw(want); };
    img.src = dir + pad(i + 1) + '.webp';
    return (imgs[i] = img);
  }
  function loadAll() {
    if (loading) return; loading = true;
    // Coarse pass first (every 4th frame), then fill in, so scrubbing works early
    for (let i = 0; i < n; i += 4) load(i);
    for (let i = 0; i < n; i++) load(i);
  }
  load(0);

  if (calm) { load(n - 1); steps.forEach(s => s.classList.add('is-on')); return null; }
  new IntersectionObserver(es => { if (es[0].isIntersecting) loadAll(); }, { rootMargin: '150% 0px' }).observe(sec);

  let cur = -1;
  return function update() {
    const r = sec.getBoundingClientRect();
    const vh = innerHeight;
    if (r.bottom < -vh || r.top > 2 * vh) return false; // far away: nothing to draw
    const span = r.height - vh;
    const p = Math.min(1, Math.max(0, -r.top / span));
    // Glide towards the scroll position so the build never jumps a wheel notch at a time
    cur = cur < 0 ? p : cur + (p - cur) * .16;
    const moving = Math.abs(p - cur) > .0008;
    if (!moving) cur = p;
    want = Math.round(cur * (n - 1));
    draw(want);
    const k = Math.min(steps.length - 1, Math.floor(cur * steps.length));
    steps.forEach((s, i) => { s.classList.toggle('is-on', i === k); s.classList.toggle('is-done', i < k); });
    bar.style.setProperty('--p', cur.toFixed(3));
    // --e: how far the chapter has arrived, --x: how far it has left
    sec.style.setProperty('--e', Math.min(1, Math.max(0, (vh - r.top) / vh)).toFixed(3));
    sec.style.setProperty('--x', Math.min(1, Math.max(0, (vh - r.bottom) / vh)).toFixed(3));
    return moving;
  };
}

const updates = [...document.querySelectorAll('[data-build]')].map(chapter).filter(Boolean);
let ticking = false;
function frame() {
  let more = false;
  updates.forEach(u => { if (u()) more = true; });
  if (more) requestAnimationFrame(frame); else ticking = false;
}
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(frame);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

// Chapter index (homepage only): shows after the hero, marks the chapter in view
const index = document.querySelector('.index');
if (index) {
  const links = [...index.querySelectorAll('a')];
  const hero = document.querySelector('.hero');
  const closing = document.getElementById('contact');
  const seen = new Map();
  const io = new IntersectionObserver(es => {
    es.forEach(e => seen.set(e.target, e.isIntersecting));
    index.classList.toggle('is-on', !seen.get(hero) && !seen.get(closing));
  });
  [hero, closing].forEach(el => el && io.observe(el));
  const mark = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-on', a.dataset.for === e.target.id));
  }), { rootMargin: '-45% 0px -45% 0px' });
  links.forEach(a => { const el = document.getElementById(a.dataset.for); if (el) mark.observe(el); });
}

// Cue sheet (KretivEvent): steps through the show once when it comes into view
const cue = document.getElementById('cue');
if (cue) {
  const rows = [...cue.querySelectorAll('.cue__row')];
  let timer;
  const setCue = n => rows.forEach((r, i) => { r.classList.toggle('is-done', i < n); r.classList.toggle('is-live', i === n); });
  const run = () => {
    clearInterval(timer);
    let n = 0; setCue(0);
    timer = setInterval(() => { n++; if (n >= rows.length - 1) clearInterval(timer); setCue(Math.min(n, rows.length - 1)); }, 560);
  };
  if (calm) setCue(4);
  else {
    setCue(0);
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { run(); o.disconnect(); } }, { threshold: .5 }).observe(cue);
    cue.addEventListener('pointerenter', run);
  }
}

// Real footage loops: play only while on screen, never under reduced motion
const loops = [...document.querySelectorAll('video[data-loop]')];
if (loops.length && !calm) {
  const vio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.preload = 'auto'; e.target.play().catch(() => {}); } else e.target.pause();
  }), { threshold: .25 });
  loops.forEach(v => vio.observe(v));
}

// Hero tiles (homepage): each chapter builds itself in miniature once, and again on hover
const tiles = [...document.querySelectorAll('[data-tile]')];
if (tiles.length && !calm) {
  const N = 30;
  const start = () => tiles.forEach((t, k) => {
    const c = t.querySelector('canvas'), ctx = c.getContext('2d');
    const imgs = []; let left = N, raf = 0, played = false;
    const show = i => { const im = imgs[i]; if (im && im.naturalWidth) ctx.drawImage(im, 0, 0, c.width, c.height); };
    const play = () => {
      if (left) return;
      cancelAnimationFrame(raf);
      const t0 = performance.now(), dur = 1500;
      const step = now => {
        const q = Math.min(1, (now - t0) / dur);
        show(Math.round((1 - Math.pow(1 - q, 2)) * (N - 1)));
        if (q < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    for (let i = 0; i < N; i++) {
      const im = new Image();
      im.decoding = 'async';
      im.onload = im.onerror = () => {
        if (i === 0) show(0);
        if (--left === 0 && !played) { played = true; setTimeout(play, 500 + k * 320); }
      };
      im.src = `${t.dataset.tile}/s/${pad(Math.round(i * 59 / (N - 1)) + 1)}.webp`;
      imgs[i] = im;
    }
    t.addEventListener('pointerenter', play);
  });
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}

// Reveal: anything below the fold fades up once when it arrives
if (!calm && 'IntersectionObserver' in window) {
  const groups = document.querySelectorAll('.sec__head, .flag, .cards, .mosaic, .svc, .fit, .faq, .logos--real, .closing, .sec');
  const rio = new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add('is-in'); o.unobserve(el);
    setTimeout(() => el.classList.remove('rv'), 2600); // hand hover transitions back once it has landed
  }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  groups.forEach(g => [...g.children].forEach((el, i) => {
    if (el.matches('.sec__head, .flag, .cards, .mosaic, .svc, .fit, .faq, .logos--real, script')) return; // their children reveal instead
    if (el.getBoundingClientRect().top < innerHeight) return; // already on screen: leave it alone
    el.classList.add('rv'); el.style.setProperty('--i', Math.min(i, 6));
    rio.observe(el);
  }));
}

// Film (KretivEvent): one clear button first, the browser's own controls once it plays
document.querySelectorAll('.film').forEach(f => {
  const v = f.querySelector('video'), b = f.querySelector('.film__play');
  if (!v || !b) return;
  v.controls = false; b.hidden = false;
  b.addEventListener('click', () => { b.hidden = true; v.controls = true; f.classList.add('is-playing'); v.play().catch(() => {}); });
});
