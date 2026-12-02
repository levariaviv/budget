import { useState } from 'react';
import { PieChart, Pie, Cell } from 'recharts';
import { ChevronLeft, ChevronRight, SlidersHorizontal, Pencil, Trash2, Check, Flag, Star, Plus } from 'lucide-react';
import { CATS, BUDGETED, budgetOf, isOver, cat, ils, curYM, daysIn, monthLong, monthShort, dayLabel } from './lib';
import { CatIcon, Empty } from './ui';

const Mono = ({ className = '', children }) => <span className={`mono ${className}`}>{children}</span>;
const SecHead = ({ title, children, center }) => (
  <div className={`flex justify-between mt-12 mb-4 ${center ? 'items-center' : 'items-baseline'}`}>
    <h2 className="text-s20 font-semibold">{title}</h2>{children}
  </div>
);

export function Header({ view, setView, onSettings }) {
  const cur = view === curYM(), d = new Date().getDate();
  return (
    <header className="flex items-center justify-between gap-2 pb-6">
      <div className="flex items-center gap-1 min-w-0">
        <button className="iconbtn" aria-label="Previous month" onClick={() => setView(-1)}><ChevronLeft size={20} /></button>
        <div className="min-w-0">
          <h1 className="text-s20 font-semibold whitespace-nowrap">{monthLong(view)}</h1>
          <p className="text-s13 text-ink3">{cur ? `Day ${d} of ${daysIn(view)}` : view < curYM() ? 'Closed month' : 'Upcoming'}</p>
        </div>
        <button className="iconbtn" aria-label="Next month" disabled={view >= curYM()} onClick={() => setView(1)}><ChevronRight size={20} /></button>
      </div>
      <button className="iconbtn bg-surface shadow-soft text-ink" aria-label="Settings" onClick={onSettings}><SlidersHorizontal size={20} /></button>
    </header>
  );
}

export function Hero({ T, view, onIncome }) {
  if (T.income == null) return (
    <>
      <p className="text-s13 text-ink3">{monthShort(view)} net income</p>
      <p className="text-s20 font-semibold mt-2">How much came in this month?</p>
      <p className="text-s13 text-ink2 mt-1">Add it once and the app shows what is left as you spend.</p>
      <button className="btn1 w-full mt-6" onClick={onIncome}>Add net income</button>
      {T.spent + T.inv > 0 && <p className="text-s13 text-ink3 mt-4">So far: <Mono>{ils(T.spent)}</Mono> spent, <Mono>{ils(T.inv)}</Mono> invested.</p>}
    </>
  );
  const base = Math.max(T.income, T.spent + T.inv) || 1;
  return (
    <>
      <p className="text-s13 text-ink3">Left this month</p>
      <p className={`mono text-s40 mt-1 mb-4 ${T.left < 0 ? 'text-red' : ''}`}>{ils(T.left)}</p>
      <div className="bar" role="img" aria-label="Net income split by category">
        {CATS.map(c => <i key={c.id} style={{ width: `${T.sums[c.id] / base * 100}%`, background: c.color }} />)}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-6">
        <button className="tap text-left" onClick={onIncome}>
          <span className="text-s13 text-ink3 flex items-center gap-1">Net income <Pencil size={16} /></span>
          <Mono className="block text-acc">{ils(T.income)}</Mono>
        </button>
        <div><span className="text-s13 text-ink3 block">Spent</span><Mono className="block">{ils(T.spent)}</Mono></div>
        <div><span className="text-s13 text-ink3 block">Invested</span><Mono className="block">{ils(T.inv)}</Mono></div>
      </div>
    </>
  );
}

function SplitRow({ name, color, v, income, red, striped }) {
  const pct = `${Math.round(Math.abs(v) / income * 100)}%`, w = Math.min(Math.abs(v) / income * 100, 100);
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className={`size-3 rounded flex-none ${striped ? 'striped' : ''}`} style={color ? { background: color } : undefined} />
        <span className={`flex-1 min-w-0 truncate ${red ? 'text-red' : ''}`}>{name}</span>
        <Mono className={red ? 'text-red' : ''}>{pct}</Mono>
      </div>
      <div className="flex items-center gap-3 mt-2">
        <span className="track flex-1"><i style={{ width: `${w}%`, background: red ? 'var(--red)' : color || 'var(--color-ink3)' }} /></span>
        <Mono className="text-s13 text-ink3 min-w-16 text-right">{ils(Math.abs(v))}</Mono>
      </div>
    </div>
  );
}

export function Split({ S, T, view, setMode }) {
  if (!(T.income > 0)) return null;
  const mode = S.splitMode || 'plan', inc = T.income;
  const val = c => mode === 'plan' ? budgetOf(S, c) : T.sums[c.id];
  const used = CATS.reduce((a, c) => a + val(c), 0), rest = inc - used, over = rest < 0;
  const living = used - val(CATS.find(c => c.saving));
  const pct = v => `${Math.round(v / inc * 100)}%`;
  const scale = used > inc ? inc / used : 1;
  const slices = [...CATS.map(c => ({ id: c.id, v: val(c) * scale, color: c.color })), { id: 'rest', v: Math.max(rest, 0) }].filter(d => d.v > 0);
  const rows = (mode === 'plan' ? BUDGETED : CATS).slice().sort((a, b) => val(b) - val(a));
  return (
    <>
      <SecHead title="Income split" center>
        <div className="flex gap-1 p-1 rounded-2xl bg-line" role="tablist" id="seg">
          {[['plan', 'Budgeted'], ['spent', 'Spent']].map(([m, label]) => (
            <button key={m} role="tab" data-m={m} aria-selected={mode === m} onClick={() => setMode(m)}
              className={`min-h-11 px-4 rounded-xl text-s13 font-semibold transition-colors ${mode === m ? 'bg-surface text-ink shadow-seg' : 'text-ink2'}`}>{label}</button>
          ))}
        </div>
      </SecHead>
      <div className="card p-6" id="split">
        <p className="text-s13 text-ink3">All categories together{mode === 'plan' ? ', budgeted' : view === curYM() ? ', spent so far' : ', spent'}</p>
        <div className="flex items-center gap-6 mt-4">
          <div className="relative size-32 flex-none" role="img" aria-label={`All categories take ${pct(used)} of net income`}>
            <PieChart width={128} height={128}>
              <Pie data={slices} dataKey="v" nameKey="id" cx="50%" cy="50%" innerRadius={44} outerRadius={64} startAngle={90} endAngle={-270}
                paddingAngle={slices.length > 1 ? 2 : 0} cornerRadius={4} stroke="none" animationDuration={600} isAnimationActive>
                {slices.map(s => s.id === 'rest' ? <Cell key={s.id} className="rest-slice" /> : <Cell key={s.id} fill={s.color} />)}
              </Pie>
            </PieChart>
            <span className={`mono text-s20 absolute inset-0 grid place-items-center pointer-events-none ${over ? 'text-red' : 'text-acc'}`}>{pct(used)}</span>
          </div>
          <div className="min-w-0">
            <Mono className={`block text-s20 ${over ? 'text-red' : ''}`}>{ils(used)}</Mono>
            <p className="text-s13 text-ink3">of your <Mono>{ils(inc)}</Mono> net income</p>
            <p className="text-s13 text-ink2 mt-3">Without investments</p>
            <p className="text-s13"><Mono>{ils(living)}</Mono> · <Mono>{pct(living)}</Mono></p>
          </div>
        </div>
        <div className="flex flex-col gap-4 mt-6 pt-6 border-t border-line">
          {rows.map(c => <SplitRow key={c.id} name={c.name} color={c.color} v={val(c)} income={inc} />)}
          {over
            ? <SplitRow name={mode === 'plan' ? 'Budgets exceed income by' : 'Over income by'} color="var(--red)" v={rest} income={inc} red />
            : <SplitRow name={mode === 'plan' ? 'Not budgeted' : 'Left'} v={rest} income={inc} striped />}
        </div>
      </div>
    </>
  );
}

export function Categories({ S, T, onOpen }) {
  const over = CATS.filter(c => isOver(S, T, c)), n = BUDGETED.length;
  return (
    <>
      <SecHead title="Categories"><span className="text-s13 text-ink3">{over.length ? `${n - over.length} of ${n} on budget` : 'All on budget'}</span></SecHead>
      <div className="flex flex-col gap-2" id="cats">
        {CATS.map(c => {
          const s = T.sums[c.id], b = budgetOf(S, c), o = isOver(S, T, c), p = b ? Math.min(s / b, 1) * 100 : (s ? 100 : 0);
          if (c.noBudget) return (
            <button key={c.id} className="card tap w-full text-left p-6 flex items-center gap-4" data-cat={c.id} onClick={() => onOpen(c.id)}>
              <CatIcon c={c} big />
              <span className="flex-1 min-w-0">
                <b className="block font-semibold">{c.name}</b>
                <span className="text-s13 text-ink3">No budget, tracked only</span>
              </span>
              <span className="text-right">
                <Mono className="block">{ils(s)}</Mono>
                <span className="text-s13 text-ink3">{T.income > 0 && s > 0 ? `${Math.round(s / T.income * 100)}% of income` : 'this month'}</span>
              </span>
            </button>
          );
          return (
            <button key={c.id} className="card tap w-full text-left p-6 flex flex-col gap-4" data-cat={c.id} onClick={() => onOpen(c.id)}>
              <span className="flex items-center gap-4 w-full">
                <CatIcon c={c} big />
                <span className="flex-1 min-w-0">
                  <b className="block font-semibold">{c.name}</b>
                  <span className={`text-s13 ${o ? 'text-red' : 'text-ink3'}`}>{o ? `${ils(s - b)} over budget` : (c.hint || `${ils(b - s)} left`)}</span>
                </span>
                <span className="text-right">
                  <Mono className={`block ${o ? 'text-red' : ''}`}>{ils(s)}</Mono>
                  <span className="text-s13 text-ink3">of {ils(b)}</span>
                </span>
              </span>
              <span className="track"><i style={{ width: `${p}%`, background: o ? 'var(--red)' : c.color }} /></span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function TxRow({ t, onDelete }) {
  const c = cat(t.cat);
  return (
    <div className="flex items-center gap-4 py-3">
      <CatIcon c={c} />
      <div className="flex-1 min-w-0"><p className="truncate font-semibold">{t.note || c.name}</p><p className="text-s13 text-ink3">{dayLabel(t.date)} · {c.name}</p></div>
      <Mono>{ils(t.amt)}</Mono>
      {onDelete && <button className="iconbtn text-ink3 active:text-red -mr-3" data-del={t.id} aria-label="Delete" onClick={() => onDelete(t)}><Trash2 size={20} /></button>}
    </div>
  );
}

export function Expenses({ T, view }) {
  const [all, setAll] = useState(false);
  const list = [...T.tx].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return (
    <>
      <SecHead title="Expenses"><span className="text-s13 text-ink3">{list.length ? `${list.length} in ${monthShort(view)}` : ''}</span></SecHead>
      <div className="card px-6 py-2" id="recent">
        {list.length ? (
          <>
            {(all ? list : list.slice(0, 5)).map(t => <TxRow key={t.id} t={t} />)}
            {list.length > 5 && <button className="btn2 sm w-full mt-2 mb-4" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${list.length}`}</button>}
          </>
        ) : <Empty title="No expenses yet" text={view === curYM() ? 'Tap Add expense below. It takes five seconds.' : 'Nothing was logged this month.'} />}
      </div>
    </>
  );
}

export function WrapUp({ S, T, view }) {
  if (T.income == null && !T.tx.length) return null;
  const cur = view === curYM(), over = CATS.filter(c => isOver(S, T, c));
  const lines = [];
  if (T.income) {
    const rate = Math.round(T.inv / T.income * 100);
    lines.push(rate >= 20
      ? <>You put away <Mono>{rate}%</Mono> of your income. That beats the 20% savings rule.</>
      : <>You put away <Mono>{rate}%</Mono> of your income. <Mono>{ils(T.income * .2 - T.inv)}</Mono> more reaches 20%.</>);
  }
  lines.push(over.length
    ? <>{over.map(c => c.name).join(', ')} {cur ? 'is' : 'went'} over by <Mono>{ils(over.reduce((a, c) => a + T.sums[c.id] - S.budgets[c.id], 0))}</Mono>.{cur ? '' : ' The next month starts fresh.'}</>
    : cur ? 'Every category is on budget so far. Great discipline.' : 'Every category stayed on budget. Great discipline.');
  if (T.income != null && T.left > 0) lines.push(<><Mono>{ils(T.left)}</Mono> is still free. Move it to investments, or keep it as a buffer.</>);
  const Badge = over.length ? Flag : Star;
  return (
    <section className="card p-6 mt-12" id="wrap">
      <div className="flex items-center gap-4 mb-4">
        <span className="grid place-items-center size-12 rounded-2xl bg-acc5 text-acc flex-none"><Badge size={24} /></span>
        <div><h2 className="text-s20 font-semibold">{monthShort(view)} {cur ? 'so far' : 'wrap-up'}</h2><p className="text-s13 text-ink3">How the month {cur ? 'is going' : 'went'}</p></div>
      </div>
      <ul className="flex flex-col gap-3">
        {lines.map((l, i) => <li key={i} className="flex gap-3 items-start text-ink2"><Check size={20} className="text-good flex-none mt-0.5" /><span>{l}</span></li>)}
      </ul>
    </section>
  );
}

export const Dock = ({ onAdd }) => (
  <div className="fixed inset-x-0 bottom-0 z-[5] mx-auto max-w-[480px] px-6 pt-6 pb-[calc(16px+env(safe-area-inset-bottom))] bg-gradient-to-t from-bg from-64% to-transparent">
    <button className="btn1 w-full" id="addBtn" onClick={onAdd}><Plus size={20} />Add expense</button>
  </div>
);
