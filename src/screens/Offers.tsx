import { useState } from 'react';
import { useShop } from '../ctx';
import { ApiError, api, push } from '../lib/cloud';
import { shelves, aisle } from '../lib/catalog';
import { expiryJobs, offerOn, priceOf } from '../lib/predict';
import { autoRule, cutPrice, offerText, onOffer, setOff } from '../lib/promo';
import { fullPhone, waLink } from '../lib/remind';
import { addDays, dateText, dayKey, fromKey, nameOf, rs, rsExact, uid } from '../lib/util';
import { useStore } from '../store';
import type { AutoOff, Coupon, Product, Shelf } from '../types';
import { Pic } from '../ui/Art';
import { Num, PickProduct, Sheet, Text, Top } from '../ui/kit';
import { problem } from './Account';
import { Face } from './Remind';

export function Offers() {
  const { d, m, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [pick, setPick] = useState(false), [cut, setCut] = useState<Product | null>(null), [make, setMake] = useState(false), [tell, setTell] = useState<string | true | null>(null);
  const rule = autoRule(d), on = onOffer(d, now), set = (x: Partial<AutoOff>) => act((y) => ({ ...y, shop: { ...y.shop, auto: { ...autoRule(y), ...x } } }));
  const used = (code: string) => d.sales.filter((s) => s.off?.code === code);
  const dead = expiryJobs(d, m).filter((j) => j.days < 0).length;
  return (
    <div className="page">
      <Top title={L('Offers', 'छूट और ऑफर')} to="today"><button className="btn yellow" onClick={() => setTell(true)}>{L('Tell customers', 'ग्राहकों को बताएं')}</button></Top>
      <section className="ruler">
        <label className="switch"><input type="checkbox" checked={rule.on} onChange={(e) => set({ on: e.target.checked })} /><span><b>{L('Automatic discount before expiry', 'तारीख से पहले अपने आप छूट')}</b><small>{L('Only on goods that will not sell in time at your usual speed.', 'सिर्फ़ उस माल पर जो आपकी रफ़्तार से समय पर नहीं बिकेगा।')}</small></span></label>
        {rule.on && <><div className="three">{rule.tiers.map((t, i) => <Num key={i} label={L(`${t.days} days left`, `${t.days} दिन बाकी`)} suffix="%" value={t.pct || null} onChange={(v) => set({ tiers: rule.tiers.map((x, k) => (k === i ? { ...x, pct: Math.min(90, v ?? 0) } : x)) })} />)}</div>
          <label className="switch"><input type="checkbox" checked={!!rule.loss} onChange={(e) => set({ loss: e.target.checked })} /><span><b>{L('May go below my cost', 'खरीद से नीचे भी जा सकते हैं')}</b><small>{L('A small loss instead of throwing it away.', 'फेंकने से अच्छा, थोड़ा नुकसान।')}</small></span></label></>}
      </section>
      {dead > 0 && <p className="note">{L(`${dead} ${dead === 1 ? 'item has' : 'items have'} passed the date. `, `${dead} सामान की तारीख निकल गई। `)}<a href="#/today">{L('Take off the shelf', 'शेल्फ़ से हटाएं')}</a></p>}
      <div className="head"><h2>{L('On discount now', 'अभी छूट पर')}</h2><button className="link" onClick={() => setPick(true)}>{L('Add discount', 'छूट लगाएं')}</button></div>
      {on.length ? <ul className="rows">{on.map((p) => <li key={p.id}><Pic p={p} size={50} /><div className="grow"><b>{nameOf(p, lang)}</b><small>{p.offer!.auto ? L('Automatic, ', 'अपने आप, ') : ''}{L(`until ${dateText(fromKey(p.offer!.until), lang)}`, `${dateText(fromKey(p.offer!.until), lang)} तक`)}</small></div>
        <span className="amt">{rsExact(priceOf(p, now))} <s>{rsExact(p.price)}</s></span><button className="link" onClick={() => setCut(p)}>{L('Change', 'बदलें')}</button></li>)}</ul> : <p className="ok">{L('Nothing is on discount.', 'किसी पर छूट नहीं है।')}</p>}
      <div className="head"><h2>{L('Coupons', 'कूपन')}</h2><button className="link" onClick={() => setMake(true)}>{L('New coupon', 'नया कूपन')}</button></div>
      {d.coupons?.length ? <ul className="coupons">{d.coupons.map((c) => { const u = used(c.code), old = c.until && c.until < dayKey(now); return <li key={c.id} className={old ? 'old' : ''}><b>{c.code}</b><p>{c.pct ? L(`${c.pct}% off`, `${c.pct}% छूट`) : L(`${rs(c.flat!)} off`, `${rs(c.flat!)} छूट`)}{c.shelf ? L(` on ${nameOf(shelves.find((s) => s.id === c.shelf)!, 'en').toLowerCase()}`, `, ${nameOf(shelves.find((s) => s.id === c.shelf)!, 'hi')} पर`) : ''}<small>{[c.min && L(`Bills from ${rs(c.min)}`, `${rs(c.min)} से बिल`), c.until && (old ? L('Ended', 'खत्म') : L(`Until ${dateText(fromKey(c.until), lang)}`, `${dateText(fromKey(c.until), lang)} तक`)), L(`Used ${u.length} ${u.length === 1 ? 'time' : 'times'}`, `${u.length} बार लगा`)].filter(Boolean).join(', ')}</small></p>
        <div>{!old && <button className="link" onClick={() => setTell(c.code)}>{L('Send', 'भेजें')}</button>}<button className="link" onClick={() => act((x) => ({ ...x, coupons: x.coupons?.filter((y) => y.id !== c.id) }), L(`${c.code} removed`, `${c.code} हटाया`))}>{L('Remove', 'हटाएं')}</button></div></li>; })}</ul>
        : <p className="ok">{L('No coupons yet. Make one and send it to your customers.', 'अभी कूपन नहीं। एक बनाकर ग्राहकों को भेजें।')}</p>}
      {pick && <PickProduct onClose={() => setPick(false)} onPick={(p) => { setPick(false); setCut(p); }} />}
      {cut && <CutSheet p={cut} onClose={() => setCut(null)} />}
      {make && <CouponForm onClose={() => setMake(false)} />}
      {tell && <Tell coupon={tell === true ? null : tell} onClose={() => setTell(null)} />}
    </div>
  );
}

export function CutSheet({ p, onClose }: { p: Product; onClose: () => void }) {
  const { now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [pct, setPct] = useState<number | null>(offerOn(p, now) ? Math.round((1 - p.offer!.price / p.price) * 100) : 10), [days, setDays] = useState(7);
  const price = cutPrice(p, pct ?? 0);
  return (
    <Sheet title={L(`Discount on ${p.en}`, `${p.hi} पर छूट`)} onClose={onClose}>
      <div className="keys">{[5, 10, 15, 20, 30, 50].map((n) => <button key={n} aria-pressed={pct === n} onClick={() => setPct(n)}>{n}%</button>)}</div>
      <Num label={L('Discount', 'छूट')} suffix="%" value={pct} onChange={(v) => setPct(v === null ? null : Math.min(95, v))} />
      <fieldset><legend>{L('For how long', 'कितने दिन')}</legend><div className="tabs">{[1, 3, 7, 30].map((n) => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>{L(`${n} ${n === 1 ? 'day' : 'days'}`, `${n} दिन`)}</button>)}</div></fieldset>
      <p className={price < p.cost ? 'red' : ''}>{L(`Sells at ${rsExact(price)} instead of ${rsExact(p.price)}.`, `${rsExact(p.price)} की जगह ${rsExact(price)} में बिकेगा।`)}{price < p.cost && L(` This is below your cost of ${rsExact(p.cost)}.`, ` यह आपकी खरीद ${rsExact(p.cost)} से कम है।`)}</p>
      <button className="btn" disabled={!pct} onClick={() => { act((x) => setOff(x, [p.id], pct!, Date.now(), days), L(`${pct}% off on ${p.en}`, `${nameOf(p, lang)} पर ${pct}% छूट`)); onClose(); }}>{L('Start discount', 'छूट शुरू करें')}</button>
      {offerOn(p, now) && !p.offer!.auto && <button className="btn plain" onClick={() => { act((x) => setOff(x, [p.id], 0, Date.now()), L('Discount ended', 'छूट बंद')); onClose(); }}>{L('End discount', 'छूट बंद करें')}</button>}
    </Sheet>
  );
}

function CouponForm({ onClose }: { onClose: () => void }) {
  const { d, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [code, setCode] = useState(''), [kind, setKind] = useState<'pct' | 'flat'>('pct'), [n, setN] = useState<number | null>(10), [shelf, setShelf] = useState(''), [min, setMin] = useState<number | null>(null), [until, setUntil] = useState(dayKey(addDays(now, 30)));
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14), twice = !!d.coupons?.some((x) => x.code === c);
  return (
    <Sheet title={L('New coupon', 'नया कूपन')} onClose={onClose}><form className="stack" onSubmit={(e) => {
      e.preventDefault(); const x: Coupon = { id: uid(), code: c, [kind]: kind === 'pct' ? Math.min(90, n!) : n!, shelf: (shelf || undefined) as Shelf | undefined, min: min || undefined, until: until || undefined };
      act((y) => ({ ...y, coupons: [...(y.coupons ?? []), x] }), L(`Coupon ${c} is ready`, `कूपन ${c} तैयार`)); onClose();
    }}>
      <Text auto label={L('Code', 'कोड')} value={c} onChange={setCode} placeholder="DIWALI10" hint={twice ? L('This code is already in use.', 'यह कोड पहले से है।') : undefined} />
      <div className="tabs"><button type="button" aria-pressed={kind === 'pct'} onClick={() => setKind('pct')}>{L('Percent', 'प्रतिशत')}</button><button type="button" aria-pressed={kind === 'flat'} onClick={() => setKind('flat')}>{L('Rupees', 'रुपये')}</button></div>
      <div className="two"><Num label={L('Discount', 'छूट')} prefix={kind === 'flat' ? '₹' : undefined} suffix={kind === 'pct' ? '%' : undefined} value={n} onChange={setN} /><Num label={L('Smallest bill', 'कम से कम बिल')} prefix="₹" value={min} onChange={setMin} /></div>
      <label className="field"><span>{L('Works on', 'किस पर')}</span><span className="box"><select value={shelf} onChange={(e) => setShelf(e.target.value)}><option value="">{L('Whole bill', 'पूरे बिल पर')}</option>{shelves.map((s) => <option key={s.id} value={s.id}>{nameOf(s, lang)}</option>)}</select></span></label>
      <Text label={L('Last day', 'आखिरी दिन')} type="date" value={until} onChange={setUntil} min={dayKey(now)} />
      <button className="btn" disabled={c.length < 3 || !n || twice}>{L('Make coupon', 'कूपन बनाएं')}</button>
    </form></Sheet>
  );
}

/** One message to every customer: automatic where a service is connected, otherwise one tap each */
function Tell({ coupon, onClose }: { coupon: string | null; onClose: () => void }) {
  const { d, now, lang, L } = useShop();
  const { server, account, say } = useStore();
  const goods = onOffer(d, now).filter(() => !coupon);
  const [code, setCode] = useState(coupon ?? ''), [text, setText] = useState(() => offerText(d, goods, coupon, now)), [off, setOffIds] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false);
  const can = d.customers.filter((c) => !c.mute), to = can.filter((c) => !off.has(c.id)), ph = to.filter((c) => fullPhone(c.phone)), em = to.filter((c) => c.email);
  const forAll = text.replace(/\s*\{name\}/g, '');
  const auto = async (channel: 'email' | 'whatsapp') => {
    setBusy(true);
    try { await push(); const r = await api('send', { channel, kind: 'offer', ids: (channel === 'email' ? em : ph).map((c) => c.id), text, lang }); say(L(`Sent to ${r.sent} ${r.sent === 1 ? 'customer' : 'customers'}${r.failed ? `, ${r.failed} failed` : ''}`, `${r.sent} ग्राहकों को भेजा${r.failed ? `, ${r.failed} को नहीं गया` : ''}`)); onClose(); }
    catch (e) { say(problem(e as ApiError, L)); }
    setBusy(false);
  };
  return (
    <Sheet title={L('Tell customers', 'ग्राहकों को बताएं')} onClose={onClose}>
      {!!goods.length && <div className="strip">{goods.slice(0, 6).map((p) => <i key={p.id} style={{ background: aisle[p.shelf] }}><Pic p={p} size={44} /></i>)}</div>}
      {!!d.coupons?.length && <label className="field"><span>{L('Add a coupon', 'कूपन जोड़ें')}</span><span className="box"><select value={code} onChange={(e) => { setCode(e.target.value); setText(offerText(d, goods, e.target.value || null, now)); }}><option value="">{L('No coupon', 'कूपन नहीं')}</option>{d.coupons.map((c) => <option key={c.id}>{c.code}</option>)}</select></span></label>}
      <label className="field"><span>{L('Message', 'संदेश')}</span><span className="box"><textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} /></span></label>
      <details className="choose"><summary>{L(`To ${to.length} customers`, `${to.length} ग्राहकों को`)}</summary><ul className="rows pick people">{can.map((c) => <li key={c.id}><button aria-pressed={!off.has(c.id)} onClick={() => setOffIds((s) => { const n = new Set(s); if (!n.delete(c.id)) n.add(c.id); return n; })}><Face name={c.name} /><span className="grow">{c.name}<small>{[c.phone, c.email].filter(Boolean).join(', ') || L('No number or email', 'नंबर या ईमेल नहीं')}</small></span>{!off.has(c.id) && <b>✓</b>}</button></li>)}</ul></details>
      {account && server.whatsapp && <button className="btn" disabled={busy || !ph.length} onClick={() => auto('whatsapp')}>{L(`Send WhatsApp to all ${ph.length}`, `सभी ${ph.length} को व्हाट्सऐप भेजें`)}</button>}
      {account && server.email && <button className="btn" disabled={busy || !em.length} onClick={() => auto('email')}>{L(`Email all ${em.length}`, `सभी ${em.length} को ईमेल भेजें`)}</button>}
      <a className={'btn' + (account && server.whatsapp ? ' plain' : '')} target="_blank" rel="noreferrer" href={waLink(forAll)}>{L('WhatsApp group or broadcast list', 'व्हाट्सऐप ग्रुप या ब्रॉडकास्ट लिस्ट')}</a>
      <button className="btn plain" disabled={!to.length} onClick={() => { useStore.setState({ blast: { ids: to.map((c) => c.id), text } }); onClose(); }}>{L('WhatsApp one by one, with names', 'नाम के साथ एक-एक को व्हाट्सऐप')}</button>
      {!(account && server.email) && em.length > 0 && <a className="btn plain" href={`mailto:?bcc=${em.map((c) => encodeURIComponent(c.email!)).join(',')}&subject=${encodeURIComponent(L(`Offers at ${d.shop.name}`, `${d.shop.name} में छूट`))}&body=${encodeURIComponent(forAll)}`}>{L(`Email all ${em.length} from my mail app`, `अपने मेल ऐप से सभी ${em.length} को ईमेल`)}</a>}
      <p className="hint">{L('Customers who asked not to get offers are left out.', 'जिन्होंने ऑफर मना किए, उन्हें नहीं जाएगा।')}</p>
    </Sheet>
  );
}

export function Blast() {
  const { d, L } = useShop();
  const { ids, text } = useStore((s) => s.blast)!;
  const [total] = useState(ids.length);
  const c = d.customers.find((x) => x.id === ids[0]);
  const next = () => useStore.setState({ blast: ids.length > 1 ? { ids: ids.slice(1), text } : null });
  const mine = text.replace(/\{name\}/g, c?.name ?? '');
  return (
    <Sheet title={L(`Offer ${total - ids.length + 1} of ${total}`, `${total} में से ${total - ids.length + 1}`)} onClose={() => useStore.setState({ blast: null })}>
      {c && <div className="person"><Face name={c.name} /><div><b>{c.name}</b><small>{c.phone ?? L('Choose the person in WhatsApp', 'व्हाट्सऐप में खुद चुनें')}</small></div></div>}
      <blockquote>{mine}</blockquote>
      <a className="btn" target="_blank" rel="noreferrer" href={waLink(mine, c?.phone)} onClick={() => setTimeout(next, 60)}>{L('Send on WhatsApp', 'व्हाट्सऐप पर भेजें')}</a>
      <button className="link wide" onClick={next}>{L('Skip', 'छोड़ें')}</button>
    </Sheet>
  );
}
