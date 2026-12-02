import { useEffect, useRef, useState } from 'react';
import { Check, Download, Upload, Trash2, Share } from 'lucide-react';
import { CATS, BUDGETED, cat, ils, num, todayStr, curYM, lastDay, monthLong, monthShort, totals, deriveKey, seal, unseal, b64, unb64, ITER, VERSION, fresh } from './lib';
import { Sheet, CatIcon, Empty } from './ui';
import { TxRow } from './Home';

const H3 = ({ className = '', children }) => <h3 className={`text-s20 font-semibold ${className}`}>{children}</h3>;
const Err = ({ children, className = '' }) => <p className={`text-s13 text-red min-h-6 ${className}`}>{children}</p>;
const focusSoon = ref => setTimeout(() => ref.current?.focus(), 320);

export function BudgetRows({ S, onChange, prefix }) {
  return BUDGETED.map(c => (
    <label key={c.id} htmlFor={`${prefix}-${c.id}`} className="grid grid-cols-[40px_minmax(0,1fr)_112px] gap-3 items-center">
      <CatIcon c={c} /><span>{c.name}</span>
      <input id={`${prefix}-${c.id}`} className="field mono text-right" inputMode="decimal" defaultValue={S.budgets[c.id]}
        onChange={e => { const v = num(e.target.value); if (v >= 0) onChange(c.id, v); }} />
    </label>
  ));
}

// ---------- add expense (peak moment: check pop + sparkles + personal line) ----------
export function AddSheet({ show, S, view, onClose, onAdd, onUndo }) {
  const [pick, setPick] = useState('eat');
  const [f, setF] = useState({ amt: '', note: '', date: '' });
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const amtRef = useRef(null);
  const reset = () => { setF({ amt: '', note: '', date: view === curYM() ? todayStr() : lastDay(view) }); setErr(''); setDone(null); };
  useEffect(() => { if (show) { reset(); focusSoon(amtRef); } }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = new Set();
  const recent = [...S.tx].filter(t => t.cat === pick).sort((a, b) => b.date.localeCompare(a.date))
    .filter(t => { const k = t.note + '|' + t.amt; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3);

  const submit = e => {
    e.preventDefault(); if (done) return;
    const a = num(f.amt), ds = /^\d{4}-\d{2}-\d{2}$/.test(f.date) ? f.date : todayStr();
    if (!(a > 0)) { setErr('Add an amount first. Even ₪1 counts.'); amtRef.current?.focus(); return; }
    const t = { id: Date.now(), cat: pick, amt: Math.round(a * 100) / 100, note: f.note.trim(), date: ds };
    const next = onAdd(t);
    const c = cat(t.cat), T = totals(next, ds.slice(0, 7)), s = T.sums[t.cat], b = next.budgets[t.cat], over = s > b && !c.saving && !c.noBudget;
    const msg = c.saving ? `Future you says thanks. ${ils(s)} invested this month.`
      : c.noBudget ? `${ils(s)} on unexpected costs this month.${T.income == null ? '' : T.left >= 0 ? ` You still have ${ils(T.left)} free.` : ` You are ${ils(-T.left)} over your income.`}`
      : !over ? `${ils(b - s)} left for ${c.name}. Nice pacing.`
      : T.income != null && T.left >= 0 ? `${c.name} is ${ils(s - b)} over, but you still have ${ils(T.left)} free this month.`
      : `${c.name} is ${ils(s - b)} over. Worth a look before next month.`;
    setDone({ t, msg, over });
  };

  return (
    <Sheet as="form" id="addSheet" show={show} onClose={onClose} onSubmit={submit}>
      {!done ? (
        <div>
          <H3 className="mb-6">New expense</H3>
          <div className="flex items-center gap-2 pb-2 border-b-2 border-acc">
            <span className="mono text-s40 text-ink3">₪</span>
            <input ref={amtRef} id="amt" className="mono w-full text-s40" inputMode="decimal" placeholder="0" autoComplete="off" aria-label="Amount"
              value={f.amt} onChange={e => { setF({ ...f, amt: e.target.value }); setErr(''); }} />
          </div>
          <Err>{err}</Err>
          <p className="lbl">Category</p>
          <div className="flex flex-wrap gap-2 mb-6" id="chips">
            {CATS.map(c => (
              <button key={c.id} type="button" data-pick={c.id} onClick={() => setPick(c.id)}
                className={`tap flex items-center gap-2 min-h-11 px-4 rounded-3xl border text-s13 font-semibold ${c.id === pick ? 'bg-acc border-acc text-white shadow-hi' : 'bg-surface border-line'}`}>
                <c.Icon size={16} />{c.name}
              </button>
            ))}
          </div>
          {recent.length > 0 && <>
            <p className="lbl">Repeat a recent one</p>
            <div className="flex flex-wrap gap-2 mb-6">
              {recent.map(t => <button key={t.id} type="button" className="btn2 sm" onClick={() => { setF({ ...f, amt: String(t.amt), note: t.note }); setErr(''); }}>
                {t.note || cat(t.cat).name} · <span className="mono">{ils(t.amt)}</span></button>)}
            </div>
          </>}
          <div className="grid grid-cols-[minmax(0,1fr)_152px] gap-2 mb-6">
            <div><label className="lbl" htmlFor="note">Note</label><input id="note" className="field" placeholder={cat(pick).eg} maxLength={40} autoComplete="off" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></div>
            <div><label className="lbl" htmlFor="date">Date</label><input id="date" className="field flex items-center" type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></div>
          </div>
          <button className="btn1 w-full">Add expense</button>
        </div>
      ) : (
        <div id="addDone">
          <div className="flex flex-col items-center text-center py-6">
            <div className="relative size-24 mb-6">
              {Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return <span key={i} className="spark" style={{ '--x': `${Math.round(Math.cos(a) * 56)}px`, '--y': `${Math.round(Math.sin(a) * 56)}px` }} />; })}
              <div className="pop size-24 rounded-full grid place-items-center" style={done.over ? { background: 'var(--color-acc5)', color: 'var(--acc)' } : { background: 'color-mix(in srgb,var(--good) 12%,transparent)', color: 'var(--good)' }}>
                <Check size={48} />
              </div>
            </div>
            <H3>{ils(done.t.amt)} logged</H3>
            <p className="text-ink2 mt-2 max-w-[280px]">{done.msg}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn2" onClick={() => { reset(); focusSoon(amtRef); }}>Add another</button>
            <button type="button" className="btn1" onClick={onClose}>Done</button>
          </div>
          <button type="button" className="w-full text-s13 text-ink3 mt-2 min-h-11" onClick={() => { onUndo(done.t.id); onClose(); }}>Undo</button>
        </div>
      )}
    </Sheet>
  );
}

export function IncomeSheet({ show, S, view, onClose, onSave }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (show) { setV(S.income[view] ?? ''); focusSoon(ref); } }, [show]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = e => {
    e.preventDefault();
    if (String(v).trim() === '') return onSave(null);
    const n = num(v); if (n >= 0) onSave(n);
  };
  return (
    <Sheet as="form" id="incSheet" show={show} onClose={onClose} onSubmit={submit}>
      <H3 className="mb-6">Net income, {monthLong(view)}</H3>
      <div className="flex items-center gap-2 pb-2 border-b-2 border-acc">
        <span className="mono text-s40 text-ink3">₪</span>
        <input ref={ref} id="incIn" className="mono w-full text-s40" inputMode="decimal" autoComplete="off" aria-label="Net income" value={v} onChange={e => setV(e.target.value)} />
      </div>
      <p className="text-s13 text-ink3 mt-4 mb-6">What reached your account after tax and pension: salary plus anything else that came in.</p>
      <button className="btn1 w-full">Save</button>
    </Sheet>
  );
}

export function CatSheet({ show, S, view, catId, onClose, onBudget, onDelete }) {
  const c = catId && cat(catId);
  const list = c ? S.tx.filter(t => t.date.startsWith(view) && t.cat === catId).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const sum = list.reduce((a, t) => a + t.amt, 0);
  return (
    <Sheet id="catSheet" show={show} onClose={onClose}>
      {c && <>
        <div className="flex items-center gap-4 mb-6">
          <CatIcon c={c} big />
          <div><H3>{c.name}</H3><p className="text-s13 text-ink3"><span className="mono">{ils(sum)}</span> in {monthShort(view)} · {list.length} {list.length === 1 ? 'expense' : 'expenses'}</p></div>
        </div>
        {c.noBudget
          ? <p className="text-s13 text-ink2 mb-6">No budget for this one, since you can't plan for it. It still counts in what you spent and in what's left this month.</p>
          : <>
            <label className="lbl" htmlFor="bud">Monthly budget (₪)</label>
            <input key={`${catId}-${show}`} id="bud" className="field mono mb-6" inputMode="decimal" defaultValue={S.budgets[catId]}
              onChange={e => { const v = num(e.target.value); if (v >= 0) onBudget(catId, v); }} />
          </>}
        <div id="catTx">{list.length ? list.map(t => <TxRow key={t.id} t={t} onDelete={onDelete} />) : <Empty title="Nothing here yet" text="Expenses you add to this category show up here." />}</div>
      </>}
    </Sheet>
  );
}

// ---------- settings ----------
const Li = ({ Icon, children, danger, ...p }) => (
  <button className={`flex items-center gap-4 w-full min-h-14 px-6 text-left [&+&]:border-t [&+&]:border-line ${danger ? 'text-red' : ''}`} {...p}>
    <Icon size={20} className={danger ? '' : 'text-acc'} /><span>{children}</span>
  </button>
);
const Note = ({ warn, children }) => <div className={`rounded-2xl p-4 border mb-6 ${warn ? 'bg-red5 border-red10' : 'bg-acc5 border-acc10'}`}>{children}</div>;

export function SettingsSheet({ show, S, onClose, onBudget, onRestore, onErase, toast }) {
  const [pane, setPane] = useState('home');
  const [x, setX] = useState({});           // pane-local form state
  const [opened, setOpened] = useState(0);  // remounts budget inputs with fresh values on each open
  const fileRef = useRef(null);
  useEffect(() => { if (show) { setPane('home'); setOpened(n => n + 1); } }, [show]);
  const go = (p, init = {}) => { setX(init); setPane(p); };
  const back = <button type="button" className="btn2" onClick={() => setPane('home')}>Cancel</button>;

  const encrypt = async e => {
    e.preventDefault(); if (x.file) return;
    if ((x.p1 || '').length < 12) return setX({ ...x, err: 'Use at least 12 characters.' });
    if (x.p1 !== x.p2) return setX({ ...x, err: 'Passphrases do not match.' });
    setX({ ...x, err: 'Encrypting…' });
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const box = await seal(await deriveKey(x.p1, salt, ITER), S);
    const out = JSON.stringify({ app: 'budget', v: 1, created: new Date().toISOString(), kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), ...box });
    setX({ file: new File([out], `budget-backup-${todayStr()}.json`, { type: 'application/json' }) });
  };
  // separate tap: Web Share needs fresh user activation, which the slow key derivation uses up
  const saveFile = async () => {
    const file = x.file; if (!file) return;
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Budget backup' });
      else { const u = URL.createObjectURL(file); const a = document.createElement('a'); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
      setPane('home'); toast('Backup saved. Keep the passphrase safe.');
    } catch (err) { if (err?.name !== 'AbortError') setX({ ...x, err: 'Could not save the file. Try again.' }); }
  };

  const pickFile = async () => {
    const f = fileRef.current.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'budget' || !j.salt || !j.ct) throw 0;
      go('import', { backup: j, info: `Backup made on ${new Date(j.created).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.` });
    } catch { toast('That file is not a Budget backup.'); }
  };
  const unlock = async e => {
    e.preventDefault(); if (x.data) return;
    setX({ ...x, err: 'Decrypting…' });
    try {
      const data = await unseal(await deriveKey(x.ipp || '', unb64(x.backup.salt), x.backup.iter), x.backup);
      if (!data || !Array.isArray(data.tx)) throw 0;
      setX({ ...x, ipp: '', err: '', data, summary: `The backup has ${data.tx.length} expenses and ${Object.keys(data.income || {}).length} months of income. Restoring replaces everything currently on this phone.` });
    } catch { setX({ ...x, err: 'Wrong passphrase, or the file is damaged.' }); }
  };

  return (
    <Sheet id="setSheet" show={show} onClose={onClose}>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={pickFile} />
      {pane === 'home' && <div id="setHome">
        <H3 className="mb-6">Settings</H3>
        <p className="lbl">Monthly budgets (₪)</p>
        <div key={opened} className="flex flex-col gap-2 mb-8"><BudgetRows S={S} prefix="st" onChange={onBudget} /></div>
        <div className="card overflow-hidden">
          <Li Icon={Download} id="sExport" onClick={() => go('export')}>Export encrypted backup</Li>
          <Li Icon={Upload} id="sImport" onClick={() => { fileRef.current.value = ''; fileRef.current.click(); }}>Restore from backup</Li>
          <Li Icon={Trash2} id="sErase" danger onClick={() => go('erase')}>Erase all data</Li>
        </div>
        <p className="text-s13 text-ink3 mt-6">Your data lives only in this app on this device, protected by your iPhone's lock and encryption. Deleting the app deletes the data, so export a backup now and then.</p>
        <p className="text-s13 text-ink3 mt-2">Version <span id="ver">{VERSION}</span></p>
      </div>}

      {pane === 'export' && <form id="setExport" noValidate onSubmit={encrypt}>
        <H3>Encrypted backup</H3>
        <p className="text-s13 text-ink2 mt-2 mb-6">Pick a passphrase of 12 characters or more. You will need it to restore, and it cannot be recovered.</p>
        {!x.file ? <>
          <label className="lbl" htmlFor="pp1">Passphrase</label>
          <input id="pp1" className="field mb-4" type="password" autoComplete="new-password" value={x.p1 || ''} onChange={e => setX({ ...x, p1: e.target.value, err: '' })} />
          <label className="lbl" htmlFor="pp2">Repeat passphrase</label>
          <input id="pp2" className="field" type="password" autoComplete="new-password" value={x.p2 || ''} onChange={e => setX({ ...x, p2: e.target.value, err: '' })} />
          <Err className="mt-2">{x.err}</Err>
          <div className="grid grid-cols-2 gap-2">{back}<button className="btn1">Encrypt</button></div>
        </> : <>
          <Note><p className="text-s13 text-ink2">Backup is encrypted and ready. Save it to Files or iCloud Drive.</p></Note>
          <Err>{x.err}</Err>
          <button type="button" className="btn1 w-full" id="expSave" onClick={saveFile}><Share size={20} />Save backup file</button>
        </>}
      </form>}

      {pane === 'import' && <form id="setImport" noValidate onSubmit={unlock}>
        <H3>Restore from backup</H3>
        <p className="text-s13 text-ink2 mt-2 mb-6">{x.info}</p>
        {!x.data ? <>
          <label className="lbl" htmlFor="ipp">Backup passphrase</label>
          <input id="ipp" className="field" type="password" autoComplete="current-password" value={x.ipp || ''} onChange={e => setX({ ...x, ipp: e.target.value, err: '' })} />
          <Err className="mt-2">{x.err}</Err>
          <div className="grid grid-cols-2 gap-2">{back}<button className="btn1" id="impGo">Unlock backup</button></div>
        </> : <>
          <Note warn><p className="text-s13">{x.summary}</p></Note>
          <div className="grid grid-cols-2 gap-2">{back}<button type="button" className="btn1" id="impReplace" onClick={() => onRestore({ ...fresh(), ...x.data, setupDone: true })}>Replace</button></div>
        </>}
      </form>}

      {pane === 'erase' && <form id="setErase" noValidate onSubmit={e => { e.preventDefault(); if ((x.t || '').trim().toUpperCase() === 'ERASE') onErase(); }}>
        <H3 className="text-red">Erase all data</H3>
        <p className="text-s13 text-ink2 mt-2 mb-6">This deletes every expense, income and budget from this device. It cannot be undone. Type <b className="font-semibold">ERASE</b> to confirm.</p>
        <input id="eraseIn" className="field mb-6" autoComplete="off" autoCapitalize="characters" value={x.t || ''} onChange={e => setX({ t: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">{back}<button className="btn1 danger" id="eraseGo" disabled={(x.t || '').trim().toUpperCase() !== 'ERASE'}>Erase</button></div>
      </form>}
    </Sheet>
  );
}
