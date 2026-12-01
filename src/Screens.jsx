import { useState } from 'react';
import { Smartphone, Lock, Download, Share, KeyRound, Delete } from 'lucide-react';
import { num, curYM, deriveKey, unseal, unb64, dbGet, dbClear, standalone } from './lib';
import { BudgetRows } from './Sheets';

const view = 'min-h-svh px-6 pt-[calc(24px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]';
const HeroIco = ({ Icon, size, className = '' }) => (
  <div className={`size-24 rounded-[32px] grid place-items-center bg-acc10 text-acc shadow-[0_16px_32px_-16px_var(--shadow)] ${className}`}><Icon size={size} /></div>
);

export function Welcome({ onStart }) {
  const items = [
    [Smartphone, 'Everything is stored on this device. Nothing is sent to any server.'],
    [Lock, "Protected by your iPhone's own lock and encryption."],
    [Download, 'Make an encrypted backup any time from Settings.'],
  ];
  return (
    <section id="welcome" className={`${view} flex flex-col items-center text-center`}>
      <HeroIco Icon={Smartphone} size={48} />
      <h1 className="text-s20 font-semibold mt-6">Your money, only on this phone</h1>
      <ul className="flex flex-col gap-4 text-left max-w-[360px] mt-6">
        {items.map(([I, t]) => <li key={t} className="flex gap-3 items-start"><I size={20} className="text-acc flex-none mt-0.5" /><span className="text-ink2">{t}</span></li>)}
      </ul>
      {!standalone() && <div className="rounded-2xl p-4 border bg-acc5 border-acc10 text-left mt-6" id="installHint">
        <p className="font-semibold">Add it to your Home Screen first</p>
        <p className="text-s13 text-ink2 mt-1">In Safari tap <Share size={16} className="inline text-acc align-[-3px]" /> Share, then <b className="font-semibold">Add to Home Screen</b>, and open Budget from there. Data saved in a Safari tab stays in Safari and does not move to the Home Screen app.</p>
      </div>}
      <div className="flex-1 min-h-8" />
      <button className="btn1 w-full" id="startBtn" onClick={onStart}>Get started</button>
    </section>
  );
}

// one-time migration from the v1.0 PIN-encrypted store
const PIN_LEN = 6;
export function Migrate({ onDone }) {
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [armed, setArmed] = useState(false);
  const fail = m => { setPin(''); setMsg(m); setShake(s => s + 1); setBusy(false); };
  const tryPin = async p => {
    setBusy(true); setMsg('Opening…');
    const v = await dbGet('vault');
    try { onDone(await unseal(await deriveKey(p, unb64(v.salt), v.iter), v)); }
    catch { fail('Wrong PIN. Try again.'); }
  };
  const press = k => {
    if (busy) return;
    const next = k === 'del' ? pin.slice(0, -1) : pin.length < PIN_LEN ? pin + k : pin;
    setPin(next); setMsg('');
    if (next.length === PIN_LEN) setTimeout(() => tryPin(next), 120);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return (
    <section id="pinView" className={`${view} flex flex-col items-center text-center`}>
      <HeroIco Icon={KeyRound} size={32} className="mt-12" />
      <h1 className="text-s20 font-semibold mt-6">Enter your old PIN</h1>
      <p className="text-s13 text-ink3 mt-1 max-w-[320px]">One last time. Budget no longer uses a PIN, so this moves your data out of the old locked store.</p>
      <div key={shake} className={`flex gap-4 mt-6 ${shake ? 'shake' : ''}`} id="dots">
        {Array.from({ length: PIN_LEN }, (_, i) => <i key={i} className={`size-4 rounded-full border-2 transition-colors ${i < pin.length ? 'bg-acc border-acc' : 'border-ink3'}`} />)}
      </div>
      <p className="text-s13 text-red min-h-6 mt-3">{msg}</p>
      <div className="flex-1 min-h-8" />
      <div className={`grid grid-cols-[repeat(3,72px)] gap-x-8 gap-y-4 justify-center mb-4 ${busy ? 'opacity-40 pointer-events-none' : ''}`} id="pad">
        {keys.map((k, i) => k === '' ? <span key={i} /> : (
          <button key={i} data-k={k} aria-label={k === 'del' ? 'Delete' : undefined} onClick={() => press(k)}
            className={`size-18 rounded-full grid place-items-center text-s20 transition-transform active:scale-95 ${k === 'del' ? '' : 'bg-surface shadow-soft active:bg-acc10'}`}>
            {k === 'del' ? <Delete size={24} /> : k}
          </button>
        ))}
      </div>
      <button className="text-s13 text-ink3 min-h-11" id="pinReset" onClick={async () => { if (!armed) return setArmed(true); await dbClear(); location.reload(); }}>
        {armed ? 'Tap again to erase the old data and start over' : 'Forgot it? Start over'}
      </button>
    </section>
  );
}

export function Setup({ S, onDone }) {
  const [inc, setInc] = useState(S.income[curYM()] ?? '');
  const [budgets, setBudgets] = useState(S.budgets);
  return (
    <section id="setupView" className={view}>
      <h1 className="text-s20 font-semibold pt-4">Set up your month</h1>
      <p className="text-s13 text-ink3 mt-1">You can change all of this later in Settings.</p>
      <label className="lbl mt-6" htmlFor="setupIncome">Net income this month (₪)</label>
      <input id="setupIncome" className="field mono" inputMode="decimal" placeholder="e.g. 18,400" value={inc} onChange={e => setInc(e.target.value)} />
      <p className="text-s13 text-ink3 mt-2">What reached your account after tax and pension.</p>
      <h2 className="font-semibold mt-8">Monthly budgets (₪)</h2>
      <div className="flex flex-col gap-2 mt-4"><BudgetRows S={{ budgets }} prefix="sb" onChange={(id, v) => setBudgets(b => ({ ...b, [id]: v }))} /></div>
      <button className="btn1 w-full mt-8 mb-8" id="setupDone" onClick={() => { const n = num(inc); onDone(budgets, n >= 0 ? n : null); }}>Start</button>
    </section>
  );
}
