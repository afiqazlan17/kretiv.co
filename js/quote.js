// Quote form: a few short steps, then the answers go to WhatsApp as one message.
// The message keeps the field numbers of the WhatsApp intake template, so KretivHub reads one format.
(() => {
  const form = document.getElementById('quote');
  if (!form) return;
  const WA = '60193663805';
  const KEY = 'kretivco-quote';
  const DEPTS = { print: 'KretivPrint', brand: 'KretivBrand', tech: 'KretivTech', event: 'KretivEvent' };
  const LABEL = { who: 'You', what: 'What', design: 'Design', delivery: 'Delivery', review: 'Send' };
  const $ = (s, el = form) => el.querySelector(s), $$ = (s, el = form) => [...el.querySelectorAll(s)];
  const bar = $('.q__bar'), err = $('.q__err'), nav = $('[data-nav]');
  const back = $('[data-back]'), next = $('[data-next]'), send = $('[data-send]');

  let st = { v: {}, step: 'dept' };
  try { st = { ...st, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch (e) {}
  const urlDept = new URLSearchParams(location.search).get('dept');
  if (DEPTS[urlDept] && st.v.dept !== urlDept) { st.v.dept = urlDept; st.step = 'who'; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  const dept = () => st.v.dept;
  const steps = () => dept() === 'print' ? ['who', 'what', 'design', 'delivery', 'review'] : ['who', 'what', 'design', 'review'];
  const sets = () => $$('.q__step[data-step]').filter(f => !f.dataset.dept || f.dataset.dept.split(' ').includes(dept()));
  const fields = () => sets().flatMap(f => $$('input, select, textarea', f));

  // Fill every field from the saved answers.
  function fill() {
    fields().forEach(el => {
      const v = st.v[el.name];
      if (el.type === 'radio') el.checked = v === el.value;
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    });
    $$('input[name=dept]').forEach(r => r.checked = r.value === dept());
    toggles();
  }
  // Show "tell us what it is" / "deliver to" only when they apply.
  function toggles() {
    $$('[data-show]').forEach(el => { const [k, v] = el.dataset.show.split('='); el.hidden = st.v[k] !== v; });
    $$('[data-dept-only]').forEach(el => el.hidden = el.dataset.deptOnly !== dept());
    $$('[data-text-' + (dept() || 'x') + '], [data-text-default]').forEach(el => {
      if (!('textDefault' in el.dataset)) el.dataset.textDefault = el.textContent;
      el.textContent = el.dataset['text' + cap(dept())] || el.dataset.textDefault;
    });
    $$('textarea[data-ph-' + (dept() || 'x') + ']').forEach(el => el.placeholder = el.dataset['ph' + cap(dept())]);
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

  form.addEventListener('input', e => {
    const el = e.target;
    if (!el.name) return;
    if (el.type === 'radio') { if (el.checked) st.v[el.name] = el.value; }
    else if (el.type === 'checkbox') st.v[el.name] = el.checked;
    else st.v[el.name] = el.value;
    el.classList.remove('is-bad'); el.closest('.chips, .q__consent')?.classList.remove('is-bad');
    el.closest('.f')?.querySelector('.f__bad')?.remove();
    if (el.name === 'dept') { st.step = 'who'; save(); show(); return; }
    toggles(); save();
  });

  // ---- Checks ----
  function bad(el, msg) {
    el.classList.add('is-bad');
    const f = el.closest('.f');
    if (f && msg && !f.querySelector('.f__bad')) f.insertAdjacentHTML('beforeend', `<span class="f__bad">${msg}</span>`);
    return el;
  }
  function check(step) {
    const set = sets().find(f => f.dataset.step === step);
    const wrong = [];
    $$('[required]', set).forEach(el => {
      if (el.closest('[hidden]') || el.type === 'checkbox') return;
      if (!String(el.value).trim()) wrong.push(bad(el, 'Please fill this in.'));
    });
    $$('[data-req]', set).forEach(g => { if (!st.v[g.dataset.req]) wrong.push(bad(g, 'Please choose one.')); });
    $$('[data-check]', set).forEach(el => {
      const v = el.value.trim();
      if (!v || el.classList.contains('is-bad')) return;
      if (el.dataset.check === 'phone') {
        const d = v.replace(/\D/g, '');
        const ok = (/^60\d{8,11}$/.test(d) || /^0\d{8,10}$/.test(d));
        if (!ok) wrong.push(bad(el, 'Please check the number, e.g. 012-345 6789.'));
      }
      if (el.dataset.check === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) wrong.push(bad(el, 'Please check the email.'));
      if (el.dataset.check === 'future' && v < today()) wrong.push(bad(el, 'Please pick a date from today.'));
    });
    if (step === 'review' && !st.v.pdpa) wrong.push($('.q__consent'));
    if (step === 'review' && !st.v.pdpa) $('.q__consent').classList.add('is-bad');
    if (wrong.length) {
      err.textContent = step === 'review' && wrong.length === 1 && !st.v.pdpa ? 'Please tick the box to agree before sending.' : 'A few answers need a look.';
      err.hidden = false;
      (wrong[0].querySelector?.('input') || wrong[0]).focus?.({ preventScroll: true });
      wrong[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else err.hidden = true;
    return !wrong.length;
  }
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  $$('input[type=date]').forEach(d => d.min = today());

  // ---- Steps ----
  function show(focus) {
    if (!dept()) st.step = 'dept';
    if (st.step !== 'dept' && st.step !== 'done' && !steps().includes(st.step)) st.step = 'who';
    $$('.q__step').forEach(f => f.hidden = true);
    const cur = st.step === 'dept' ? $('[data-step=dept]') : st.step === 'done' ? $('[data-step=done]') : sets().find(f => f.dataset.step === st.step);
    cur.hidden = false;
    const list = steps(), i = list.indexOf(st.step);
    bar.hidden = st.step === 'dept' || st.step === 'done';
    bar.innerHTML = list.map((s, n) => `<li class="${n < i ? 'is-done' : n === i ? 'is-now' : ''}"${n === i ? ' aria-current="step"' : ''}>${s === 'design' && dept() !== 'print' ? 'Details' : LABEL[s]}</li>`).join('');
    nav.hidden = st.step === 'dept' || st.step === 'done';
    back.textContent = i === 0 ? 'Change' : 'Back';
    next.hidden = st.step === 'review'; send.hidden = st.step !== 'review';
    err.hidden = true;
    if (st.step === 'review') summary();
    fill();
    if (focus) { form.scrollIntoView({ block: 'start', behavior: 'smooth' }); (cur.querySelector('input:not([type=radio]), select, textarea') || cur).focus?.({ preventScroll: true }); }
  }
  next.addEventListener('click', () => {
    if (!check(st.step)) return;
    const list = steps(); st.step = list[list.indexOf(st.step) + 1]; save(); show(true);
  });
  back.addEventListener('click', () => {
    const list = steps(), i = list.indexOf(st.step);
    st.step = i <= 0 ? 'dept' : list[i - 1]; save(); show(true);
  });

  // ---- The message (field numbers follow the WhatsApp intake template) ----
  function rows() {
    const v = st.v, d = dept();
    const item = v.item === 'Other' ? (v.item_other || 'Other') : v.item;
    const r = [['You', 'who', [[1, 'Name', v.name], [2, 'Company', v.company], [3, 'Phone', v.phone], [4, 'Email', v.email], [5, 'Address', v.address], [16, 'Heard about us', v.source]]]];
    if (d === 'print') {
      r.push(['What', 'what', [[6, 'Item', item], [7, 'Quantity', v.quantity], [8, 'Size', v.size], [9, 'Used', v.usage], [10, 'Needed by', fmt(v.needed_by)], [11, 'Budget', money(v.budget)]]]);
      r.push(['Design', 'design', [[12, 'Artwork', v.artwork], [13, 'Text', v.required_text], [14, 'Style', v.style_notes]]]);
      r.push(['Delivery', 'delivery', [[15, 'Delivery', v.delivery === 'Deliver' ? (v.delivery_location ? 'Deliver to ' + v.delivery_location : 'Deliver') : v.delivery]]]);
    } else {
      r.push(['What', 'what', [[0, 'Need', v.need], ...(d === 'event' ? [[0, 'Venue', v.venue]] : []), [10, d === 'event' ? 'Event date' : 'Needed by', fmt(v.needed_by)], [11, 'Budget', money(v.budget)]]]);
      r.push(['Details', 'design', [[0, 'Examples', v.references], [0, 'Notes', v.notes]]]);
    }
    return r;
  }
  const fmt = s => s ? new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const money = s => s && String(s).trim() ? 'RM ' + String(s).replace(/^\s*rm\s*/i, '').trim() : '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function summary() {
    $('.q__sum').innerHTML = rows().map(([h, step, list]) =>
      `<div class="q__sumh"><dt>${h}</dt><dd><button type="button" data-edit="${step}">Edit</button></dd></div>` +
      list.filter(x => String(x[2] ?? '').trim()).map(([, k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('')
    ).join('');
  }
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-edit]');
    if (b) { st.step = b.dataset.edit; save(); show(true); }
  });

  function message() {
    const out = [`Hi Kretivco, I'd like a quote (${DEPTS[dept()]}).`];
    rows().forEach(([h, , list]) => {
      out.push('', `*${h.toUpperCase()}*`);
      list.forEach(([n, k, val]) => out.push(`${n ? n + '. ' : ''}${k}: ${String(val ?? '').trim() || '-'}`));
    });
    out.push('', 'PDPA consent: yes', 'Sent from kretiv.co/quote');
    return out.join('\n');
  }
  const waUrl = () => `https://wa.me/${WA}?text=${encodeURIComponent(message())}`;
  const openWa = url => { const w = window.open(url, '_blank'); if (w) w.opener = null; else location.href = url; };

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!check('review')) return;
    const url = waUrl();
    $('[data-reopen]').href = url;
    st.step = 'done'; save(); show();
    $('[data-step=done]').focus({ preventScroll: true });
    openWa(url);
  });
  $('[data-reopen]').addEventListener('click', e => { e.preventDefault(); openWa(waUrl()); });
  $('[data-restart]').addEventListener('click', () => {
    st = { v: dept() ? { dept: dept() } : {}, step: dept() ? 'who' : 'dept' };
    save(); show(true);
  });

  show();
})();
