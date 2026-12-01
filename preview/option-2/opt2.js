// Kretivco option 2
const CONTACT = { whatsapp: '60193663805', email: 'hello@kretiv.co' }; // Amirul Hafiz
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Contact links
document.querySelectorAll('[data-wa]').forEach(a => {
  const msg = a.dataset.wa || "Hi Kretivco, I'd like to talk about a project.";
  a.href = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(msg)}`;
  a.target = '_blank'; a.rel = 'noopener';
});
document.getElementById('year').textContent = new Date().getFullYear();

// Phone menu
const toggle = document.querySelector('.nav__toggle');
const sheet = document.getElementById('sheet');
const setMenu = open => { toggle.setAttribute('aria-expanded', open); sheet.hidden = !open; };
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
sheet.addEventListener('click', () => setMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// The stage: the opening plays inside the hero, then the loop keeps it alive
const hero = document.getElementById('hero');
const loop = hero.querySelector('.stage__loop');
const introV = hero.querySelector('.stage__intro');
const k = hero.querySelector('.led__k');
const navK = document.querySelector('.nav .brand__k');
const pauseBtn = hero.querySelector('.stage__pause');
const small = matchMedia('(max-width: 700px)').matches;

function startLoop() {
  if (reduce) return;
  if (!loop.src) loop.src = small ? 'media/stage-loop-720.mp4' : 'media/stage-loop-1080.mp4';
  const p = loop.play();
  const on = () => { loop.classList.add('is-on'); pauseBtn.hidden = false; };
  if (p && p.then) p.then(on).catch(() => {}); else on();
}
pauseBtn.addEventListener('click', () => {
  const paused = pauseBtn.getAttribute('aria-pressed') === 'true';
  if (paused) { loop.play(); pauseBtn.setAttribute('aria-pressed', 'false'); pauseBtn.setAttribute('aria-label', 'Pause the stage video'); }
  else { loop.pause(); pauseBtn.setAttribute('aria-pressed', 'true'); pauseBtn.setAttribute('aria-label', 'Play the stage video'); }
});
// Pause the loop while the hero is off screen
new IntersectionObserver(es => {
  if (!loop.classList.contains('is-on') || pauseBtn.getAttribute('aria-pressed') === 'true') return;
  es[0].isIntersecting ? loop.play() : loop.pause();
}).observe(hero);

function runIntro() {
  let done = false; const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  hero.classList.remove('is-lit', 'is-fly');

  function end(fly) {
    if (done) return;
    done = true; timers.forEach(clearTimeout);
    try { sessionStorage.setItem('k-intro', '1'); } catch (e) {}
    startLoop();
    if (fly && hero.classList.contains('is-lit')) {
      // The K on the screen travels to its place in the header
      const a = k.getBoundingClientRect(), b = navK.getBoundingClientRect();
      const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      hero.classList.add('is-fly');
      k.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${b.height / a.height})`;
    } else hero.classList.remove('is-lit');
    root.classList.remove('intro-on');
    setTimeout(() => root.classList.add('ready'), fly ? 500 : 0);
    setTimeout(() => {
      hero.classList.remove('is-lit', 'is-fly'); k.style.transform = '';
      introV.pause(); introV.removeAttribute('src'); introV.load();
    }, 1200);
  }

  introV.src = small ? 'media/intro-720.mp4' : 'media/intro-1080.mp4';
  introV.addEventListener('loadedmetadata', () => { introV.playbackRate = 1.15; }, { once: true });
  introV.addEventListener('timeupdate', function lit() {
    if (introV.duration && introV.currentTime / introV.duration > .74) { hero.classList.add('is-lit'); introV.removeEventListener('timeupdate', lit); }
  });
  introV.addEventListener('ended', () => later(() => end(true), 700), { once: true });
  introV.addEventListener('error', () => end(false), { once: true });
  const p = introV.play();
  if (p && p.catch) p.catch(() => end(false));
  later(() => { if (introV.currentTime < .05) end(false); }, 2600); // autoplay refused or a slow line
  later(() => end(true), 9000);
  hero.querySelector('.intro__skip').onclick = () => end(false);
  addEventListener('keydown', e => { if (e.key === 'Escape') end(false); });
}
if (root.classList.contains('intro-on')) runIntro();
else { root.classList.add('ready'); startLoop(); }

document.getElementById('replay').addEventListener('click', () => {
  scrollTo(0, 0);
  root.classList.remove('ready');
  root.classList.add('intro-on');
  runIntro();
});

// Division panels: the picture moves on hover (on touch screens, when in view)
const panels = [...document.querySelectorAll('.panel')];
const touch = matchMedia('(hover: none)').matches;
function panelPlay(panel, on) {
  const v = panel.querySelector('video');
  if (!v || reduce) return;
  if (on) {
    if (!v.src) v.src = v.dataset.src + (small ? '-480.mp4' : '-720.mp4');
    const p = v.play(); if (p && p.then) p.then(() => v.classList.add('is-on')).catch(() => {});
  } else { v.pause(); v.classList.remove('is-on'); }
}
panels.forEach(panel => {
  if (touch) return;
  panel.addEventListener('pointerenter', () => panelPlay(panel, true));
  panel.addEventListener('pointerleave', () => panelPlay(panel, false));
  panel.addEventListener('focus', () => panelPlay(panel, true));
  panel.addEventListener('blur', () => panelPlay(panel, false));
});
if (touch) {
  const io = new IntersectionObserver(es => es.forEach(e => panelPlay(e.target, e.intersectionRatio > .6)), { threshold: [0, .6] });
  panels.forEach(p => io.observe(p));
}

// Cue sheet: runs once when it comes into view, again on hover
const cue = document.getElementById('cue');
const rows = [...cue.querySelectorAll('.cue__row')];
let cueTimer = 0;
function setCue(n) {
  rows.forEach((r, i) => { r.classList.toggle('is-done', i < n); r.classList.toggle('is-live', i === n); });
}
function runCues() {
  clearInterval(cueTimer);
  let n = 0; setCue(0);
  cueTimer = setInterval(() => { n++; if (n >= rows.length - 1) clearInterval(cueTimer); setCue(Math.min(n, rows.length - 1)); }, 560);
}
if (reduce) setCue(4);
else {
  setCue(0);
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { runCues(); io.disconnect(); } }, { threshold: .5 }).observe(cue);
  cue.addEventListener('pointerenter', runCues);
}
