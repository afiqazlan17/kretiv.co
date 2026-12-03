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
let lastScroll = 0;

// A stretch of the film (media/walk) on a canvas. It loads its frames, the ones near the camera first, keeps decoded
// pictures around the camera, and draws any position. Between two frames the picture is not cross-faded (that shows
// a double image): each neighbour is pushed along the measured motion (flow-*.bin) to the same in-between position,
// so the two line up. o = { base, ver, small, from, to (film frames), lean, wake(redraw), loaded(share) }
function player(canvas, d, o) {
  const step = o.small ? d.small.step : 1;
  const i0 = Math.ceil(o.from / step), count = Math.floor(o.to / step) - i0 + 1, total = Math.floor((d.n - 1) / step) + 1;
  const dir = o.base + (o.small ? '/s/' : '/l/'), ver = o.ver, zoom = o.small ? d.zs : d.z;
  const w = canvas.width = o.small ? d.small.w : d.w, h = canvas.height = o.small ? d.small.h : d.h;
  const imgs = new Array(count), ok = new Uint8Array(count), asked = new Uint8Array(count), retried = new Uint8Array(count);

  // Loading: the frames around the camera first, coarse then fine, then the whole stretch in the background so it is
  // there before the visitor arrives. A few requests at a time, one retry for a frame that fails.
  const AHEAD = o.small ? 70 : 130, BEHIND = 30, MAX = 8, GAP = 14;
  let at = 0, heading = 1, begun = false, going = false, inflight = 0, lastAsk = 0, waiting = 0, loaded = 0;
  function pick() {
    if (!asked[0]) return 0;
    if (!going) return -1;
    const c = Math.min(count - 1, Math.round(at));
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
    if (o.lean && !begun) return -1;                      // data saver: the rest only once the visitor starts walking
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
      im.onload = () => { ok[i] = 1; inflight--; loaded++; if (o.loaded) o.loaded(loaded / count); o.wake(Math.abs(i - at) < 24); };
      im.onerror = () => { inflight--; if (!retried[i]) { retried[i] = 1; setTimeout(() => { asked[i] = 0; o.wake(false); }, 2500); } else o.wake(false); };
      im.src = dir + String((i0 + i) * step + 1).padStart(4, '0') + '.webp' + ver;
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
    const c = Math.min(count - 1, Math.round(at));
    const from = Math.max(0, c - (heading > 0 ? 4 : 16)), to = Math.min(count - 1, c + (heading > 0 ? 16 : 4));
    const want = i => {
      if (decoding >= 4 || !ok[i] || state[i]) return;
      state[i] = 1; decoding++;
      createImageBitmap(imgs[i]).then(b => { bm[i] = b; state[i] = 2; held.add(i); decoding--; o.wake(Math.abs(i - at) < 3); },
        () => { state[i] = 3; decoding--; });
    };
    want(c);
    if (heading > 0) for (let i = c; i <= to; i++) want(i); else for (let i = c; i >= from; i--) want(i);
    for (let i = from; i <= to; i++) want(i);
    for (const i of held) if (i < c - 22 || i > c + 22) { bm[i].close(); bm[i] = null; state[i] = 0; held.delete(i); }
  }
  const pic = i => state[i] === 2 ? bm[i] : (state[i] === 3 || !canBitmap) && ok[i] ? imgs[i] : null;

  // The motion between neighbouring frames: one small grid of vectors per pair (only this stretch's part of the file)
  const fm = d.flow && d.flow[o.small ? 's' : 'l'];
  const gw = fm ? fm.w : 2, gh = fm ? fm.h : 2, cells = gw * gh;
  let flow = null;
  if (fm && count > 1) {
    const off = i0 * cells * 2, len = (count - 1) * cells * 2, whole = len === (total - 1) * cells * 2;
    fetch(o.base + '/flow-' + (o.small ? 's' : 'l') + '.bin' + ver, whole ? {} : { headers: { Range: 'bytes=' + off + '-' + (off + len - 1) } })
      .then(r => r.ok ? r.arrayBuffer().then(b => [r.status, b]) : Promise.reject())
      .then(([st, b]) => {
        if (st === 206 && b.byteLength === len) flow = new Int8Array(b);
        else if (b.byteLength === (total - 1) * cells * 2) flow = new Int8Array(b, off, len);   // the server sent the whole file
        if (flow) o.wake(true);
      }).catch(() => {});
  }
  const fu = new Float32Array(cells), fv = new Float32Array(cells), px = new Float32Array(cells), py = new Float32Array(cells);
  let fa = -1, fb = -1;
  // Motion from frame a to frame b (b > a) on the grid, in picture widths and heights: neighbours' steps chained
  function motion(a, b) {
    if (a === fa && b === fb) return;
    fa = a; fb = b;
    for (let i = 0; i < cells; i++) { px[i] = i % gw; py[i] = (i / gw) | 0; }
    for (let k = a; k < b; k++) {
      const sc = fm.s[i0 + k] / 1e6 / 127, q = k * cells * 2;
      for (let i = 0; i < cells; i++) {
        // this step's vector where the point has got to (bilinear between the four nearest cells)
        const x = Math.min(gw - 1, Math.max(0, px[i])), y = Math.min(gh - 1, Math.max(0, py[i]));
        const x0 = Math.min(gw - 2, x | 0), y0 = Math.min(gh - 2, y | 0), tx = x - x0, ty = y - y0;
        const i00 = q + (y0 * gw + x0) * 2, i10 = i00 + 2, i01 = i00 + gw * 2, i11 = i01 + 2;
        const u = (flow[i00] * (1 - tx) + flow[i10] * tx) * (1 - ty) + (flow[i01] * (1 - tx) + flow[i11] * tx) * ty;
        const v = (flow[i00 + 1] * (1 - tx) + flow[i10 + 1] * tx) * (1 - ty) + (flow[i01 + 1] * (1 - tx) + flow[i11 + 1] * tx) * ty;
        px[i] += u * sc * gw; py[i] += v * sc * gh;
      }
    }
    for (let i = 0; i < cells; i++) { fu[i] = (px[i] - i % gw) / gw; fv[i] = (py[i] - ((i / gw) | 0)) / gh; }
  }

  // Drawing with WebGL: both neighbours are sampled through the motion grid; plain 2D canvas where WebGL is missing
  let gl = null, ctx = null, uT, uM, fbuf, fdata, nidx = 0, sent = '', tick = 0, touched = false;
  const tex = new Map();
  function glStart() {
    const g = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!g) return false;
    touched = true;                                     // this canvas now belongs to WebGL: a 2D fallback needs a fresh one
    const hp = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT).precision > 0 ? 'highp' : 'mediump';
    const sh = (type, src) => { const x = g.createShader(type); g.shaderSource(x, src); g.compileShader(x); return g.getShaderParameter(x, g.COMPILE_STATUS) ? x : null; };
    const vs = sh(g.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 f;uniform float t;varying vec2 a;varying vec2 b;' +
      'void main(){a=p-t*f;b=p+(1.0-t)*f;gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0);}');
    const fs = sh(g.FRAGMENT_SHADER, 'precision ' + hp + ' float;uniform sampler2D A;uniform sampler2D B;uniform float m;varying vec2 a;varying vec2 b;' +
      'float e(vec2 c){vec2 q=min(c,1.0-c);return clamp(min(q.x,q.y)*80.0,0.0,1.0);}' +   // 0 where a sample would fall off the picture
      'void main(){float k=m*e(b);k=mix(1.0,k,e(a));gl_FragColor=mix(texture2D(A,clamp(a,0.0,1.0)),texture2D(B,clamp(b,0.0,1.0)),k);}');
    const pr = g.createProgram();
    if (!vs || !fs) return false;
    g.attachShader(pr, vs); g.attachShader(pr, fs); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) return false;
    g.useProgram(pr);
    // a grid of points at the cell centres, plus one ring on the picture's edge
    const cx = [0], cy = [0];
    for (let i = 0; i < gw; i++) cx.push((i + 0.5) / gw); cx.push(1);
    for (let i = 0; i < gh; i++) cy.push((i + 0.5) / gh); cy.push(1);
    const W = gw + 2, H = gh + 2, pos = new Float32Array(W * H * 2), idx = new Uint16Array((W - 1) * (H - 1) * 6);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { pos[(y * W + x) * 2] = cx[x]; pos[(y * W + x) * 2 + 1] = cy[y]; }
    let n = 0;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const q = y * W + x; idx[n++] = q; idx[n++] = q + 1; idx[n++] = q + W; idx[n++] = q + 1; idx[n++] = q + W + 1; idx[n++] = q + W; }
    nidx = n;
    const attr = (name, data, usage) => { const bf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, bf); g.bufferData(g.ARRAY_BUFFER, data, usage); const l = g.getAttribLocation(pr, name); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0); return bf; };
    attr('p', pos, g.STATIC_DRAW);
    fdata = new Float32Array(W * H * 2);
    fbuf = attr('f', fdata, g.DYNAMIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
    g.uniform1i(g.getUniformLocation(pr, 'A'), 0); g.uniform1i(g.getUniformLocation(pr, 'B'), 1);
    uT = g.getUniformLocation(pr, 't'); uM = g.getUniformLocation(pr, 'm');
    g.viewport(0, 0, w, h);
    gl = g;
    return true;
  }
  // If the graphics context is taken away, carry on with a fresh 2D canvas
  function to2d() {
    const c = canvas.cloneNode(false);
    canvas.replaceWith(c); canvas = c; gl = null; tex.clear(); sent = '';
    ctx = canvas.getContext('2d', { alpha: false }); o.wake(true);
  }
  if (fm && glStart()) canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); to2d(); });
  else if (touched) to2d();
  else ctx = canvas.getContext('2d', { alpha: false });

  function texture(i, unit) {
    const e = tex.get(i);
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (e) { e.used = ++tick; gl.bindTexture(gl.TEXTURE_2D, e.t); return; }
    let t;
    if (tex.size >= 8) {                                // reuse the texture that was used longest ago
      let old = -1, age = Infinity;
      for (const [k, v] of tex) if (v.used < age) { age = v.used; old = k; }
      t = tex.get(old).t; tex.delete(old);
    } else t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic(i) || imgs[i]);
    tex.set(i, { t, used: ++tick });
  }
  // Frame a pushed t of the way to frame b and frame b pulled back the rest, mixed by m (0 = only a)
  function paint(a, b, t, m, moving) {
    if (gl) {
      texture(a, 0); texture(b, 1);
      const key = moving ? a + ':' + b : '';
      if (key !== sent) {
        sent = key;
        if (moving) {
          motion(a, b);
          const W = gw + 2, H = gh + 2;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const c = Math.min(gh - 1, Math.max(0, y - 1)) * gw + Math.min(gw - 1, Math.max(0, x - 1)), q = (y * W + x) * 2;
            fdata[q] = fu[c]; fdata[q + 1] = fv[c];
          }
        } else fdata.fill(0);
        gl.bindBuffer(gl.ARRAY_BUFFER, fbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fdata);
      }
      gl.uniform1f(uT, t); gl.uniform1f(uM, m);
      gl.drawElements(gl.TRIANGLES, nidx, gl.UNSIGNED_SHORT, 0);
      return;
    }
    // 2D canvas: one picture, carried along the camera's zoom to the in-between position (no cross-fade)
    const one = (img, s, tx, ty) => { ctx.setTransform(s, 0, 0, s, w / 2 * (1 - s) + tx, h / 2 * (1 - s) + ty); ctx.drawImage(img, 0, 0, w, h); };
    const A = pic(a) || imgs[a], B = pic(b) || imgs[b];
    if (!moving) { one(m < 0.5 ? A : B, 1, 0, 0); return; }
    let S = 1, X = 0, Y = 0;
    for (let k = a; k < b; k++) { const z = zoom[i0 + k], s = z[0] / 1e4; S *= s; X = X * s + z[1] / 1e5 * w; Y = Y * s + z[2] / 1e5 * h; }
    const sa = Math.pow(S, t), sb = sa / S;
    const da = () => one(A, sa, t * X, t * Y), db = () => one(B, sb, t * X - X * sb, t * Y - Y * sb);
    if (t < 0.5) { if (sa < 1) db(); da(); } else { if (sb < 1) da(); db(); }
  }
  // Draw position f (0 .. count - 1). quick: the camera is moving fast, whole frames only. True once a picture is up.
  function draw(f, quick) {
    let lo = Math.min(count - 1, Math.max(0, Math.floor(f))), hi = Math.min(count - 1, lo + 1);
    while (lo > 0 && !pic(lo)) lo--;
    while (hi < count - 1 && !pic(hi)) hi++;
    const a = pic(lo), b = pic(hi);
    if (!a && !b) {
      // nothing decoded here yet (a jump, or the first moment): show the nearest frame that has arrived
      let j = Math.min(count - 1, Math.max(0, Math.round(f))), k = 0;
      while (k < count && !(ok[j - k] || ok[j + k])) k++;
      j = ok[j - k] ? j - k : j + k;
      if (!ok[j]) return false;
      paint(j, j, 0, 0, false);
      return true;
    }
    if (!a) lo = hi; else if (!b) hi = lo;
    const t = hi === lo ? 0 : Math.min(1, Math.max(0, (f - lo) / (hi - lo)));
    const can = hi > lo && hi - lo <= 16 && (gl ? !!flow : true);
    if (quick || !can || t < 0.004 || t > 0.996) { const j = t > 0.5 ? hi : lo; paint(j, j, 0, 0, false); }
    else { const u = Math.min(1, Math.max(0, (t - 0.4) / 0.2)); paint(lo, hi, t, u * u * (3 - 2 * u), true); }   // one picture most of the way: anything moving on its own (a person walking) is not doubled
    return true;
  }
  return {
    count, step, draw, busy: () => decoding > 0,
    // keep loading and decoding around position f; go = false fetches only the first frame (the stretch is not near yet)
    tend(f, dirn, started, go) { at = f; heading = dirn; begun = started; going = go; warm(); pump(); }
  };
}

// A division page's pinned chapter: its room's stretch of the film, driven by scroll
const updates = [];
document.querySelectorAll('[data-build][data-room]').forEach(sec => {
  const steps = [...sec.querySelectorAll('.steps li')], bar = sec.querySelector('.build__bar');
  if (calm) { steps.forEach(s => s.classList.add('is-on')); return; }   // the still stands in (see the stylesheet)
  const ver = sec.dataset.v ? '?v=' + sec.dataset.v : '';
  fetch(sec.dataset.base + '/walk.json' + ver).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const [from, to] = d.rooms[sec.dataset.room];
    let cur = -1, dirty = true, lastT = 0, near = false, heading = 1, drawn = 0;
    const P = player(sec.querySelector('canvas'), d, { base: sec.dataset.base, ver, small, from, to, wake: redraw => { if (redraw) dirty = true; onScroll(); } });
    const last = P.count - 1;
    new IntersectionObserver(es => { if (es[0].isIntersecting) { near = true; onScroll(); } }, { rootMargin: '150% 0px' }).observe(sec);
    updates.push(now => {
      P.tend(Math.max(0, cur), heading, true, near);
      const r = sec.getBoundingClientRect(), vh = innerHeight;
      if (r.bottom < -vh || r.top > 2 * vh) { lastT = 0; return false; }   // far away: nothing to draw
      const p = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
      const dt = Math.min(64, lastT ? now - lastT : 16.7); lastT = now;
      const resting = now - lastScroll > 160;
      let tgt = p * last;
      if (resting) tgt = Math.round(tgt);              // settle on a whole frame: a crisp picture when standing still
      if (cur < 0) cur = tgt;
      const gap = tgt - cur;
      if (Math.abs(gap) > 0.003) {
        heading = gap > 0 ? 1 : -1;
        cur += gap * (1 - Math.exp(-dt / 95));         // glide towards the scroll position, the same at 60 Hz and 120 Hz
        if (Math.abs(tgt - cur) < 0.006) cur = tgt;
        dirty = true;
      }
      if (typeof window.walkAt === 'number') { cur = Math.min(last, Math.max(0, window.walkAt)); dirty = true; }   // for checking a position by hand
      if (dirty) { dirty = false; P.draw(cur, Math.abs(cur - drawn) >= 1); drawn = cur; }
      const q = last ? cur / last : 0, k = Math.min(steps.length - 1, Math.floor(q * steps.length));
      steps.forEach((s, i) => { s.classList.toggle('is-on', i === k); s.classList.toggle('is-done', i < k); });
      bar.style.setProperty('--p', q.toFixed(3));
      // --e: how far the chapter has arrived, --x: how far it has left
      sec.style.setProperty('--e', Math.min(1, Math.max(0, (vh - r.top) / vh)).toFixed(3));
      sec.style.setProperty('--x', Math.min(1, Math.max(0, (vh - r.bottom) / vh)).toFixed(3));
      const more = Math.abs(tgt - cur) > 0.003 || !resting || P.busy();
      if (!more) lastT = 0;
      return more;
    });
    onScroll();
  }).catch(() => root.classList.add('calm'));
});
let ticking = false;
function frame(now) {
  let more = false;
  updates.forEach(u => { if (u(now)) more = true; });
  if (more) requestAnimationFrame(frame); else ticking = false;
}
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(frame);
}
addEventListener('scroll', () => { lastScroll = performance.now(); onScroll(); }, { passive: true });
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
// Frames and timings come from media/walk/walk.json; the picture is drawn by player() above. At rest it settles on
// a whole frame.
if (walk && calm) {
  // No motion: the rooms are a plain list, so the room links point at them
  walk.querySelectorAll('.beat').forEach(b => { const a = document.getElementById(b.dataset.beat); if (a) b.prepend(a); });
}
if (walk && !calm) {
  const ver = walk.dataset.v ? '?v=' + walk.dataset.v : '';
  fetch(walk.dataset.base + '/walk.json' + ver).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const smallSet = matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)').matches;
    const hero = walk.querySelector('.walk__hero'), next = walk.querySelector('.walk__next'), bar = walk.querySelector('.walk__bar');
    const beats = [...walk.querySelectorAll('.beat')].map(el => ({ el, id: el.dataset.beat, a: d.beats[el.dataset.beat][0], b: d.beats[el.dataset.beat][1] }));
    const links = index ? [...index.querySelectorAll('a')] : [];
    const order = Object.entries(d.anchors).sort((x, y) => x[1] - y[1]);
    order.forEach(([id, f]) => { const el = document.getElementById(id); if (el) el.style.top = `calc(var(--travel) * ${(f / (d.n - 1)).toFixed(4)})`; });
    let cur = 0, started = false, dirty = true, raf = 0, live = false, lastT = 0, heading = 1, drawn = 0;
    const P = player(walk.querySelector('canvas'), d, {
      base: walk.dataset.base, ver, small: smallSet, from: 0, to: d.n - 1, lean: !!(navigator.connection && navigator.connection.saveData),
      wake: redraw => { if (redraw) dirty = true; kick(); }, loaded: share => bar.style.setProperty('--b', share.toFixed(3))
    });
    const count = P.count, step = P.step;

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
      if (typeof window.walkAt === 'number') { cur = Math.min(count - 1, Math.max(0, window.walkAt)); dirty = true; }   // for checking a position by hand
      P.tend(cur, heading, started, true);
      // moving a whole frame or more per screen refresh: whole frames are smooth enough and cost one picture each
      if (dirty) {
        dirty = false;
        if (P.draw(cur, Math.abs(cur - drawn) >= 1) && !live) { live = true; walk.classList.add('is-live'); }
        drawn = cur; ui(cur * step, p);
      }
      if (Math.abs(tgt - cur) > 0.003 || !resting || P.busy()) kick(); else lastT = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { dirty = true; kick(); });
    // Arriving in the middle (a reload, a room link): start where the page is, not at the door
    { const r = walk.getBoundingClientRect(); cur = drawn = Math.min(count - 1, Math.round(Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))) * (d.n - 1) / step)); }
    kick();
  }).catch(() => root.classList.add('walk-off'));
}
