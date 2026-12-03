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

document.querySelectorAll('[data-email]').forEach(a => { a.href = 'mailto:' + ['hello', 'kretiv.co'].join('@'); });
{ const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear(); }

const small = matchMedia('(max-width: 899px)').matches;
const pad = i => String(i).padStart(3, '0');

function chapter(sec, src) {
  const n = +sec.dataset.frames;
  const dir = `${sec.dataset.base}/${small ? 's' : 'l'}/`;
  src = src || (i => dir + pad(i + 1) + '.webp');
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
    img.src = src(i);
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

const updates = [];
document.querySelectorAll('[data-build]').forEach(sec => {
  const room = sec.dataset.room;
  if (!room) { const u = chapter(sec); if (u) updates.push(u); return; }
  // A room of the building: its frames are a stretch of the homepage walk (media/walk)
  const ver = sec.dataset.v ? '?v=' + sec.dataset.v : '';
  fetch(sec.dataset.base + '/walk.json' + ver).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const [a, b] = d.rooms[room], n = +sec.dataset.frames, st = small ? d.small.step : 1;
    const u = chapter(sec, i => {
      let f = Math.round(a + (b - a) * i / (n - 1));
      f -= f % st;
      return `${sec.dataset.base}/${small ? 's' : 'l'}/${String(f + 1).padStart(4, '0')}.webp${ver}`;
    });
    if (u) { updates.push(u); onScroll(); }
  }).catch(() => root.classList.add('calm'));
});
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
const walk = document.querySelector('[data-walk]');
if (index && !walk) {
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

// The walk (homepage): one camera move through the building, from the door to the stage, driven by scroll.
// Frames and timings come from media/walk/walk.json. Between two frames the picture is blended along the
// camera's own zoom, so the move stays smooth with few frames; at rest it settles on a whole frame.
if (walk && calm) {
  // No motion: the rooms are a plain list, so the room links point at them
  walk.querySelectorAll('.beat').forEach(b => { const a = document.getElementById(b.dataset.beat); if (a) b.prepend(a); });
}
if (walk && !calm) {
  const ver = walk.dataset.v ? '?v=' + walk.dataset.v : '';
  fetch(walk.dataset.base + '/walk.json' + ver).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const smallSet = matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)').matches;
    const step = smallSet ? d.small.step : 1;
    const dir = walk.dataset.base + (smallSet ? '/s/' : '/l/');
    const zoom = smallSet ? d.zs : d.z;
    const count = Math.floor((d.n - 1) / step) + 1;
    const canvas = walk.querySelector('canvas'), ctx = canvas.getContext('2d', { alpha: false });
    const w = canvas.width = smallSet ? d.small.w : d.w, h = canvas.height = smallSet ? d.small.h : d.h;
    const imgs = new Array(count), ok = new Uint8Array(count), asked = new Uint8Array(count), retried = new Uint8Array(count);
    const hero = walk.querySelector('.walk__hero'), next = walk.querySelector('.walk__next'), bar = walk.querySelector('.walk__bar');
    const beats = [...walk.querySelectorAll('.beat')].map(el => ({ el, id: el.dataset.beat, a: d.beats[el.dataset.beat][0], b: d.beats[el.dataset.beat][1] }));
    const links = index ? [...index.querySelectorAll('a')] : [];
    const order = Object.entries(d.anchors).sort((x, y) => x[1] - y[1]);
    order.forEach(([id, f]) => { const el = document.getElementById(id); if (el) el.style.top = `calc(var(--travel) * ${(f / (d.n - 1)).toFixed(4)})`; });

    // Loading: the frames around the camera first, coarse then fine, then the whole film in the background so it is
    // there before the visitor arrives. A few requests at a time, one retry for a frame that fails.
    const lean = !!(navigator.connection && navigator.connection.saveData);
    const AHEAD = smallSet ? 70 : 130, BEHIND = 30, MAX = 8, GAP = 14;
    let cur = 0, inflight = 0, started = false, dirty = true, raf = 0, lastScroll = 0, live = false, lastAsk = 0, waiting = 0, loaded = 0, lastT = 0, heading = 1;
    function pick() {
      if (!asked[0]) return 0;
      const c = Math.min(count - 1, Math.round(cur));
      const near = s => {
        for (let k = 0; k <= AHEAD; k++) {
          let i = c + k; if (i < count && i % s === 0 && !asked[i]) return i;
          i = c - k; if (k <= BEHIND && i >= 0 && i < count && i % s === 0 && !asked[i]) return i;
        }
        return -1;
      };
      const all = s => { for (let i = 0; i < count; i += s) if (!asked[i]) return i; return -1; };
      let i;
      if ((i = near(8)) >= 0 || (i = near(4)) >= 0 || (i = all(16)) >= 0 || (i = near(2)) >= 0 || (i = near(1)) >= 0) return i;
      if (lean && !started) return -1;                    // data saver: the rest only once the visitor starts walking
      for (const s of [8, 4, 2, 1]) if ((i = all(s)) >= 0) return i;
      return -1;
    }
    function pump() {
      while (inflight < MAX) {
        const now = performance.now();
        if (now - lastAsk < GAP) { if (!waiting) waiting = setTimeout(() => { waiting = 0; pump(); }, GAP - (now - lastAsk) + 1); return; }
        const i = pick(); if (i < 0) return;
        asked[i] = 1; inflight++; lastAsk = now;
        const im = new Image(); im.decoding = 'async';
        im.onload = () => { ok[i] = 1; inflight--; loaded++; bar.style.setProperty('--b', (loaded / count).toFixed(3)); if (Math.abs(i - cur) < 24) dirty = true; kick(); };
        im.onerror = () => { inflight--; if (!retried[i]) { retried[i] = 1; setTimeout(() => { asked[i] = 0; kick(); }, 2500); } else kick(); };
        im.src = dir + String(i * step + 1).padStart(4, '0') + '.webp' + ver;
        imgs[i] = im;
      }
    }

    // Decoded pictures around the camera: decoding happens ahead of time and off the main thread, so drawing a frame
    // costs almost nothing while the page scrolls. Pictures far from the camera are let go.
    const canBitmap = 'createImageBitmap' in window;
    const bm = new Array(count), state = new Uint8Array(count), held = new Set();
    let decoding = 0;
    function warm() {
      if (!canBitmap) return;
      const c = Math.min(count - 1, Math.round(cur));
      const from = Math.max(0, c - (heading > 0 ? 4 : 16)), to = Math.min(count - 1, c + (heading > 0 ? 16 : 4));
      const want = i => {
        if (decoding >= 4 || !ok[i] || state[i]) return;
        state[i] = 1; decoding++;
        createImageBitmap(imgs[i]).then(b => { bm[i] = b; state[i] = 2; held.add(i); decoding--; if (Math.abs(i - cur) < 3) dirty = true; kick(); },
          () => { state[i] = 3; decoding--; });
      };
      want(c);
      if (heading > 0) for (let i = c; i <= to; i++) want(i); else for (let i = c; i >= from; i--) want(i);
      for (let i = from; i <= to; i++) want(i);
      for (const i of held) if (i < c - 22 || i > c + 22) { bm[i].close(); bm[i] = null; state[i] = 0; held.delete(i); }
    }
    const pic = i => state[i] === 2 ? bm[i] : (state[i] === 3 || !canBitmap) && ok[i] ? imgs[i] : null;

    function place(img, s, tx, ty, alpha) {
      ctx.globalAlpha = alpha;
      ctx.setTransform(s, 0, 0, s, w / 2 * (1 - s) + tx, h / 2 * (1 - s) + ty);
      ctx.drawImage(img, 0, 0, w, h);
    }
    function draw(f, fast) {
      let lo = Math.min(count - 1, Math.floor(f)), hi = Math.min(count - 1, Math.ceil(f));
      while (lo > 0 && !pic(lo)) lo--;
      while (hi < count - 1 && !pic(hi)) hi++;
      let a = pic(lo), b = pic(hi);
      if (!a && !b) {
        // nothing decoded here yet (a jump, or the first moment): show the nearest frame that has arrived
        let j = Math.round(f), k = 0;
        while (k < count && !(ok[j - k] || ok[j + k])) k++;
        j = ok[j - k] ? j - k : j + k;
        if (ok[j]) { place(imgs[j], 1, 0, 0, 1); if (!live) { live = true; walk.classList.add('is-live'); } }
        return;
      }
      if (!a) { a = b; lo = hi; } else if (!b) { b = a; hi = lo; }
      const t = hi === lo ? 0 : (f - lo) / (hi - lo);
      if (fast || t < 0.002 || t > 0.998 || hi - lo > 40) place(t > 0.5 ? b : a, 1, 0, 0, 1);
      else {
        // zoom and shift that carry frame lo onto frame hi
        let S = 1, X = 0, Y = 0;
        for (let k = lo; k < hi; k++) { const z = zoom[k], s = z[0] / 1e4; S *= s; X = X * s + z[1] / 1e5 * w; Y = Y * s + z[2] / 1e5 * h; }
        const sa = Math.pow(S, t), sb = sa / S;
        if (S >= 1) { place(a, sa, t * X, t * Y, 1); place(b, sb, t * X - X * sb, t * Y - Y * sb, t); }
        else { place(b, sb, t * X - X * sb, t * Y - Y * sb, 1); place(a, sa, t * X, t * Y, 1 - t); }
      }
      if (!live) { live = true; walk.classList.add('is-live'); }
    }

    function ui(F, p) {
      hero.classList.toggle('is-off', F > d.hero);
      beats.forEach(b => b.el.classList.toggle('is-on', F >= b.a && F <= b.b));
      next.classList.toggle('is-on', F >= d.next);
      bar.style.setProperty('--p', p.toFixed(4));
      if (index) {
        let room = '';
        order.forEach(([id], k) => { if (F >= beats[k].a - 6) room = id; });
        index.classList.toggle('is-on', F > d.hero && p < 0.995);
        links.forEach(a => a.classList.toggle('is-on', a.dataset.for === room));
      }
    }
    function frame(now) {
      raf = 0;
      const dt = Math.min(64, lastT ? now - lastT : 16.7); lastT = now;
      const r = walk.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      root.classList.toggle('at-top', scrollY < 24);
      if (p > 0.004) started = true;
      let tgt = Math.min(count - 1, p * (d.n - 1) / step);
      const resting = now - lastScroll > 160;
      if (resting) tgt = Math.round(tgt);              // settle on a whole frame: a crisp picture when standing still
      const gap = tgt - cur;
      if (Math.abs(gap) > 0.003) {
        heading = gap > 0 ? 1 : -1;
        cur += gap * (1 - Math.exp(-dt / 95));         // the same glide at 60 Hz and 120 Hz
        if (Math.abs(tgt - cur) < 0.006) cur = tgt;
        dirty = true;
      }
      warm();
      if (dirty) { dirty = false; draw(cur, Math.abs(gap) > 2.5); ui(cur * step, p); }
      pump();
      if (Math.abs(tgt - cur) > 0.003 || !resting || decoding) kick(); else lastT = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    addEventListener('scroll', () => { lastScroll = performance.now(); kick(); }, { passive: true });
    addEventListener('resize', () => { dirty = true; kick(); });
    // Arriving in the middle (a reload, a room link): start where the page is, not at the door
    { const r = walk.getBoundingClientRect(); cur = Math.min(count - 1, Math.round(Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))) * (d.n - 1) / step)); }
    kick();
  }).catch(() => root.classList.add('walk-off'));
}
