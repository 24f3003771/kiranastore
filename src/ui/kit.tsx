import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useShop } from '../ctx';
import { back } from '../store';
import type { Customer, Product } from '../types';
import { key } from '../lib/parse';
import { fullPhone } from '../lib/remind';
import { nameOf } from '../lib/util';
import { Icon, Pic } from './Art';

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { L } = useShop();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const x = ref.current!; if (!x.open) x.showModal(); return () => x.close(); }, []);
  return (
    <dialog ref={ref} className={'sheet' + (wide ? ' wide' : '')} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-in">
        <header><h2 id={id}>{title}</h2><button className="ic" onClick={onClose} aria-label={L('Close', 'बंद करें')}><Icon.close /></button></header>
        {children}
      </div>
    </dialog>
  );
}

export function Top({ title, to, children }: { title: string; to?: string; children?: ReactNode }) {
  const { L } = useShop();
  return (
    <header className="top">
      {to && <button className="ic" onClick={() => back(to)} aria-label={L('Go back', 'पीछे जाएं')}><Icon.back /></button>}
      <h1>{title}</h1>{children}
    </header>
  );
}

/** Number box that lets the owner clear it and type freely */
export function Num({ value, onChange, label, prefix, suffix, auto, hideLabel }: {
  value: number | null; onChange: (n: number | null) => void; label: string; prefix?: string; suffix?: string; auto?: boolean; hideLabel?: boolean;
}) {
  const [s, setS] = useState(value === null ? '' : String(value));
  useEffect(() => { if ((s === '' ? null : Number(s)) !== value) setS(value === null ? '' : String(value)); }, [value]);
  return (
    <label className="field">
      <span className={hideLabel ? 'sr' : ''}>{label}</span>
      <span className="box">{prefix && <i>{prefix}</i>}
        <input inputMode="decimal" autoComplete="off" autoFocus={auto} value={s} onFocus={(e) => e.target.select()} onChange={(e) => {
          const v = e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
          setS(v);
          onChange(v === '' || v === '.' ? null : Number(v));
        }} />{suffix && <i>{suffix}</i>}</span>
    </label>
  );
}

export function Text({ value, onChange, label, auto, ...rest }: { value: string; onChange: (s: string) => void; label: string; auto?: boolean; type?: string; placeholder?: string; inputMode?: 'tel' | 'text' | 'email'; hint?: string; min?: string }) {
  const { hint, ...p } = rest;
  return (
    <label className="field"><span>{label}</span>
      <span className="box"><input autoComplete="off" autoFocus={auto} value={value} onChange={(e) => onChange(e.target.value)} {...p} /></span>
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Search({ value, onChange, label, auto }: { value: string; onChange: (s: string) => void; label: string; auto?: boolean }) {
  return <label className="search"><Icon.search /><span className="sr">{label}</span><input type="search" autoFocus={auto} value={value} placeholder={label} onChange={(e) => onChange(e.target.value)} /></label>;
}

/** Search that forgives spelling and works across Hindi and English letters */
export function matches(q: string, words: string[]) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (words.some((w) => w.toLowerCase().includes(s))) return true;
  const k = s.split(/\s+/).map(key).join('');
  return k.length > 1 && words.some((w) => w.split(/[\s-]+/).map(key).join('').includes(k));
}
export const productWords = (p: Product) => [p.en, p.hi, ...p.aka];

export function Step({ value, step, onChange, label }: { value: string; step: (dir: 1 | -1) => void; onChange?: () => void; label: string }) {
  const { L } = useShop();
  return (
    <div className="step" role="group" aria-label={label}>
      <button onClick={() => step(-1)} aria-label={L('One less', 'एक कम')}>−</button>
      {onChange ? <button className="v" onClick={onChange}>{value}</button> : <span className="v">{value}</span>}
      <button onClick={() => step(1)} aria-label={L('One more', 'एक ज़्यादा')}>+</button>
    </div>
  );
}

export function PickCustomer({ onPick, onNew, onClose, start = '' }: { onPick: (c: Customer) => void; onNew: (name: string, phone?: string) => void; onClose: () => void; start?: string }) {
  const { d, L } = useShop();
  const [q, setQ] = useState(start);
  const [phone, setPhone] = useState('');
  const list = d.customers.filter((c) => matches(q, [c.name, c.phone ?? '']));
  return (
    <Sheet title={L('Whose khata?', 'किसके खाते में?')} onClose={onClose}>
      <Search value={q} onChange={setQ} label={L('Name', 'नाम')} />
      <ul className="rows pick">
        {list.map((c) => <li key={c.id}><button onClick={() => onPick(c)}>{c.name}</button></li>)}
      </ul>
      {q.trim() ? <><Text label={L('WhatsApp number, for reminders', 'व्हाट्सऐप नंबर, याद दिलाने के लिए')} value={phone} onChange={setPhone} type="tel" inputMode="tel" /><button className="btn" disabled={!!phone.trim() && !fullPhone(phone)} onClick={() => onNew(q.trim(), phone.trim() || undefined)}>{L(`Open a new khata for ${q.trim()}`, `${q.trim()} का नया खाता खोलें`)}</button></>
        : <p className="hint">{L('New customer? Type the name above.', 'नया ग्राहक? ऊपर नाम लिखें।')}</p>}
    </Sheet>
  );
}

/** With `chosen`, stays open so many goods can be ticked in one go */
export function PickProduct({ onPick, onClose, chosen }: { onPick: (p: Product) => void; onClose: () => void; chosen?: Set<string> }) {
  const { d, L, lang } = useShop();
  const [q, setQ] = useState('');
  return (
    <Sheet title={L('Which item?', 'कौन सा सामान?')} onClose={onClose} wide>
      <Search value={q} onChange={setQ} label={L('Search item', 'सामान खोजें')} />
      <ul className="rows pick">
        {d.products.filter((p) => matches(q, productWords(p))).map((p) => (
          <li key={p.id}><button aria-pressed={chosen?.has(p.id)} onClick={() => onPick(p)}><Pic p={p} size={50} /><span className="grow">{nameOf(p, lang)}</span>{chosen?.has(p.id) && <Icon.tick />}</button></li>
        ))}
      </ul>
      {chosen && <div className="dock insheet"><button className="btn" onClick={onClose}>{chosen.size ? L(`Next, write quantity for ${chosen.size}`, `आगे, ${chosen.size} की मात्रा लिखें`) : L('Close', 'बंद करें')}</button></div>}
    </Sheet>
  );
}
