import { useState } from 'react';
import { useShop } from '../ctx';
import { balances } from '../lib/predict';
import { addDays, dateText, dayKey, daysBetween, fromKey, qtyText, nameOf, rs, uid, whenText } from '../lib/util';
import { back, go, useStore } from '../store';
import { dueReminders, fullPhone, nextReminder } from '../lib/remind';
import { Icon } from '../ui/Art';
import { Num, Search, Sheet, Text, Top, matches } from '../ui/kit';
import { Face } from './Remind';

export function Khata() {
  const { d, now, L } = useShop();
  const act = useStore((s) => s.act);
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const bal = balances(d);
  const list = d.customers.filter((c) => matches(q, [c.name, c.phone ?? '', c.email ?? ''])).map((c) => ({ c, b: bal.get(c.id) ?? { amount: 0, since: null } })).sort((a, b) => b.b.amount - a.b.amount);
  const owed = [...bal.values()].filter((b) => b.amount > 0), due = dueReminders(d, now);
  return (
    <div className="page">
      <Top title={L('Khata', 'खाता')}><button className="btn yellow" onClick={() => setAdd(true)}>{L('Add customer', 'ग्राहक जोड़ें')}</button></Top>
      <section className="owed"><p>{owed.length ? L(`${owed.length} customers owe you`, `${owed.length} ग्राहकों पर बाकी`) : L('Nobody owes you money', 'किसी पर कुछ बाकी नहीं')}</p><b>{rs(owed.reduce((s, b) => s + b.amount, 0))}</b></section>
      {due.length > 0 && <section className="ready"><Icon.bell /><p>{L(`${due.length} ${due.length === 1 ? 'reminder is' : 'reminders are'} ready to send`, `${due.length} को याद दिलाने का समय है`)}<small>{due.slice(0, 3).map((x) => x.c.name).join(', ')}</small></p><button className="btn" onClick={() => useStore.setState({ sending: due.map((x) => x.c.id) })}>{L('Send', 'भेजें')}</button></section>}
      {d.customers.length > 6 && <Search value={q} onChange={setQ} label={L('Search name or number', 'नाम या नंबर खोजें')} />}
      <ul className="rows people">{list.map(({ c, b }) => {
        const days = b.since ? daysBetween(b.since, now) : 0;
        const late = c.promise && fromKey(c.promise) < fromKey(dayKey(now)) && b.amount > 0;
        return <li key={c.id}><a href={'#/khata/' + c.id}><Face name={c.name} /><span className="grow"><b>{c.name}</b><small className={late || days > 15 ? 'red' : ''}>
          {b.amount <= 0 ? (b.amount < 0 ? L('Paid in advance', 'पहले से जमा') : L('All paid', 'सब चुका दिया')) : late ? L('Promised day has passed', 'वादे का दिन निकल गया') : days === 0 ? L('From today', 'आज का') : L(`For ${days} ${days === 1 ? 'day' : 'days'}`, `${days} दिन से`)}</small></span>
          {c.auto && b.amount > 0 && <span className="belled" title={L('Reminds automatically', 'अपने आप याद')}><Icon.bell /></span>}
          <span className={'amt' + (b.amount > 0 ? ' red' : '')}>{rs(Math.abs(b.amount))}</span></a></li>;
      })}</ul>
      {!d.customers.length && <p className="none">{L('Add customers who pay later.', 'जो बाद में पैसे देते हैं, उन्हें जोड़ें।')}</p>}
      {add && <PersonForm onClose={() => setAdd(false)} onSave={(p, due) => {
        const id = 'c' + uid();
        act((x) => ({ ...x, customers: [...x.customers, { id, ...p }], entries: due ? [...x.entries, { id: uid(), cust: id, t: Date.now(), amt: due }] : x.entries }), L(`${p.name} added`, `${p.name} जुड़े`));
        setAdd(false); go('khata/' + id);
      }} />}
    </div>
  );
}

type Details = { name: string; phone?: string; email?: string; mute?: boolean; auto?: number };
const okMail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
/* The phone's own contact picker, on Android Chrome */
const book = (navigator as unknown as { contacts?: { select(f: string[]): Promise<{ name?: string[]; tel?: string[] }[]> } }).contacts;

export function Every({ value, onChange }: { value?: number; onChange: (n?: number) => void }) {
  const { L } = useShop();
  return <fieldset><legend>{L('Remind automatically', 'अपने आप याद दिलाएं')}</legend><div className="tabs">{[undefined, 3, 7, 15, ...(value && ![3, 7, 15].includes(value) ? [value] : [])].map((n) => <button type="button" key={n ?? 0} aria-pressed={value === n} onClick={() => onChange(n)}>{n ? L(`${n} days`, `${n} दिन`) : L('Off', 'बंद')}</button>)}</div></fieldset>;
}

function PersonForm({ old, onClose, onSave, onRemove }: { old?: Details; onClose: () => void; onSave: (p: Details, due: number | null) => void; onRemove?: () => void }) {
  const { L } = useShop();
  const [name, setName] = useState(old?.name ?? '');
  const [phone, setPhone] = useState(old?.phone ?? '');
  const [email, setEmail] = useState(old?.email ?? ''), [mute, setMute] = useState(!!old?.mute);
  const [auto, setAuto] = useState<number | undefined>(old ? old.auto : 7);
  const [due, setDue] = useState<number | null>(null);
  const bad = !!phone.trim() && !fullPhone(phone);
  return (
    <Sheet title={old?.name || L('New customer', 'नया ग्राहक')} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ name: name.trim(), phone: phone.replace(/[^\d+]/g, '') || undefined, email: email.trim() || undefined, mute: mute || undefined, auto }, due); }}>
        {book && <button type="button" className="btn plain" onClick={() => book!.select(['name', 'tel']).then(([c]) => { if (c?.name?.[0]) setName(c.name[0]); if (c?.tel?.[0]) setPhone(c.tel[0]); }).catch(() => {})}>{L('Pick from phone contacts', 'फ़ोन के कॉन्टैक्ट से चुनें')}</button>}
        <Text label={L('Name', 'नाम')} value={name} onChange={setName} auto={!old} />
        <Text label={L('WhatsApp number', 'व्हाट्सऐप नंबर')} value={phone} onChange={setPhone} type="tel" inputMode="tel" placeholder="98765 43210" hint={bad ? L('This number does not look complete. It needs 10 digits.', 'नंबर पूरा नहीं लगता। 10 अंक चाहिए।') : L('Reminders go to this number.', 'याद दिलाने का संदेश इसी पर जाएगा।')} />
        <Text label={L('Email', 'ईमेल')} value={email} onChange={setEmail} type="email" inputMode="email" hint={email.trim() && !okMail(email) ? L('This email does not look right.', 'यह ईमेल सही नहीं लगता।') : undefined} />
        {!old && <Num label={L('Already owes, from the old notebook', 'पुरानी कॉपी में बाकी')} prefix="₹" value={due} onChange={setDue} />}
        <label className="switch"><input type="checkbox" checked={!mute} onChange={(e) => setMute(!e.target.checked)} /><span><b>{L('Send offers too', 'ऑफर भी भेजें')}</b></span></label>
        <Every value={auto} onChange={setAuto} />
        <button className="btn" disabled={!name.trim() || bad || (!!email.trim() && !okMail(email))}>{L('Save customer', 'ग्राहक सेव करें')}</button>
        {onRemove && <button type="button" className="link red wide" onClick={onRemove}>{L('Remove customer', 'ग्राहक हटाएं')}</button>}
      </form>
    </Sheet>
  );
}

export function Person({ id }: { id: string }) {
  const { d, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [form, setForm] = useState<'got' | 'gave' | 'edit' | null>(null);
  const [amt, setAmt] = useState<number | null>(null);
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <div className="page"><Top title={L('Not found', 'नहीं मिला')} to="khata" /></div>;
  const b = balances(d).get(id) ?? { amount: 0, since: null };
  let run = 0;
  const lines = d.entries.filter((e) => e.cust === id).sort((a, x) => a.t - x.t).map((e) => ({ e, run: (run += e.amt) })).reverse();
  const edit = (x: object) => act((y) => ({ ...y, customers: y.customers.map((z) => (z.id === id ? { ...z, ...x } : z)) }));
  const save = (mode?: 'cash' | 'upi') => {
    if (!amt) return;
    const got = form === 'got';
    act((x) => ({
      ...x, entries: [...x.entries, { id: uid(), cust: id, t: Date.now(), amt: got ? -amt : amt, mode }],
      customers: got ? x.customers.map((z) => (z.id === id ? { ...z, promise: undefined } : z)) : x.customers,
    }), got ? L(`${rs(amt)} received from ${c.name}`, `${c.name} से ${rs(amt)} मिले`) : L(`${rs(amt)} written for ${c.name}`, `${c.name} के खाते में ${rs(amt)} लिखे`));
    setForm(null); setAmt(null);
  };
  const next = nextReminder(d, id, now), num = fullPhone(c.phone);
  return (
    <div className="page">
      <Top title={c.name} to="khata"><button className="link" onClick={() => setForm('edit')}>{L('Change', 'बदलें')}</button></Top>
      <section className="owed"><Face name={c.name} /><p>{c.phone ? <a href={'tel:+' + num}>{c.phone}</a> : <button className="link" onClick={() => setForm('edit')}>{L('Add number', 'नंबर जोड़ें')}</button>}{c.email && <a className="mailto" href={'mailto:' + c.email}>{c.email}</a>}</p><b className={b.amount > 0 ? 'red' : ''}>{b.amount > 0 ? L(`Owes ${rs(b.amount)}`, `${rs(b.amount)} बाकी`) : b.amount < 0 ? L(`${rs(-b.amount)} in advance`, `${rs(-b.amount)} पहले से जमा`) : L('All paid', 'सब चुका दिया')}</b></section>
      {b.since && <p>{L(`Oldest amount is from ${dateText(b.since, lang)}, ${daysBetween(b.since, now)} days ago.`, `सबसे पुराना ${dateText(b.since, lang)} का है, ${daysBetween(b.since, now)} दिन पहले।`)}</p>}
      <div className="acts"><button className="btn" onClick={() => { setAmt(null); setForm('got'); }}>{L('Got money', 'पैसे मिले')}</button><button className="btn lal" onClick={() => { setAmt(null); setForm('gave'); }}>{L('Write credit', 'उधार लिखें')}</button></div>
      {b.amount > 0 && <>
        <button className="btn plain" onClick={() => useStore.setState({ sending: [id] })}>{L('Send a reminder', 'याद दिलाएं')}</button>
        <fieldset><legend>{c.promise ? L(`Promised to pay on ${dateText(fromKey(c.promise), lang)}`, `${dateText(fromKey(c.promise), lang)} को देने का वादा`) : L('When will they pay?', 'कब देंगे?')}</legend>
          <div className="tabs">{([[1, L('Tomorrow', 'कल')], [7, L('In a week', 'हफ्ते में')], [15, L('In 15 days', '15 दिन में')]] as const).map(([n, t]) => { const k = dayKey(addDays(now, n)); return <button key={n} aria-pressed={c.promise === k} onClick={() => edit({ promise: c.promise === k ? undefined : k })}>{t}</button>; })}</div></fieldset>
      </>}
      <Every value={c.auto} onChange={(auto) => edit({ auto })} />
      {next !== null && <p className="hint">{next === 0 ? L('A reminder is ready now.', 'अभी याद दिलाने का समय है।') : L(`Next reminder in ${next} ${next === 1 ? 'day' : 'days'}.`, `अगली याद ${next} दिन में।`)}{c.last ? L(` Last one on ${dateText(fromKey(c.last), lang)}.`, ` पिछली ${dateText(fromKey(c.last), lang)} को।`) : ''}</p>}
      <h2>{L('History', 'पूरा हिसाब')}</h2>
      {lines.length ? <ul className="rows ledger">{lines.map(({ e, run }) => {
        const s = e.sale ? d.sales.find((x) => x.id === e.sale) : null;
        return <li key={e.id}><div className="grow"><b>{e.amt < 0 ? L('Paid', 'दिए') + (e.mode === 'upi' ? ' UPI' : '') : s ? s.lines.map((l) => { const p = d.products.find((x) => x.id === l.pid); return p ? `${nameOf(p, lang)} ${qtyText(l.qty, p.unit, lang)}` : ''; }).filter(Boolean).join(', ') : L('Took on credit', 'उधार लिया')}</b><small>{whenText(e.t, now, lang)}, {L(`balance ${rs(run)}`, `बाकी ${rs(run)}`)}</small></div>
          <span className={'amt ' + (e.amt < 0 ? 'leaf' : 'red')}>{e.amt < 0 ? '−' : '+'}{rs(Math.abs(e.amt))}</span></li>;
      })}</ul> : <p className="none">{L('Nothing written yet.', 'अभी कुछ नहीं लिखा।')}</p>}

      {(form === 'got' || form === 'gave') && <Sheet title={form === 'got' ? L(`Money from ${c.name}`, `${c.name} से पैसे`) : L(`Credit for ${c.name}`, `${c.name} का उधार`)} onClose={() => setForm(null)}>
        <Num auto label={L('How much', 'कितने')} prefix="₹" value={amt} onChange={setAmt} />
        {form === 'got' && b.amount > 0 && <button className="btn plain" onClick={() => setAmt(b.amount)}>{L(`All of it, ${rs(b.amount)}`, `पूरे ${rs(b.amount)}`)}</button>}
        {form === 'got' ? <div className="acts"><button className="btn" disabled={!amt} onClick={() => save('cash')}>{L('Got cash', 'नकद मिले')}</button><button className="btn" disabled={!amt} onClick={() => save('upi')}>{L('Got UPI', 'यूपीआई मिले')}</button></div>
          : <button className="btn lal" disabled={!amt} onClick={() => save()}>{L('Write on khata', 'खाते में लिखें')}</button>}
      </Sheet>}
      {form === 'edit' && <PersonForm old={c} onClose={() => setForm(null)} onSave={(p) => { edit(p); setForm(null); }}
        onRemove={Math.abs(b.amount) < 0.01 ? () => { back('khata'); act((x) => ({ ...x, customers: x.customers.filter((y) => y.id !== id), entries: x.entries.filter((e) => e.cust !== id) }), L(`${c.name} removed`, `${c.name} हटाए`)); } : undefined} />}
    </div>
  );
}
