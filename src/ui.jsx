import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const soft = c => ({ background: `color-mix(in srgb,${c} 12%,transparent)`, color: c });

export function CatIcon({ c, big }) {
  return (
    <span className={`grid place-items-center flex-none ${big ? 'size-12 rounded-2xl' : 'size-10 rounded-xl'}`} style={soft(c.color)}>
      <c.Icon size={big ? 24 : 20} strokeWidth={2} aria-hidden />
    </span>
  );
}

export const Empty = ({ title, text }) => (
  <div className="py-6 text-center"><p className="font-semibold">{title}</p><p className="text-s13 text-ink3 mt-1">{text}</p></div>
);

// freeze the page behind an open sheet (iOS ignores overflow:hidden alone, so pin the body)
let lockedY = null;
function freeze() {
  if (lockedY !== null) return;
  lockedY = window.scrollY;
  document.documentElement.classList.add('locked');
  Object.assign(document.body.style, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0' });
}
function unfreeze() {
  if (lockedY === null) return;
  document.documentElement.classList.remove('locked');
  Object.assign(document.body.style, { position: '', top: '', left: '', right: '' });
  window.scrollTo(0, lockedY); lockedY = null;
}

export function Scrim({ show, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    if (show) freeze(); else unfreeze();
  }, [show]);
  useEffect(() => {
    const el = ref.current, stop = e => e.preventDefault();
    el.addEventListener('touchmove', stop, { passive: false });
    const esc = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => { el.removeEventListener('touchmove', stop); document.removeEventListener('keydown', esc); };
  }, [onClose]);
  return <div ref={ref} className={`scrim fixed inset-0 z-10 bg-[rgba(5,7,13,.4)] ${show ? 'show' : ''}`} onClick={onClose} />;
}

// bottom sheet: ✕ button, or swipe down from the header / from the top of the content
export function Sheet({ show, onClose, as: Tag = 'div', onSubmit, children, id }) {
  const ref = useRef(null);
  useEffect(() => { if (show && ref.current) { ref.current.scrollTop = 0; ref.current.style.transform = ''; } }, [show]);
  useEffect(() => {
    const el = ref.current; let y0 = null, dy = 0;
    const start = e => {
      const onHead = e.target.closest('[data-shead]');
      y0 = (onHead || el.scrollTop <= 0) && !e.target.closest('input') ? e.touches[0].clientY : null; dy = 0;
    };
    const move = e => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { el.classList.remove('drag'); el.style.transform = ''; return; }
      e.preventDefault(); el.classList.add('drag'); el.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (y0 === null) return;
      el.classList.remove('drag');
      if (dy > 96) onClose(); else el.style.transform = '';
      y0 = null; dy = 0;
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); };
  }, [onClose]);
  return (
    <Tag ref={ref} id={id} noValidate={Tag === 'form' || undefined} onSubmit={onSubmit} aria-hidden={!show}
      className={`sheet ${show ? 'show' : ''} fixed inset-x-0 bottom-0 z-[11] mx-auto max-w-[480px] max-h-[88svh] overflow-y-auto bg-surface rounded-t-[32px] px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom))]`}>
      <div data-shead className="sticky -top-4 z-[2] h-15 -mx-6 -mt-4 mb-2 px-4 pt-3 flex justify-end items-start bg-surface touch-none">
        <div className="absolute left-1/2 top-2 w-10 h-1 rounded-sm bg-line -translate-x-1/2" />
        <button type="button" className="iconbtn bg-acc5 text-ink" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>
      {children}
    </Tag>
  );
}

export function Toast({ toast, onUndo }) {
  return (
    <div className={`toast ${toast.show ? 'show' : ''} fixed inset-x-6 z-20 mx-auto max-w-[432px] bottom-[calc(104px+env(safe-area-inset-bottom))] bg-ink text-surface rounded-2xl py-2 pr-2 pl-4 flex justify-between items-center text-s13`}>
      <span>{toast.msg}</span>
      {toast.undo && <button className="text-acc font-semibold min-h-11 px-4" onClick={onUndo}>Undo</button>}
    </div>
  );
}
