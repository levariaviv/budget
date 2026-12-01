'use strict';
(() => {
const VERSION = '1.2.1';
const ITER = 600000;          // PBKDF2-SHA256 rounds (OWASP 2023 guidance)
const PIN_LEN = 6;

// ---------- icons (hand-drawn, 24px grid) ----------
const P = {
  eat:'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
  gas:'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.8a2 2 0 0 0-.6-1.4L18 5',
  moto:'M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4',
  fun:'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
  home:'M3 10l9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z',
  inv:'M22 7l-8.5 8.5-5-5L2 17M16 7h6v6',
  plus:'M12 5v14M5 12h14',
  pencil:'M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z',
  trash:'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6',
  check:'M20 6L9 17l-5-5',
  flag:'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  star:'M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z',
  chevL:'M15 18l-6-6 6-6', chevR:'M9 18l6-6-6-6',
  sliders:'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  lock:'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4',
  download:'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  upload:'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  key:'M13 15.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM11.4 11.6L21 2M15.5 7.5l3 3',
  back:'M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6',
  share:'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  x:'M18 6L6 18M6 6l12 12',
  phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01'
};
const svg = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const paintIcons = root => root.querySelectorAll('[data-i]').forEach(el => { if (!el.firstChild) el.innerHTML = svg(el.dataset.i); });

// ---------- data model ----------
const CATS = [
  {id:'eat', name:'Eating out', color:'#ea580c'},
  {id:'gas', name:'Gas', color:'#ca8a04'},
  {id:'moto', name:'Motorcycle insurance', color:'#0e9384'},
  {id:'fun', name:'Enjoying', color:'#c11574'},
  {id:'home', name:'House rent + bills', color:'#667085'},
  {id:'inv', name:'Investments', color:'#2557e8', saving:true, hint:'Set aside, not spent'}
];
const DEFAULT_BUDGETS = {eat:1200, gas:600, moto:350, fun:1000, home:6800, inv:4000};
const fresh = () => ({v:1, setupDone:false, budgets:{...DEFAULT_BUDGETS}, income:{}, tx:[]});

let S = null;
let view = null, showAll = false, pick = 'eat', openCat = null;

// ---------- helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ils = n => (n < 0 ? '−' : '') + '₪' + Math.round(Math.abs(n)).toLocaleString('en-US');
const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : NaN; };
const pad2 = n => String(n).padStart(2, '0');
const ymOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const todayStr = () => { const d = new Date(); return `${ymOf(d)}-${pad2(d.getDate())}`; };
const curYM = () => ymOf(new Date());
const ymDate = ym => new Date(+ym.slice(0, 4), +ym.slice(5) - 1, 1);
const shiftYM = (ym, k) => { const d = ymDate(ym); d.setMonth(d.getMonth() + k); return ymOf(d); };
const daysIn = ym => { const d = ymDate(ym); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
const monthLong = ym => ymDate(ym).toLocaleString('en-US', {month:'long', year:'numeric'});
const monthShort = ym => ymDate(ym).toLocaleString('en-US', {month:'long'});
const dayLabel = ds => new Date(ds + 'T12:00').toLocaleString('en-US', {month:'short', day:'numeric'});
const cat = id => CATS.find(c => c.id === id);
const soft = c => `background:color-mix(in srgb,${c} 12%,transparent);color:${c}`;
const ico = (c, box) => `<span class="ico ${box}" style="${soft(c.color)}"><span class="${box === 'b48' ? 'i24' : 'i20'}">${svg(c.id)}</span></span>`;
const monthTx = ym => S.tx.filter(t => t.date.startsWith(ym));
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ---------- crypto ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(secret, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:iter, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, false, ['encrypt', 'decrypt']);
}
async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, enc.encode(JSON.stringify(obj))));
  return {iv:b64(iv), ct:b64(ct)};
}
async function unseal(key, box) {
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:unb64(box.iv)}, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

// ---------- IndexedDB ----------
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('budget', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idb(mode, fn) {
  const d = await dbp;
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', mode); const r = fn(tx.objectStore('kv'));
    tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error);
  });
}
const dbGet = k => idb('readonly', s => s.get(k));
const dbPut = (k, v) => idb('readwrite', s => s.put(v, k));
const dbClear = () => idb('readwrite', s => s.clear());

let saving = Promise.resolve();
function save() {
  if (!S) return saving;
  const snap = JSON.parse(JSON.stringify(S));
  saving = saving.then(() => dbPut('state', snap)).catch(() => toast('Could not save. Storage may be full.'));
  return saving;
}

// ---------- views ----------
const VIEWS = ['welcome', 'pinView', 'setupView', 'main'];
function show(id) {
  VIEWS.forEach(v => { $(v).hidden = v !== id; });
  $('dock').hidden = id !== 'main';
  window.scrollTo(0, 0);
}

// ---------- one-time migration from the v1.0 PIN-encrypted store ----------
let pinBuf = '';
function buildPad() {
  const keys = ['1','2','3','4','5','6','7','8','9','','0','del'];
  $('pad').innerHTML = keys.map(k => k === '' ? '<span></span>'
    : k === 'del' ? `<button class="ghost" data-k="del" aria-label="Delete"><span class="i24">${svg('back')}</span></button>`
    : `<button data-k="${k}">${k}</button>`).join('');
}
function drawDots() { $('dots').innerHTML = Array.from({length:PIN_LEN}, (_, i) => `<i class="${i < pinBuf.length ? 'on' : ''}"></i>`).join(''); }
function pinFail(msg) {
  pinBuf = ''; drawDots(); $('pinErr').textContent = msg;
  const d = $('dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
}
function migrateScreen() { pinBuf = ''; $('pinErr').textContent = ''; drawDots(); show('pinView'); }
async function onPin(pin) {
  $('pad').classList.add('busy'); $('pinErr').textContent = 'Opening…';
  const v = await dbGet('vault');
  try { const key = await deriveKey(pin, unb64(v.salt), v.iter); S = await unseal(key, v); }
  catch { $('pad').classList.remove('busy'); return pinFail('Wrong PIN. Try again.'); }
  await save();
  await idb('readwrite', st => { st.delete('vault'); st.delete('lock'); });
  $('pad').classList.remove('busy'); $('pinErr').textContent = '';
  S.setupDone ? showMain() : openSetup();
  toast('Done. Budget opens without a PIN from now on.');
}
let resetArmed = false;
$('pinReset').onclick = async () => {
  if (!resetArmed) { resetArmed = true; $('pinReset').textContent = 'Tap again to erase the old data and start over'; return; }
  await dbClear(); location.reload();
};

// ---------- setup ----------
const budgetRows = (prefix) => CATS.map(c => `<label class="brow" for="${prefix}-${c.id}">${ico(c, 'b40')}<span>${esc(c.name)}</span><input class="field mono" id="${prefix}-${c.id}" data-b="${c.id}" inputmode="decimal" value="${S.budgets[c.id]}"></label>`).join('');
function openSetup() {
  $('setupBudgets').innerHTML = budgetRows('sb');
  $('setupIncome').value = S.income[curYM()] ?? '';
  show('setupView');
}
$('setupDone').onclick = async () => {
  $('setupBudgets').querySelectorAll('[data-b]').forEach(i => { const v = num(i.value); if (v >= 0) S.budgets[i.dataset.b] = v; });
  const inc = num($('setupIncome').value); if (inc >= 0) S.income[curYM()] = inc;
  S.setupDone = true; await save(); showMain();
};

// ---------- main screen ----------
function showMain() { view = view || curYM(); show('main'); render(); $('installBanner').hidden = standalone(); }
function totals(ym) {
  const tx = monthTx(ym);
  const sums = Object.fromEntries(CATS.map(c => [c.id, tx.filter(t => t.cat === c.id).reduce((a, t) => a + t.amt, 0)]));
  const spent = CATS.filter(c => !c.saving).reduce((a, c) => a + sums[c.id], 0);
  const income = S.income[ym];
  return {tx, sums, spent, inv:sums.inv, income, left:(income ?? 0) - spent - sums.inv};
}
function render() {
  if (!S) return;
  const T = totals(view), cur = view === curYM();
  $('mName').textContent = monthLong(view);
  const d = new Date().getDate(), n = daysIn(view);
  $('mSub').textContent = cur ? `Day ${d} of ${n}` : view < curYM() ? 'Closed month' : 'Upcoming';
  $('nextM').disabled = view >= curYM();

  // hero
  if (T.income == null) {
    $('hero').innerHTML = `<p class="s13 t3">${esc(monthShort(view))} net income</p>
      <p class="s20 w6 mt8">How much came in this month?</p>
      <p class="s13 t2 mt4">Add it once and the app shows what is left as you spend.</p>
      <button class="btn1 full mt24" data-act="income">Add net income</button>
      ${T.spent + T.inv ? `<p class="s13 t3 mt16">So far: <span class="mono">${ils(T.spent)}</span> spent, <span class="mono">${ils(T.inv)}</span> invested.</p>` : ''}`;
  } else {
    const base = Math.max(T.income, T.spent + T.inv) || 1;
    $('hero').innerHTML = `<p class="s13 t3">Left this month</p>
      <p class="mono s40 mt4 mb16 ${T.left < 0 ? 'red' : ''}">${ils(T.left)}</p>
      <div class="bar" role="img" aria-label="Net income split by category">${CATS.map(c => `<i style="width:${T.sums[c.id] / base * 100}%;background:${c.color}"></i>`).join('')}</div>
      <div class="trio">
        <button class="tap" data-act="income"><span class="s13 t3 row8" style="gap:4px">Net income <span class="i16">${svg('pencil')}</span></span><span class="mono acc">${ils(T.income)}</span></button>
        <div><span class="s13 t3">Spent</span><span class="mono">${ils(T.spent)}</span></div>
        <div><span class="s13 t3">Invested</span><span class="mono">${ils(T.inv)}</span></div>
      </div>`;
  }

  renderSplit(T);

  // categories
  const over = CATS.filter(c => T.sums[c.id] > S.budgets[c.id]);
  $('catSum').textContent = over.length ? `${CATS.length - over.length} of ${CATS.length} on budget` : 'All on budget';
  $('cats').innerHTML = CATS.map(c => {
    const s = T.sums[c.id], b = S.budgets[c.id], o = s > b, p = b ? Math.min(s / b, 1) * 100 : (s ? 100 : 0);
    const hint = o ? `${ils(s - b)} over budget` : (c.hint || `${ils(b - s)} left`);
    return `<button class="card cat tap" data-cat="${c.id}">
      <span class="r">${ico(c, 'b48')}<span class="nm"><b>${esc(c.name)}</b><span class="s13 ${o ? 'red' : 't3'}">${esc(hint)}</span></span>
      <span class="am"><span class="mono ${o ? 'red' : ''}" style="display:block">${ils(s)}</span><span class="s13 t3">of ${ils(b)}</span></span></span>
      <span class="track"><i style="width:${p}%;background:${o ? 'var(--red)' : c.color}"></i></span></button>`;
  }).join('');

  // expenses
  const list = [...T.tx].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  $('txCount').textContent = list.length ? `${list.length} in ${monthShort(view)}` : '';
  $('recent').innerHTML = list.length
    ? (showAll ? list : list.slice(0, 5)).map(t => txRow(t, false)).join('') +
      (list.length > 5 ? `<button class="btn2 sm full mt8 mb16" data-act="all">${showAll ? 'Show less' : `Show all ${list.length}`}</button>` : '')
    : empty('No expenses yet', cur ? 'Tap Add expense below. It takes five seconds.' : 'Nothing was logged this month.');

  wrapUp(T, over, cur);
  if (openCat) fillCat();
}
function renderSplit(T) {
  const has = T.income != null && T.income > 0;
  $('splitHead').hidden = $('split').hidden = !has; if (!has) return;
  const mode = S.splitMode || 'plan';
  $('seg').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.m === mode); b.setAttribute('aria-selected', b.dataset.m === mode); });
  const val = c => mode === 'plan' ? S.budgets[c.id] : T.sums[c.id];
  const used = CATS.reduce((a, c) => a + val(c), 0), rest = T.income - used;
  const pct = v => `${Math.round(v / T.income * 100)}%`;
  const w = v => Math.min(Math.max(v, 0) / T.income * 100, 100);
  const row = (name, dot, color, v, red) => `<div><div class="sl1"><span class="dot ${dot}" style="${color ? `background:${color}` : ''}"></span><span class="nm ${red ? 'red' : ''}">${esc(name)}</span><span class="mono ${red ? 'red' : ''}">${pct(Math.abs(v))}</span></div>
    <div class="sl2"><span class="track"><i style="width:${w(Math.abs(v))}%;background:${red ? 'var(--red)' : color || 'var(--t3)'}"></i></span><span class="mono">${ils(Math.abs(v))}</span></div></div>`;
  const rows = [...CATS].sort((a, b) => val(b) - val(a)).map(c => row(c.name, '', c.color, val(c)));
  rows.push(rest >= 0 ? row(mode === 'plan' ? 'Not budgeted' : 'Left', 'rest', '', rest)
    : row(mode === 'plan' ? 'Budgets exceed income by' : 'Over income by', '', 'var(--red)', rest, true));
  const living = used - val(CATS.find(c => c.saving));
  const bar = CATS.map(c => `<i style="width:${w(val(c)) * (used > T.income ? T.income / used : 1)}%;background:${c.color}"></i>`).join('');
  $('split').innerHTML = `<p class="s13 t3">All categories together${mode === 'plan' ? ', budgeted' : view === curYM() ? ', spent so far' : ', spent'}</p>
    <div class="tot"><span class="mono s20 ${rest < 0 ? 'red' : ''}">${ils(used)}</span><span class="mono s20 ${rest < 0 ? 'red' : 'acc'}">${pct(used)}</span></div>
    <p class="s13 t3">of your <span class="mono">${ils(T.income)}</span> net income</p>
    <div class="bar mt16">${bar}</div>
    <p class="s13 t2 mt12">Without investments: <span class="mono">${ils(living)}</span> · <span class="mono">${pct(living)}</span></p>
    <div class="srows sep">${rows.join('')}</div>`;
}
$('seg').onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !S) return; S.splitMode = b.dataset.m; render(); save(); };
const empty = (h, p) => `<div class="empty"><p class="w6">${h}</p><p class="s13 t3 mt4">${p}</p></div>`;
function txRow(t, del) {
  const c = cat(t.cat);
  return `<div class="tx">${ico(c, 'b40')}<div class="tt"><p>${esc(t.note || c.name)}</p><p class="s13 t3">${dayLabel(t.date)} · ${esc(c.name)}</p></div>
    <span class="mono">${ils(t.amt)}</span>${del ? `<button class="del" data-del="${t.id}" aria-label="Delete"><span class="i20">${svg('trash')}</span></button>` : ''}</div>`;
}
function wrapUp(T, over, cur) {
  if (T.income == null && !T.tx.length) { $('wrap').hidden = true; return; }
  $('wrap').hidden = false;
  const lines = [];
  if (T.income) {
    const rate = Math.round(T.inv / T.income * 100);
    lines.push(rate >= 20 ? `You put away <b class="mono">${rate}%</b> of your income. That beats the 20% savings rule.`
      : `You put away <b class="mono">${rate}%</b> of your income. <span class="mono">${ils(T.income * .2 - T.inv)}</span> more reaches 20%.`);
  }
  lines.push(over.length
    ? `${esc(over.map(c => c.name).join(', '))} ${cur ? 'is' : 'went'} over by <span class="mono">${ils(over.reduce((a, c) => a + T.sums[c.id] - S.budgets[c.id], 0))}</span>.${cur ? '' : ' The next month starts fresh.'}`
    : cur ? 'Every category is on budget so far. Great discipline.' : 'Every category stayed on budget. Great discipline.');
  if (T.income != null && T.left > 0) lines.push(`<span class="mono">${ils(T.left)}</span> is still free. Move it to investments, or keep it as a buffer.`);
  $('wrap').innerHTML = `<div class="row16 mb16"><span class="ico b48" style="background:var(--acc5);color:var(--acc)"><span class="i24">${svg(over.length ? 'flag' : 'star')}</span></span>
    <div><h2 class="s20 w6">${esc(monthShort(view))} ${cur ? 'so far' : 'wrap-up'}</h2><p class="s13 t3">How the month ${cur ? 'is going' : 'went'}</p></div></div>
    <ul class="wl">${lines.map(l => `<li><span class="i20">${svg('check')}</span><span>${l}</span></li>`).join('')}</ul>`;
}

// ---------- sheets ----------
const SHEETS = ['addSheet', 'incSheet', 'catSheet', 'setSheet'];
// freeze the page behind an open sheet (iOS ignores overflow:hidden alone, so pin the body)
let lockedY = null;
function freeze() {
  if (lockedY !== null) return;
  lockedY = window.scrollY;
  document.documentElement.classList.add('locked');
  Object.assign(document.body.style, {position:'fixed', top:`-${lockedY}px`, left:'0', right:'0'});
}
function unfreeze() {
  if (lockedY === null) return;
  document.documentElement.classList.remove('locked');
  Object.assign(document.body.style, {position:'', top:'', left:'', right:''});
  window.scrollTo(0, lockedY); lockedY = null;
}
function openSheet(id) {
  SHEETS.forEach(s => { $(s).classList.toggle('show', s === id); $(s).style.transform = ''; });
  $(id).scrollTop = 0; $('scrim').classList.add('show'); freeze();
}
function closeSheets() {
  SHEETS.forEach(s => { $(s).classList.remove('show'); $(s).style.transform = ''; });
  $('scrim').classList.remove('show'); openCat = null; unfreeze();
}
document.addEventListener('click', e => { if (e.target.closest('.sclose')) closeSheets(); });
$('scrim').addEventListener('touchmove', e => e.preventDefault(), {passive:false});
// swipe down to close: from the header, or anywhere once the sheet is scrolled to the top
SHEETS.forEach(id => {
  const el = $(id); let y0 = null, dy = 0;
  el.addEventListener('touchstart', e => {
    const onHead = e.target.closest('.shead');
    y0 = (onHead || el.scrollTop <= 0) && !e.target.closest('input') ? e.touches[0].clientY : null; dy = 0;
  }, {passive:true});
  el.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) { el.classList.remove('drag'); el.style.transform = ''; return; }
    e.preventDefault(); el.classList.add('drag'); el.style.transform = `translateY(${dy}px)`;
  }, {passive:false});
  el.addEventListener('touchend', () => {
    if (y0 === null) return;
    el.classList.remove('drag');
    if (dy > 96) closeSheets(); else el.style.transform = '';
    y0 = null; dy = 0;
  });
});
function toast(msg, undo) {
  $('toastMsg').textContent = msg; toast.undo = undo; $('undo').hidden = !undo;
  $('toast').classList.add('show'); clearTimeout(toast.t);
  toast.t = setTimeout(() => $('toast').classList.remove('show'), 4000);
}

// add expense
function chips() {
  $('chips').innerHTML = CATS.map(c => `<button type="button" class="chip tap${c.id === pick ? ' on' : ''}" data-pick="${c.id}"><span class="i16">${svg(c.id)}</span>${esc(c.name)}</button>`).join('');
  const seen = new Set();
  const recent = [...S.tx].filter(t => t.cat === pick).sort((a, b) => b.date.localeCompare(a.date))
    .filter(t => { const k = t.note + '|' + t.amt; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3);
  $('quick').innerHTML = recent.length ? `<p class="lbl">Repeat a recent one</p><div class="qrow mb24">${recent.map(t => `<button type="button" class="btn2 sm" data-q="${t.id}">${esc(t.note || cat(t.cat).name)} · <span class="mono">${ils(t.amt)}</span></button>`).join('')}</div>` : '';
}
function resetAdd() {
  $('amt').value = ''; $('note').value = ''; $('addErr').textContent = '';
  $('date').value = view === curYM() ? todayStr() : `${view}-${pad2(daysIn(view))}`;
  $('addForm').hidden = false; $('addDone').hidden = true; chips();
}
$('addBtn').onclick = () => { resetAdd(); openSheet('addSheet'); setTimeout(() => $('amt').focus(), 320); };
$('chips').onclick = e => { const b = e.target.closest('[data-pick]'); if (b) { pick = b.dataset.pick; chips(); } };
$('quick').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const t = S.tx.find(x => x.id === +b.dataset.q); $('amt').value = t.amt; $('note').value = t.note; $('addErr').textContent = ''; };
$('addSheet').onsubmit = async e => {
  e.preventDefault(); if ($('addForm').hidden) return;
  const a = num($('amt').value), ds = /^\d{4}-\d{2}-\d{2}$/.test($('date').value) ? $('date').value : todayStr();
  if (!(a > 0)) { $('addErr').textContent = 'Add an amount first. Even ₪1 counts.'; $('amt').focus(); return; }
  const t = {id:Date.now(), cat:pick, amt:Math.round(a * 100) / 100, note:$('note').value.trim(), date:ds};
  S.tx.push(t); view = ds.slice(0, 7); render(); save(); celebrate(t);
};
function celebrate(t) {
  const c = cat(t.cat), T = totals(t.date.slice(0, 7)), s = T.sums[t.cat], b = S.budgets[t.cat], over = s > b && !c.saving;
  const msg = c.saving ? `Future you says thanks. ${ils(s)} invested this month.`
    : !over ? `${ils(b - s)} left for ${c.name}. Nice pacing.`
    : T.income != null && T.left >= 0 ? `${c.name} is ${ils(s - b)} over, but you still have ${ils(T.left)} free this month.`
    : `${c.name} is ${ils(s - b)} over. Worth a look before next month.`;
  const sp = Array.from({length:8}, (_, i) => { const a = i / 8 * Math.PI * 2; return `<span class="spark" style="--x:${Math.round(Math.cos(a) * 56)}px;--y:${Math.round(Math.sin(a) * 56)}px"></span>`; }).join('');
  $('addDone').innerHTML = `<div class="done"><div class="burst">${sp}<div class="badge pop" style="${over ? 'background:var(--acc5);color:var(--acc)' : 'background:color-mix(in srgb,var(--good) 12%,transparent);color:var(--good)'}"><span class="i48">${svg('check')}</span></div></div>
    <h3 class="s20 w6">${ils(t.amt)} logged</h3><p class="t2 mt8" style="max-width:280px">${esc(msg)}</p></div>
    <div class="grid2"><button type="button" class="btn2" id="again">Add another</button><button type="button" class="btn1" id="done">Done</button></div>
    <button type="button" class="full s13 t3 mt8" style="min-height:44px" id="undoAdd">Undo</button>`;
  $('addForm').hidden = true; $('addDone').hidden = false;
  $('again').onclick = resetAdd; $('done').onclick = closeSheets;
  $('undoAdd').onclick = () => { S.tx = S.tx.filter(x => x.id !== t.id); render(); save(); closeSheets(); };
}

// income
function openIncome() { $('incTitle').textContent = `Net income, ${monthLong(view)}`; $('incIn').value = S.income[view] ?? ''; openSheet('incSheet'); setTimeout(() => $('incIn').focus(), 320); }
$('incSheet').onsubmit = e => {
  e.preventDefault(); const v = num($('incIn').value);
  if ($('incIn').value.trim() === '') delete S.income[view]; else if (v >= 0) S.income[view] = v; else return;
  closeSheets(); render(); save();
};

// category detail
function fillCat() {
  const c = cat(openCat), list = monthTx(view).filter(t => t.cat === openCat).sort((a, b) => b.date.localeCompare(a.date));
  const sum = list.reduce((a, t) => a + t.amt, 0);
  $('catHead').innerHTML = `${ico(c, 'b48')}<div><h3 class="s20 w6">${esc(c.name)}</h3><p class="s13 t3"><span class="mono">${ils(sum)}</span> in ${esc(monthShort(view))} · ${list.length} ${list.length === 1 ? 'expense' : 'expenses'}</p></div>`;
  $('catTx').innerHTML = list.length ? list.map(t => txRow(t, true)).join('') : empty('Nothing here yet', 'Expenses you add to this category show up here.');
}
$('cats').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; openCat = b.dataset.cat; $('bud').value = S.budgets[openCat]; fillCat(); openSheet('catSheet'); };
let budT;
$('bud').oninput = () => { const v = num($('bud').value); if (v >= 0 && openCat) { S.budgets[openCat] = v; render(); clearTimeout(budT); budT = setTimeout(save, 400); } };
$('catTx').onclick = e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const id = +b.dataset.del, t = S.tx.find(x => x.id === id);
  S.tx = S.tx.filter(x => x.id !== id); render(); save();
  toast(`Deleted ${t.note || 'expense'}`, () => { S.tx.push(t); render(); save(); });
};
$('undo').onclick = () => { const u = toast.undo; toast.undo = null; $('toast').classList.remove('show'); if (u && S) u(); };

// hero + list actions
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || !S) return;
  if (a.dataset.act === 'income') openIncome();
  if (a.dataset.act === 'all') { showAll = !showAll; render(); }
});
$('prevM').onclick = () => { view = shiftYM(view, -1); showAll = false; render(); };
$('nextM').onclick = () => { if (view < curYM()) { view = shiftYM(view, 1); showAll = false; render(); } };
$('scrim').onclick = closeSheets;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheets(); });

// ---------- settings ----------
const SET_PANES = ['setHome', 'setExport', 'setImport', 'setErase'];
const pane = id => SET_PANES.forEach(p => { $(p).hidden = p !== id; });
$('setBtn').onclick = () => { $('setBudgets').innerHTML = budgetRows('st'); pane('setHome'); openSheet('setSheet'); };
let setT;
$('setBudgets').oninput = e => { const i = e.target.closest('[data-b]'); if (!i) return; const v = num(i.value); if (v >= 0) { S.budgets[i.dataset.b] = v; render(); clearTimeout(setT); setT = setTimeout(save, 400); } };
$('setSheet').addEventListener('click', e => { if (e.target.closest('[data-back]')) pane('setHome'); });

// export: step 1 encrypts, step 2 shares on a fresh tap (Web Share needs user activation)
let backupFile = null;
$('sExport').onclick = () => { $('pp1').value = ''; $('pp2').value = ''; $('expErr').textContent = ''; backupFile = null; $('expStep1').hidden = false; $('expStep2').hidden = true; pane('setExport'); };
$('setExport').onsubmit = async e => {
  e.preventDefault(); if (backupFile) return;
  const p1 = $('pp1').value, p2 = $('pp2').value;
  if (p1.length < 12) return void ($('expErr').textContent = 'Use at least 12 characters.');
  if (p1 !== p2) return void ($('expErr').textContent = 'Passphrases do not match.');
  $('expErr').textContent = 'Encrypting…';
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(p1, salt, ITER);
  const box = await seal(key, S);
  const out = JSON.stringify({app:'budget', v:1, created:new Date().toISOString(), kdf:'PBKDF2-SHA256', iter:ITER, salt:b64(salt), ...box});
  backupFile = new File([out], `budget-backup-${todayStr()}.json`, {type:'application/json'});
  $('pp1').value = ''; $('pp2').value = ''; $('expErr').textContent = '';
  $('expStep1').hidden = true; $('expStep2').hidden = false;
};
$('expSave').onclick = async () => {
  if (!backupFile) return;
  try {
    if (navigator.canShare && navigator.canShare({files:[backupFile]})) await navigator.share({files:[backupFile], title:'Budget backup'});
    else { const u = URL.createObjectURL(backupFile); const a = $('dl'); a.href = u; a.download = backupFile.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    backupFile = null; pane('setHome'); toast('Backup saved. Keep the passphrase safe.');
  } catch (err) { if (!err || err.name !== 'AbortError') $('expErr').textContent = 'Could not save the file. Try again.'; }
};

// import
let pendingImport = null, importData = null;
$('sImport').onclick = () => { $('file').value = ''; $('file').click(); };
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== 'budget' || !j.salt || !j.ct) throw 0;
    pendingImport = j;
    $('impInfo').textContent = `Backup made on ${new Date(j.created).toLocaleString('en-US', {dateStyle:'medium', timeStyle:'short'})}.`;
    $('ipp').value = ''; $('impErr').textContent = ''; $('impStep1').hidden = false; $('impStep2').hidden = true;
    pane('setImport');
  } catch { toast('That file is not a Budget backup.'); }
};
$('setImport').onsubmit = async e => {
  e.preventDefault(); if (!pendingImport || $('impStep1').hidden) return;
  $('impErr').textContent = 'Decrypting…';
  try {
    const key = await deriveKey($('ipp').value, unb64(pendingImport.salt), pendingImport.iter);
    importData = await unseal(key, pendingImport);
    if (!importData || !Array.isArray(importData.tx)) throw 0;
    $('ipp').value = '';
    $('impSummary').textContent = `The backup has ${importData.tx.length} expenses and ${Object.keys(importData.income || {}).length} months of income. Restoring replaces everything currently on this phone.`;
    $('impStep1').hidden = true; $('impStep2').hidden = false;
  } catch { $('impErr').textContent = 'Wrong passphrase, or the file is damaged.'; }
};
$('impReplace').onclick = async () => {
  if (!importData) return;
  S = {...fresh(), ...importData, setupDone:true}; importData = null; pendingImport = null;
  await save(); closeSheets(); view = curYM(); render(); toast('Backup restored');
};

// erase
$('sErase').onclick = () => { $('eraseIn').value = ''; $('eraseGo').disabled = true; pane('setErase'); };
$('eraseIn').oninput = () => { $('eraseGo').disabled = $('eraseIn').value.trim().toUpperCase() !== 'ERASE'; };
$('setErase').onsubmit = async e => { e.preventDefault(); if ($('eraseGo').disabled) return; S = null; await dbClear(); location.reload(); };

// ---------- boot ----------
$('pad').onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  const k = b.dataset.k;
  if (k === 'del') pinBuf = pinBuf.slice(0, -1);
  else if (pinBuf.length < PIN_LEN) pinBuf += k;
  $('pinErr').textContent = ''; drawDots();
  if (pinBuf.length === PIN_LEN) { const p = pinBuf; setTimeout(() => onPin(p).catch(() => pinFail('Something went wrong. Try again.')), 120); }
};
$('startBtn').onclick = async () => { S = fresh(); await save(); openSetup(); };
$('ver').textContent = VERSION;

async function boot() {
  paintIcons(document); buildPad();
  if (!window.crypto || !crypto.subtle || !window.indexedDB) {
    document.body.innerHTML = '<p style="padding:24px">This browser cannot store encrypted data. Open the app in Safari on iOS 16 or later.</p>'; return;
  }
  navigator.storage?.persist?.().catch(() => {});
  const st = await dbGet('state');
  if (st) { S = st; S.setupDone ? showMain() : openSetup(); }
  else if (await dbGet('vault')) migrateScreen();
  else { $('installHint').hidden = standalone(); show('welcome'); }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
})();
