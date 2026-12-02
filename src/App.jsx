import { useCallback, useEffect, useRef, useState } from 'react';
import { curYM, shiftYM, totals, fresh, upgrade, standalone, dbGet, dbPut, dbDel, dbClear } from './lib';
import { Scrim, Toast } from './ui';
import { Header, Hero, Split, Categories, Expenses, WrapUp, Dock } from './Home';
import { AddSheet, IncomeSheet, CatSheet, SettingsSheet } from './Sheets';
import { Welcome, Migrate, Setup } from './Screens';

export default function App() {
  const [phase, setPhase] = useState('loading');
  const [S, setS] = useState(null);
  const [view, setViewYM] = useState(curYM());
  const [sheet, setSheet] = useState(null);
  const [catId, setCatId] = useState(null);
  const [toastS, setToastS] = useState({ show: false, msg: '', undo: null });
  const saving = useRef(Promise.resolve());
  const toastT = useRef(0);

  const toast = useCallback((msg, undo = null) => {
    setToastS({ show: true, msg, undo }); clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToastS(t => ({ ...t, show: false })), 4000);
  }, []);
  const persist = useCallback(next => {
    saving.current = saving.current.then(() => dbPut('state', next)).catch(() => toast('Could not save. Storage may be full.'));
    return saving.current;
  }, [toast]);
  // every change goes through here: new object, saved in order
  const update = useCallback(fn => setS(fn), []);
  useEffect(() => { if (S) persist(S); }, [S, persist]);

  useEffect(() => {
    (async () => {
      navigator.storage?.persist?.().catch(() => {});
      const raw = await dbGet('state'), st = raw && upgrade(raw);
      if (st) { setS(st); setPhase(st.setupDone ? 'main' : 'setup'); }
      else if (await dbGet('vault')) setPhase('migrate');
      else setPhase('welcome');
    })();
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [phase]);

  const close = useCallback(() => { setSheet(null); setCatId(null); }, []);
  const setBudget = (id, v) => update(s => ({ ...s, budgets: { ...s.budgets, [id]: v } }));

  if (phase === 'loading') return null;
  if (phase === 'welcome') return <Welcome onStart={() => { setS(fresh()); setPhase('setup'); }} />;
  if (phase === 'migrate') return <Migrate onDone={async old => {
    const data = upgrade(old);
    await dbPut('state', data); await dbDel('vault', 'lock');
    setS(data); setPhase(data.setupDone ? 'main' : 'setup'); toast('Done. Budget opens without a PIN from now on.');
  }} />;
  if (phase === 'setup') return <Setup S={S} onDone={(budgets, inc) => {
    update(s => ({ ...s, budgets, setupDone: true, income: inc == null ? s.income : { ...s.income, [curYM()]: inc } }));
    setPhase('main');
  }} />;

  const T = totals(S, view);
  return (
    <>
      <section id="main" className="min-h-svh px-6 pt-[calc(16px+env(safe-area-inset-top))] pb-[calc(128px+env(safe-area-inset-bottom))]">
        <Header view={view} setView={k => { const n = shiftYM(view, k); if (n <= curYM()) setViewYM(n); }} onSettings={() => setSheet('set')} />
        {!standalone() && <div className="rounded-2xl p-4 border bg-acc5 border-acc10 mb-4" id="installBanner">
          <p className="text-s13 text-ink2"><b className="font-semibold">Not installed yet.</b> Tap Share, then Add to Home Screen. Safari can delete website data after 7 days without use.</p>
        </div>}
        <section className="relative">
          <div className="glow" />
          <div className="card relative p-6" id="hero"><Hero T={T} view={view} onIncome={() => setSheet('inc')} /></div>
        </section>
        <Split S={S} T={T} view={view} setMode={m => update(s => ({ ...s, splitMode: m }))} />
        <Categories S={S} T={T} onOpen={id => { setCatId(id); setSheet('cat'); }} />
        <Expenses key={view} T={T} view={view} />
        <WrapUp S={S} T={T} view={view} />
        <p className="text-s13 text-ink3 text-center mt-6">Stored only on this device.</p>
      </section>
      <Dock onAdd={() => setSheet('add')} />
      <Scrim show={!!sheet} onClose={close} />

      <AddSheet show={sheet === 'add'} S={S} view={view} onClose={close}
        onAdd={t => { const next = { ...S, tx: [...S.tx, t] }; setS(next); setViewYM(t.date.slice(0, 7)); return next; }}
        onUndo={id => update(s => ({ ...s, tx: s.tx.filter(x => x.id !== id) }))} />
      <IncomeSheet show={sheet === 'inc'} S={S} view={view} onClose={close} onSave={v => {
        update(s => { const income = { ...s.income }; if (v == null) delete income[view]; else income[view] = v; return { ...s, income }; });
        close();
      }} />
      <CatSheet show={sheet === 'cat'} S={S} view={view} catId={catId} onClose={close} onBudget={setBudget}
        onDelete={t => {
          update(s => ({ ...s, tx: s.tx.filter(x => x.id !== t.id) }));
          toast(`Deleted ${t.note || 'expense'}`, () => update(s => ({ ...s, tx: [...s.tx, t] })));
        }} />
      <SettingsSheet show={sheet === 'set'} S={S} onClose={close} onBudget={setBudget} toast={toast}
        onRestore={data => { setS(upgrade(data)); close(); setViewYM(curYM()); toast('Backup restored'); }}
        onErase={async () => { await dbClear(); location.reload(); }} />
      <Toast toast={toastS} onUndo={() => { const u = toastS.undo; setToastS(t => ({ ...t, show: false, undo: null })); u?.(); }} />
    </>
  );
}
