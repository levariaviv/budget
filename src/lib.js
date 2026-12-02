import { Utensils, Fuel, Motorbike, Sparkles, House, Umbrella, TrendingUp } from 'lucide-react';

export const VERSION = '2.1.1';
export const ITER = 600000; // PBKDF2-SHA256 rounds (OWASP 2023 guidance)

export const CATS = [
  { id: 'eat', name: 'Eating out', color: '#ea580c', Icon: Utensils, eg: 'Shawarma with Dan' },
  { id: 'gas', name: 'Gas', color: '#ca8a04', Icon: Fuel, eg: 'Full tank' },
  { id: 'moto', name: 'Motorcycle insurance', color: '#0e9384', Icon: Motorbike, eg: 'Monthly payment' },
  { id: 'fun', name: 'Enjoying', color: '#c11574', Icon: Sparkles, eg: 'Concert tickets' },
  { id: 'home', name: 'House rent + bills', color: '#667085', Icon: House, eg: 'Electricity bill' },
  { id: 'extra', name: 'Unexpected', color: '#7a5af8', Icon: Umbrella, eg: 'Physiotherapy, flight…', noBudget: true },
  { id: 'inv', name: 'Investments', color: '#2557e8', Icon: TrendingUp, saving: true, hint: 'Set aside, not spent' },
];
export const cat = id => CATS.find(c => c.id === id);
export const BUDGETED = CATS.filter(c => !c.noBudget); // Unexpected is tracked only: you can't plan for it
export const budgetOf = (S, c) => c.noBudget ? 0 : S.budgets[c.id] ?? 0;
export const isOver = (S, T, c) => !c.noBudget && T.sums[c.id] > budgetOf(S, c);
export const DEFAULT_BUDGETS = { eat: 1200, gas: 600, moto: 350, fun: 1000, home: 6800, inv: 4000 };
export const fresh = () => ({ v: 1, setupDone: false, budgets: { ...DEFAULT_BUDGETS }, income: {}, tx: [] });
// older data (and backups) lack newer categories: give them the default budget
export const upgrade = st => ({ ...st, budgets: { ...DEFAULT_BUDGETS, ...st.budgets } });

// ---------- format / dates ----------
export const ils = n => (n < 0 ? '−' : '') + '₪' + Math.round(Math.abs(n)).toLocaleString('en-US');
export const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : NaN; };
const pad2 = n => String(n).padStart(2, '0');
export const ymOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
export const todayStr = () => { const d = new Date(); return `${ymOf(d)}-${pad2(d.getDate())}`; };
export const curYM = () => ymOf(new Date());
const ymDate = ym => new Date(+ym.slice(0, 4), +ym.slice(5) - 1, 1);
export const shiftYM = (ym, k) => { const d = ymDate(ym); d.setMonth(d.getMonth() + k); return ymOf(d); };
export const daysIn = ym => { const d = ymDate(ym); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
export const lastDay = ym => `${ym}-${pad2(daysIn(ym))}`;
export const monthLong = ym => ymDate(ym).toLocaleString('en-US', { month: 'long', year: 'numeric' });
export const monthShort = ym => ymDate(ym).toLocaleString('en-US', { month: 'long' });
export const dayLabel = ds => new Date(ds + 'T12:00').toLocaleString('en-US', { month: 'short', day: 'numeric' });
export const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

export function totals(S, ym) {
  const tx = S.tx.filter(t => t.date.startsWith(ym));
  const sums = Object.fromEntries(CATS.map(c => [c.id, tx.filter(t => t.cat === c.id).reduce((a, t) => a + t.amt, 0)]));
  const spent = CATS.filter(c => !c.saving).reduce((a, c) => a + sums[c.id], 0);
  const income = S.income[ym];
  return { tx, sums, spent, inv: sums.inv, income, left: (income ?? 0) - spent - sums.inv };
}

// ---------- crypto (backups + migrating the old PIN store) ----------
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function deriveKey(secret, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function unseal(key, box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

// ---------- IndexedDB (same db/store/key as v1, so existing data carries over) ----------
let dbp;
const db = () => dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open('budget', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('kv', mode); const r = fn(tx.objectStore('kv'));
    tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error);
  });
}
export const dbGet = k => idb('readonly', s => s.get(k));
export const dbPut = (k, v) => idb('readwrite', s => s.put(v, k));
export const dbDel = (...ks) => idb('readwrite', s => ks.forEach(k => s.delete(k)));
export const dbClear = () => idb('readwrite', s => s.clear());
