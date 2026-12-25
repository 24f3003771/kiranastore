import { useMemo, useState } from 'react';
import { useRoute, useShop } from '../ctx';
import { aisle, shelves } from '../lib/catalog';
import { inHand, priceOf } from '../lib/predict';
import { qrSvg } from '../lib/pay';
import { cartTotal, couponOff, lineAmount, sell } from '../lib/shop';
import { nameOf, qtyText, r3, rs, rsExact, uid } from '../lib/util';
import { noCart, useStore } from '../store';
import type { Customer, Pay, Product } from '../types';
import { Icon, Pic } from '../ui/Art';
import { VoiceBar } from '../ui/Voice';
import { Num, PickCustomer, Search, Sheet, Text, matches, productWords } from '../ui/kit';

const all = [{ id: 'best', en: 'Top sellers', hi: 'ज़्यादा बिकने वाला' }, ...shelves];
export const face: Record<string, string> = { best: 'maggi', snack: 'parle', staple: 'rice', dairy: 'milk', drink: 'cola', wash: 'surf', other: 'match' };

export function Sell() {
  const { d, m, now, lang, L } = useShop();
  const { arg } = useRoute();
  const cart = useStore((s) => s.cart);
  const [q, setQ] = useState('');
  const [loose, setLoose] = useState<Product | null>(null);
  const best = useMemo(() => d.products.filter((p) => m.rate.get(p.id)).sort((a, b) => m.rate.get(b.id)! * b.price - m.rate.get(a.id)! * a.price).slice(0, 16), [d.products, m]);
  const cats = all.filter((c) => (c.id === 'best' ? best.length : d.products.some((p) => p.shelf === c.id)));
  const cat = cats.find((c) => c.id === arg) ?? cats[0];
  const items = q ? d.products.filter((p) => matches(q, productWords(p))) : cat?.id === 'best' ? best : d.products.filter((p) => p.shelf === cat?.id);
  const count = Object.keys(cart).length;
  return (
    <div className="sell">
      <h1 className="sr">{L('New bill', 'नया बिल')}</h1>
      <div className="searchbar"><Search value={q} onChange={setQ} label={L('Search item', 'सामान खोजें')} auto={arg === 'search'} /><button className="round scanbtn" onClick={() => useStore.setState({ scan: 'sell' })} aria-label={L('Scan barcode', 'बारकोड स्कैन करें')}><Icon.scan /></button><VoiceBar mode="sell" /></div>
      <nav className="cats" aria-label={L('Categories', 'श्रेणियां')}>{cats.map((c) => {
        const p = d.products.find((x) => x.id === face[c.id]) ?? d.products.find((x) => x.shelf === c.id) ?? d.products[0];
        return <a key={c.id} href={'#/sell/' + c.id} aria-current={!q && c.id === cat?.id ? 'true' : undefined} onClick={() => setQ('')}><i style={{ background: aisle[p.shelf] }}><Pic p={p} size={50} /></i><span>{nameOf(c, lang)}</span></a>;
      })}</nav>
      <section className="aisle">
        <div className="head"><h2>{q ? L('Search results', 'खोज के नतीजे') : cat ? nameOf(cat, lang) : ''}</h2><span>{L(`${items.length} items`, `${items.length} सामान`)}</span></div>
        {items.length ? <div className="grid">{items.map((p) => <Card key={p.id} p={p} onLoose={() => setLoose(p)} now={now} />)}</div>
          : <p className="none">{L(`No item called "${q}". Add it from Stock.`, `"${q}" नहीं मिला। माल में जाकर जोड़ें।`)}</p>}
      </section>
      <aside className="side"><h2>{L('Bill', 'बिल')}</h2><Bill /></aside>
      {count > 0 && <button className="cartbar" onClick={() => useStore.setState({ billOpen: true })}><Icon.bag /><span><b>{rs(cartTotal(d, cart, now))}</b><small>{L(`${count} ${count === 1 ? 'item' : 'items'}`, `${count} सामान`)}</small></span><strong>{L('View bill', 'बिल देखें')}</strong></button>}
      {loose && <Loose p={loose} onClose={() => setLoose(null)} />}
    </div>
  );
}

function Card({ p, onLoose, now }: { p: Product; onLoose: () => void; now: number }) {
  const { lang, L } = useShop();
  const n = useStore((s) => s.cart[p.id]);
  const { setQty } = useStore.getState();
  const have = inHand(p, now), out = p.counted && have <= 0, price = priceOf(p, now), pc = p.unit === 'pc';
  const bump = (by: number) => setQty(p.id, (useStore.getState().cart[p.id] ?? 0) + by);
  const name = nameOf(p, lang), add = () => (pc ? bump(1) : onLoose());
  return (
    <article className={'card' + (out ? ' out' : '')}>
      <button className="shot" style={{ background: aisle[p.shelf] }} onClick={add} aria-label={L(`Add ${p.en}`, `${p.hi} जोड़ें`)}><Pic p={p} size={116} />
        {price < p.price && <span className="offbadge">{L(`${rsExact(p.price - price)} OFF`, `${rsExact(p.price - price)} छूट`)}</span>}
        {out && <span className="outbadge">{L('Out of stock', 'स्टॉक खत्म')}</span>}</button>
      <h3>{name}</h3>
      <small>{p.counted && !out ? L(`${qtyText(have, p.unit, lang)} in stock`, `स्टॉक ${qtyText(have, p.unit, lang)}`) : '\u00a0'}</small>
      <p className="price"><b>{rsExact(price)}</b>{!pc && <span>/{p.unit === 'kg' ? L('kg', 'किलो') : L('litre', 'लीटर')}</span>}{price < p.price && <s>{rsExact(p.price)}</s>}</p>
      {n ? pc ? <div className="qty"><button onClick={() => bump(-1)} aria-label={L(`Less ${p.en}`, `${p.hi} कम करें`)}>−</button><b>{n}</b><button onClick={() => bump(1)} aria-label={L(`More ${p.en}`, `${p.hi} बढ़ाएं`)}>+</button></div>
        : <button className="qty one" onClick={onLoose}><b>{qtyText(n, p.unit, lang)}</b></button>
        : <button className="add" onClick={add}>{L('ADD', 'जोड़ें')}</button>}
    </article>
  );
}

export function BillSheet() {
  const { L } = useShop();
  return <Sheet title={L('Bill', 'बिल')} onClose={() => useStore.setState({ billOpen: false })}><Bill /></Sheet>;
}

function Loose({ p, onClose }: { p: Product; onClose: () => void }) {
  const { now, lang, L } = useShop();
  const { cart, setQty } = useStore();
  const price = priceOf(p, now);
  const [money, setMoney] = useState<number | null>(null);
  const [wt, setWt] = useState<number | null>(cart[p.id] ?? null);
  const put = (q: number) => { setQty(p.id, q); onClose(); };
  return (
    <Sheet title={`${nameOf(p, lang)}, ${rsExact(price)}/${p.unit === 'kg' ? L('kg', 'किलो') : L('litre', 'लीटर')}`} onClose={onClose}>
      <h3>{L('By weight', 'वज़न से')}</h3>
      <div className="keys">{[0.25, 0.5, 1, 2, 5].map((q) => <button key={q} onClick={() => put(q)}>{qtyText(q, p.unit, lang)}</button>)}</div>
      <h3>{L('By rupees', 'रुपये से')}</h3>
      <div className="keys">{[10, 20, 30, 50, 100].map((r) => <button key={r} onClick={() => put(r3(r / price))}>{rs(r)}</button>)}</div>
      <div className="two">
        <Num label={L('Other weight', 'दूसरा वज़न')} value={wt} suffix={p.unit === 'kg' ? L('kg', 'किलो') : L('litre', 'लीटर')} onChange={(v) => { setWt(v); setMoney(null); }} />
        <Num label={L('Other amount', 'दूसरी रकम')} value={money} prefix="₹" onChange={(v) => { setMoney(v); setWt(v ? r3(v / price) : null); }} />
      </div>
      <button className="btn" disabled={!wt} onClick={() => put(wt!)}>{L('Put on bill', 'बिल में डालें')}</button>
    </Sheet>
  );
}

function Bill() {
  const { d, now, lang, L } = useShop();
  const { cart, cartCust, cartName, note, coupon, setQty, clearCart, act } = useStore();
  const [code, setCode] = useState<string | null>(null);
  const [ask, setAsk] = useState<'khata' | 'upi' | null>(null);
  const [edit, setEdit] = useState<Product | null>(null);
  const ids = Object.keys(cart);
  const full = cartTotal(d, cart, now), off = coupon ? couponOff(d, cart, coupon, now) : null, total = full - (off?.amt ?? 0);
  const who = cartCust ? d.customers.find((c) => c.id === cartCust)?.name : cartName;
  if (!ids.length) return <p className="none">{L('No items yet. Tap ADD on goods, or press Speak.', 'अभी कुछ नहीं। सामान पर जोड़ें दबाएं, या बोलें।')}</p>;

  const pay = (how: Pay, cust?: string, newName?: string, phone?: string) => {
    const t = Date.now(), id = cust ?? (newName ? 'c' + uid() : undefined);
    const name = newName ?? d.customers.find((c) => c.id === cust)?.name;
    const note50 = [50, 100, 200, 500].find((n) => n > total);
    const msg = how === 'khata' ? L(`${rs(total)} written on ${name}'s khata`, `${name} के खाते में ${rs(total)} लिखे`)
      : how === 'upi' ? L(`${rs(total)} UPI sale saved`, `${rs(total)} यूपीआई बिक्री लिखी`)
        : L(`${rs(total)} cash sale saved.`, `${rs(total)} नकद बिक्री लिखी।`) + (note50 ? L(` From ${rs(note50)}, give back ${rs(note50 - total)}.`, ` ${rs(note50)} में से ${rs(note50 - total)} लौटाएं।`) : '');
    act((x) => {
      const y = newName ? { ...x, customers: [...x.customers, { id: id!, name: newName, phone, auto: phone ? 7 : undefined }] } : x;
      return sell(y, cart, how, how === 'khata' ? id : undefined, t, coupon);
    }, msg, noCart);
  };

  return (
    <div className="bill">
      {note && <p className="note" role="status">{note}</p>}
      <ul className="rows">{ids.map((id) => {
        const p = d.products.find((x) => x.id === id);
        if (!p) return null;
        const by = p.unit === 'pc' ? 1 : 0.25;
        const short = p.counted && inHand(p, now) < cart[id];
        return (
          <li key={id}><Pic p={p} size={44} />
            <div className="grow"><b>{nameOf(p, lang)}</b><small className={short ? 'red' : ''}>{short ? L(`Book says ${qtyText(inHand(p, now), p.unit, lang)} left`, `कॉपी में ${qtyText(inHand(p, now), p.unit, lang)} ही है`) : rs(lineAmount(p, cart[id], now))}</small></div>
            <div className="step">
              <button onClick={() => setQty(id, r3(cart[id] - by))} aria-label={L(`Less ${p.en}`, `${p.hi} कम करें`)}>−</button>
              <button className="v" onClick={() => setEdit(p)}>{qtyText(cart[id], p.unit, lang)}</button>
              <button onClick={() => setQty(id, r3(cart[id] + by))} aria-label={L(`More ${p.en}`, `${p.hi} बढ़ाएं`)}>+</button>
            </div>
          </li>
        );
      })}</ul>
      {coupon && off ? <p className="who">{off.why ? { none: L('This coupon does not exist.', 'यह कूपन नहीं है।'), old: L('This coupon has ended.', 'यह कूपन खत्म हो चुका है।'), min: L(`${coupon} needs a bill of ${rs(off.c?.min ?? 0)}.`, `${coupon} के लिए ${rs(off.c?.min ?? 0)} का बिल चाहिए।`), goods: L(`${coupon} does not work on these goods.`, `${coupon} इस सामान पर नहीं लगता।`) }[off.why] : L(`${coupon}: ${rs(off.amt)} off`, `${coupon}: ${rs(off.amt)} छूट`)} <button className="link" onClick={() => useStore.setState({ coupon: null })}>{L('Remove', 'हटाएं')}</button></p>
        : !!d.coupons?.length && (code === null ? <button className="link" onClick={() => setCode('')}>{L('Use a coupon', 'कूपन लगाएं')}</button>
          : <form className="inline" onSubmit={(e) => { e.preventDefault(); useStore.setState({ coupon: code.trim().toUpperCase() }); setCode(null); }}><Text auto label={L('Coupon code', 'कूपन कोड')} value={code} onChange={setCode} /><button className="btn" disabled={!code.trim()}>{L('Apply', 'लगाएं')}</button></form>)}
      <div className="total"><span>{L('Total', 'कुल')}{off?.amt ? <s>{rs(full)}</s> : null}</span><b>{rs(total)}</b></div>
      {who && <p className="who">{L(`For ${who}`, `${who} के लिए`)} <button className="link" onClick={() => useStore.setState({ cartCust: null, cartName: null })}>{L('Remove', 'हटाएं')}</button></p>}
      <div className={'pays' + (who ? ' named' : '')}>
        {who && <button className="btn lal" onClick={() => pay('khata', cartCust ?? undefined, cartCust ? undefined : cartName ?? undefined)}>{L(`Write on ${who}'s khata`, `${who} के खाते में लिखें`)}</button>}
        <button className="btn" onClick={() => pay('cash')}>{L('Cash', 'नकद')}</button>
        <button className="btn" onClick={() => setAsk('upi')}>UPI</button>
        {!who && <button className="btn lal" onClick={() => setAsk('khata')}>{L('Khata', 'उधार')}</button>}
      </div>
      <button className="link wide" onClick={clearCart}>{L('Clear bill', 'बिल साफ़ करें')}</button>
      {ask === 'khata' && <PickCustomer onClose={() => setAsk(null)} onPick={(c: Customer) => pay('khata', c.id)} onNew={(n, ph) => pay('khata', undefined, n, ph)} />}
      {ask === 'upi' && <Upi total={total} onClose={() => setAsk(null)} onPaid={() => pay('upi')} />}
      {edit && (edit.unit === 'pc' ? <Count p={edit} onClose={() => setEdit(null)} /> : <Loose p={edit} onClose={() => setEdit(null)} />)}
    </div>
  );
}

function Count({ p, onClose }: { p: Product; onClose: () => void }) {
  const { lang, L } = useShop();
  const { cart, setQty } = useStore();
  const [n, setN] = useState<number | null>(cart[p.id]);
  return <Sheet title={nameOf(p, lang)} onClose={onClose}><form onSubmit={(e) => { e.preventDefault(); setQty(p.id, Math.round(n ?? 0)); onClose(); }}><Num auto label={L('How many', 'कितने')} value={n} onChange={setN} /><button className="btn">{L('Done', 'हो गया')}</button></form></Sheet>;
}

function Upi({ total, onClose, onPaid }: { total: number; onClose: () => void; onPaid: () => void }) {
  const { d, L } = useShop();
  const act = useStore((s) => s.act);
  const [id, setId] = useState('');
  const upi = d.shop.upi;
  const svg = useMemo(() => (upi ? qrSvg({ s: d.shop.name, u: upi, a: total }) : ''), [upi, total, d.shop.name]);
  return (
    <Sheet title={L(`Take ${rs(total)} by UPI`, `यूपीआई से ${rs(total)} लें`)} onClose={onClose}>
      {upi ? <><div className="qr" role="img" aria-label={L('QR code to pay', 'भुगतान का क्यूआर कोड')} dangerouslySetInnerHTML={{ __html: svg }} /><p className="hint mid">{upi}</p></>
        : <form className="setupi" onSubmit={(e) => { e.preventDefault(); act((x) => ({ ...x, shop: { ...x.shop, upi: id.trim() } })); }}>
          <Text label={L('Your UPI ID, to show a QR with the amount', 'आपकी यूपीआई आईडी, रकम वाला क्यूआर दिखाने के लिए')} value={id} onChange={setId} placeholder="name@bank" inputMode="email" />
          <button className="btn plain" disabled={!/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(id.trim())}>{L('Save and show QR', 'सेव करके क्यूआर दिखाएं')}</button>
        </form>}
      <button className="btn" onClick={onPaid}>{L('Money received', 'पैसे मिल गए')}</button>
      <p className="hint">{L('Check your UPI app or soundbox first. This app cannot see your bank.', 'पहले अपना यूपीआई ऐप या साउंडबॉक्स देख लें। यह ऐप आपका बैंक नहीं देख सकता।')}</p>
    </Sheet>
  );
}
