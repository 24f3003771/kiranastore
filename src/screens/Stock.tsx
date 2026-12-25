import { useEffect, useMemo, useRef, useState } from 'react';
import { useShop } from '../ctx';
import { aisle, shelves, starter } from '../lib/catalog';
import { findProduct } from '../lib/parse';
import { buyJobs, buyQty, cover, daysLeft, expired, expiryJobs, fefo, inHand } from '../lib/predict';
import { receive, setStock } from '../lib/shop';
import { addDays, dateText, dayKey, daysBetween, fromKey, nameOf, qtyText, r3, rs, rsExact, uid, unitText } from '../lib/util';
import { back, go, useStore, type Unmatched } from '../store';
import type { Product, Shelf, Unit } from '../types';
import { Icon, Pic, stockPhoto } from '../ui/Art';
import { Num, PickProduct, Search, Sheet, Text, Top, matches, productWords } from '../ui/kit';
import { waLink } from '../lib/remind';
import { offerOn } from '../lib/predict';
import { CodeReader } from '../ui/Scan';
import { VoiceBar } from '../ui/Voice';
import { CutSheet } from './Offers';

export function Stock() {
  const { d, m, now, lang, L } = useShop();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'low' | 'exp'>('all');
  const [add, setAdd] = useState(false);
  const low = useMemo(() => new Map(buyJobs(d, m).map((j) => [j.p.id, j])), [d, m]);
  const exp = useMemo(() => new Map(expiryJobs(d, m).map((j) => [j.p.id, j])), [d, m]);
  const list = d.products.filter((p) => (tab === 'all' || (tab === 'low' ? low : exp).has(p.id)) && matches(q, productWords(p)))
    .sort((a, b) => Number(low.has(b.id)) - Number(low.has(a.id)) || (daysLeft(m, a) ?? 99) - (daysLeft(m, b) ?? 99));
  return (
    <div className="page">
      <Top title={L('Stock', 'माल')} />
      <div className="acts"><a className="btn" href="#/receive">{L('Stock came in', 'माल आया')}</a><a className="btn plain" href="#/list">{L('Buying list', 'खरीद की सूची')}</a></div>
      <Search value={q} onChange={setQ} label={L('Search item', 'सामान खोजें')} />
      <div className="tabs" role="group" aria-label={L('Show', 'दिखाएं')}>
        <button aria-pressed={tab === 'all'} onClick={() => setTab('all')}>{L('All', 'सब')} {d.products.length}</button>
        <button aria-pressed={tab === 'low'} onClick={() => setTab('low')}>{L('Running out', 'खत्म हो रहा')} {low.size}</button>
        <button aria-pressed={tab === 'exp'} onClick={() => setTab('exp')}>{L('Expiring', 'तारीख पास')} {exp.size}</button>
      </div>
      <ul className="rows goodsrows">{list.map((p) => {
        const have = inHand(p, now), n = daysLeft(m, p), e = exp.get(p.id);
        return <li key={p.id}><a href={'#/stock/' + p.id}><Pic p={p} size={50} />
          <span className="grow"><b>{nameOf(p, lang)}</b><small className={low.has(p.id) ? 'neelt' : ''}>
            {!p.counted ? L('Stock not entered', 'माल नहीं लिखा') : have <= 0 ? L('Finished', 'खत्म') : n === null ? (low.has(p.id) ? L('Running low', 'कम बचा है') : L('In stock', 'माल है')) : n === 0 ? L('Will run out today', 'आज खत्म हो जाएगा') : n >= 30 ? L('Enough for a month', 'महीने भर का है') : L(`Enough for ${n} ${n === 1 ? 'day' : 'days'}`, `${n} दिन चलेगा`)}
            {e && <mark>{e.days < 0 ? L('Expired', 'तारीख निकली') : L(`Expires in ${e.days} d`, `${e.days} दिन में तारीख`)}</mark>}</small></span>
          <span className="amt">{p.counted ? qtyText(have, p.unit, lang) : ''}</span></a></li>;
      })}</ul>
      {!list.length && <p className="none">{q ? L('No item with this name.', 'इस नाम का सामान नहीं है।') : L('Nothing here. All good.', 'यहां कुछ नहीं। सब ठीक है।')}</p>}
      <button className="btn plain" onClick={() => setAdd(true)}>{L('Add a new item', 'नया सामान जोड़ें')}</button>
      {add && <ItemForm onClose={() => setAdd(false)} onSaved={(id) => { setAdd(false); go('stock/' + id); }} start={{ en: q }} />}
    </div>
  );
}

export function Item({ id }: { id: string }) {
  const { d, m, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const p = d.products.find((x) => x.id === id);
  const [count, setCount] = useState<number | null>(p?.counted ? inHand(p, now) : null);
  const [edit, setEdit] = useState(false), [cut, setCut] = useState(false);
  const have = p ? inHand(p, now) : 0;
  useEffect(() => { setCount(p?.counted ? have : null); }, [have, p?.counted]);
  if (!p) return <div className="page"><Top title={L('Not found', 'नहीं मिला')} to="stock" /><p className="none">{L('This item was removed.', 'यह सामान हटा दिया गया है।')}</p></div>;
  const n = daysLeft(m, p), rate = m.rate.get(p.id) ?? 0, name = nameOf(p, lang);
  const swap = (f: (x: Product) => Product) => (x: typeof d) => ({ ...x, products: x.products.map((y) => (y.id === id ? f(y) : y)) });
  const low = p.counted && n !== null && n <= Math.min(3, cover(p) - 1);
  return (
    <div className="page">
      <Top title={name} to="stock"><button className="link" onClick={() => setEdit(true)}>{L('Change', 'बदलें')}</button></Top>
      <div className="itemtop"><i style={{ background: aisle[p.shelf] }}><Pic p={p} size={132} /></i><div>
        <p className="huge">{have > 0 ? L(`${qtyText(have, p.unit, lang)} left`, `${qtyText(have, p.unit, lang)} बचा`) : p.counted ? L('Finished', 'खत्म') : L('Stock not entered', 'माल नहीं लिखा')}</p>
        <p>{n === null ? L('Not enough sales yet to predict.', 'अंदाज़े के लिए अभी बिक्री कम है।') : L(`Sells about ${qtyText(Math.max(0.1, Math.round(rate * 10) / 10), p.unit, lang)} a day.${have > 0 ? ` Enough for ${n === 0 ? 'today only' : n >= 30 ? 'a month' : n + (n === 1 ? ' day' : ' days')}.` : ''}`, `रोज़ लगभग ${qtyText(Math.max(0.1, Math.round(rate * 10) / 10), p.unit, lang)} बिकता है।${have > 0 ? (n === 0 ? ' सिर्फ़ आज चलेगा।' : n >= 30 ? ' महीने भर चलेगा।' : ` ${n} दिन चलेगा।`) : ''}`)}</p>
        <p>{L(`Sell ${rsExact(p.price)}, cost ${rsExact(p.cost)}`, `बिक्री ${rsExact(p.price)}, खरीद ${rsExact(p.cost)}`)}</p>
        {p.offer && fromKey(p.offer.until) >= fromKey(dayKey(now)) && <p><mark>{L(`Offer ${rsExact(p.offer.price)} until ${dateText(fromKey(p.offer.until), lang)}`, `${dateText(fromKey(p.offer.until), lang)} तक ${rsExact(p.offer.price)}`)}</mark> {p.offer.auto && L('Automatic', 'अपने आप')}</p>}
      </div></div>
      {low && !(id in d.list) && <button className="btn neel" onClick={() => act((x) => ({ ...x, list: { ...x.list, [id]: buyQty(m, p) } }), L(`${name} is on the buying list`, `${name} सूची में जुड़ा`))}>{L(`Put ${qtyText(buyQty(m, p), p.unit, lang)} on buying list`, `${qtyText(buyQty(m, p), p.unit, lang)} सूची में डालें`)}</button>}
      <button className="btn plain" onClick={() => setCut(true)}>{offerOn(p, now) ? L('Change discount', 'छूट बदलें') : L('Give a discount', 'छूट लगाएं')}</button>
      {cut && <CutSheet p={p} onClose={() => setCut(false)} />}
      <h2>{L('Counted the shelf?', 'गिनकर देखा?')}</h2>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); if (count !== null) act(swap((x) => setStock(x, count, Date.now())), L(`${name} set to ${qtyText(count, p.unit, lang)}`, `${name} अब ${qtyText(count, p.unit, lang)}`)); }}>
        <Num label={L('Right quantity', 'सही मात्रा')} value={count} onChange={setCount} suffix={unitText(p.unit, lang)} /><button className="btn" disabled={count === null || (p.counted && count === have)}>{L('Correct it', 'ठीक करें')}</button>
      </form>
      {p.batches.length > 0 && <><h2>{L('Packs and dates', 'माल और तारीख')}</h2>
        <ul className="rows">{fefo(p.batches).map((b) => {
          const left = b.exp ? daysBetween(now, fromKey(b.exp)) : null;
          return <li key={b.id}><div className="grow"><b>{qtyText(b.qty, p.unit, lang)}</b>
            <small>{left === null ? L('No date written', 'तारीख नहीं लिखी') : expired(b, now) ? L('Expired', 'तारीख निकल गई') : L(`Expires ${dateText(fromKey(b.exp!), lang)}, ${left} days`, `${dateText(fromKey(b.exp!), lang)}, ${left} दिन बाकी`)}</small></div>
            <label className="datebtn"><span className="sr">{L('Expiry date', 'एक्सपायरी तारीख')}</span><input type="date" value={b.exp ?? ''} onChange={(e) => act(swap((x) => ({ ...x, batches: x.batches.map((y) => (y.id === b.id ? { ...y, exp: e.target.value || undefined } : y)) })))} /></label>
            <button className="link" onClick={() => act(swap((x) => ({ ...x, batches: x.batches.filter((y) => y.id !== b.id) })), L('Taken out of stock', 'स्टॉक से हटाया'))}>{L('Remove', 'हटाएं')}</button></li>;
        })}</ul></>}
      {edit && <ItemForm start={p} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} onRemove={() => { back('stock'); act((x) => { const list = { ...x.list }; delete list[id]; return { ...x, list, products: x.products.filter((y) => y.id !== id) }; }, L(`${name} removed`, `${name} हटाया`), { cart: {} }); }} />}
    </div>
  );
}

const plainPack: Product['art'] = { shape: 'pouch', a: '#d8392b', b: '#f5c73a' };

export function ItemForm({ start, onClose, onSaved, onRemove }: { start?: Partial<Product>; onClose: () => void; onSaved: (id: string) => void; onRemove?: () => void }) {
  const { lang, L } = useShop();
  const act = useStore((s) => s.act);
  const old = start?.id ? (start as Product) : null;
  const [name, setName] = useState(old ? nameOf(old, lang) : start?.en ?? '');
  const [price, setPrice] = useState<number | null>(start?.price ?? null);
  const [cost, setCost] = useState<number | null>(start?.cost || null);
  const [unit, setUnit] = useState<Unit>(start?.unit ?? 'pc');
  const [shelf, setShelf] = useState<Shelf>(start?.shelf ?? 'other');
  const [photo, setPhoto] = useState(start?.photo);
  const [code, setCode] = useState(start?.codes?.[0] ?? ''), [scan, setScan] = useState(false);
  const codes = [...new Set([code.replace(/\s/g, ''), ...(start?.codes?.slice(1) ?? [])])].filter(Boolean);
  const cam = useRef<HTMLInputElement>(null);
  const known = old ? null : findProduct(starter, name);
  const shown = photo ?? (old ? stockPhoto(old.id) : known && stockPhoto(known)) ?? null;
  const save = () => {
    const id = old?.id ?? 'p' + uid(), n = name.trim();
    const p: Product = old
      ? { ...old, [lang]: n, aka: old.aka, price: price!, cost: cost ?? price!, unit, shelf, photo, codes }
      : { id, en: n, hi: n, aka: [], unit, price: price!, cost: cost ?? price!, art: plainPack, photo: shown ?? undefined, shelf, lot: unit === 'pc' ? 6 : 5, min: 3, codes, batches: [] };
    act((x) => ({ ...x, products: old ? x.products.map((y) => (y.id === id ? p : y)) : [...x.products, p] }), L(`${n} saved`, `${n} सेव हुआ`));
    onSaved(id);
  };
  return (
    <Sheet title={old ? L('Change item', 'सामान बदलें') : L('New item', 'नया सामान')} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Text label={L('Name', 'नाम')} value={name} onChange={setName} auto={!old} />
        <div className="two"><Num label={L('Selling price', 'बिक्री दाम')} prefix="₹" value={price} onChange={setPrice} /><Num label={L('Your cost', 'आपकी खरीद')} prefix="₹" value={cost} onChange={setCost} /></div>
        <fieldset><legend>{L('Sold by', 'कैसे बिकता है')}</legend><div className="tabs">{(['pc', 'kg', 'l'] as Unit[]).map((u) => <button type="button" key={u} aria-pressed={unit === u} onClick={() => setUnit(u)}>{u === 'pc' ? L('Pack', 'पैकेट') : u === 'kg' ? L('Kilo', 'किलो') : L('Litre', 'लीटर')}</button>)}</div></fieldset>
        <label className="field"><span>{L('Shelf', 'शेल्फ़')}</span><span className="box"><select value={shelf} onChange={(e) => setShelf(e.target.value as Shelf)}>{shelves.map((s) => <option key={s.id} value={s.id}>{nameOf(s, lang)}</option>)}</select></span></label>
        <div className="inline"><Text label={L('Barcode', 'बारकोड')} value={code} onChange={setCode} placeholder="8901234567890" /><button type="button" className="btn plain" onClick={() => setScan(true)}><Icon.scan />{L('Scan', 'स्कैन')}</button></div>
        <fieldset><legend>{L('Picture', 'तस्वीर')}</legend><div className="ownphoto">{shown && <img src={shown} alt="" />}<button type="button" className="btn plain" onClick={() => cam.current?.click()}><Icon.camera />{shown ? L('Use my own photo', 'अपनी फ़ोटो लगाएं') : L('Take a photo of it', 'इसकी फ़ोटो खींचें')}</button>{photo && (!old || photo !== start?.photo || stockPhoto(old.id)) && <button type="button" className="link" onClick={() => setPhoto(undefined)}>{L('Remove', 'हटाएं')}</button>}
          <input ref={cam} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPhoto(await shrink(f, 320, true)); } catch { useStore.getState().say(L('This photo could not be opened.', 'यह फ़ोटो नहीं खुली।')); } }} /></div>
          <details className="choose"><summary>{L('Choose from photos', 'तैयार फ़ोटो में से चुनें')}</summary><div className="looks">{starter.map((g) => { const u = stockPhoto(g.id)!; return <button type="button" key={g.id} aria-label={nameOf(g, lang)} aria-pressed={shown === u} onClick={() => setPhoto(u)}><img src={u} alt="" width={52} height={52} loading="lazy" /></button>; })}</div></details></fieldset>
        <button className="btn" disabled={!name.trim() || !price}>{L('Save item', 'सामान सेव करें')}</button>
        {onRemove && <button type="button" className="link red wide" onClick={onRemove}>{L('Remove from shop', 'दुकान से हटाएं')}</button>}
      </form>
      {scan && <Sheet title={L('Scan the barcode', 'बारकोड स्कैन करें')} onClose={() => setScan(false)}><CodeReader onCode={(c) => { setCode(c); setScan(false); }} /></Sheet>}
    </Sheet>
  );
}

/** A first guess at the date for milk, bread and the like. The owner can change it. */
export const freshDate = (p: Product) => (p.keep ? dayKey(addDays(Date.now(), p.keep)) : undefined);

/** Shrink the photo on the phone before it is sent */
export async function shrink(f: Blob, max = 1600, square = false) {
  const img = await createImageBitmap(f);
  const c = document.createElement('canvas');
  if (square) {
    const s = Math.min(img.width, img.height);
    c.width = c.height = Math.min(max, s);
    c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.width);
    return c.toDataURL('image/jpeg', 0.8);
  }
  const k = Math.min(1, max / Math.max(img.width, img.height));
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

export function Receive() {
  const { d, lang, L } = useShop();
  const { draft, unmatched, act } = useStore();
  const [pick, setPick] = useState<'add' | Unmatched | null>(null);
  const [fresh, setFresh] = useState<Unmatched | null>(null);
  const [canRead, setCanRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { fetch('/api/read-bill').then((r) => r.json()).then((x) => setCanRead(x.ready === true)).catch(() => {}); }, []);
  const set = useStore.setState;
  const put = (key: string, x: object) => set((s) => ({ draft: s.draft.map((l) => (l.key === key ? { ...l, ...x } : l)) }));
  const addLine = (p: Product, u?: Unmatched) => set((s) => ({
    draft: [...s.draft, { key: uid(), pid: p.id, qty: u?.qty ?? p.lot, cost: u?.cost || undefined, exp: u?.exp || freshDate(p) }],
    unmatched: u ? s.unmatched.filter((y) => y.key !== u.key) : s.unmatched,
  }));

  const read = async (f?: File) => {
    if (!f) return;
    setBusy(true); setBad('');
    try {
      const r = await fetch('/api/read-bill', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: await shrink(f) }) });
      if (!r.ok) throw new Error();
      const { items } = (await r.json()) as { items: { name: string; qty: number; unit: Unit; cost: number; expiry: string }[] };
      if (!items.length) setBad(L('No goods found in this photo. Take it again in good light, or add goods below.', 'फ़ोटो में सामान नहीं मिला। रोशनी में फिर खींचें, या नीचे से जोड़ें।'));
      const lines: typeof draft = [], left: Unmatched[] = [];
      for (const i of items) {
        const pid = findProduct(d.products, i.name);
        const same = pid && d.products.find((p) => p.id === pid)!.unit === i.unit;
        if (pid && same) lines.push({ key: uid(), pid, qty: i.qty, cost: i.cost || undefined, exp: i.expiry || freshDate(d.products.find((p) => p.id === pid)!) });
        else left.push({ key: uid(), name: i.name, qty: i.qty, unit: i.unit, cost: i.cost, exp: i.expiry });
      }
      set((s) => ({ draft: [...s.draft, ...lines], unmatched: [...s.unmatched, ...left] }));
    } catch {
      setBad(L('Could not read the bill. Check the internet and try again, or add goods below.', 'बिल पढ़ा नहीं गया। इंटरनेट देखकर फिर कोशिश करें, या नीचे से जोड़ें।'));
    }
    setBusy(false);
    if (file.current) file.current.value = '';
  };

  const here = draft.filter((l) => l.want === undefined || l.ok), waiting = draft.length - here.length;
  return (
    <div className="page">
      <Top title={L('Stock came in', 'माल आया')} to="stock" />
      <div className="ways">
        <button onClick={() => setPick('add')}><Icon.stock />{L('Choose goods', 'सामान चुनें')}</button>
        <button onClick={() => useStore.setState({ scan: 'receive' })}><Icon.scan />{L('Scan barcodes', 'बारकोड स्कैन करें')}</button>
        <VoiceBar mode="receive" big />
        {canRead && <button disabled={busy} onClick={() => file.current?.click()}><Icon.camera />{busy ? L('Reading the bill', 'बिल पढ़ रहे हैं') : L('Photo of the bill', 'बिल की फ़ोटो')}</button>}
        <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => read(e.target.files?.[0])} />
      </div>
      {bad && <p className="note" role="alert">{bad}</p>}
      {unmatched.length > 0 && <><h2>{L('Which item is this?', 'यह कौन सा सामान है?')}</h2><ul className="rows">{unmatched.map((u) => (
        <li key={u.key}><div className="grow"><b>{u.name}</b><small>{qtyText(u.qty, u.unit, lang)}{u.cost ? `, ${rsExact(u.cost)}` : ''}</small></div>
          <button className="link" onClick={() => setPick(u)}>{L('Choose', 'चुनें')}</button><button className="link" onClick={() => setFresh(u)}>{L('New item', 'नया')}</button>
          <button className="link" onClick={() => set((s) => ({ unmatched: s.unmatched.filter((y) => y.key !== u.key) }))}>{L('Skip', 'छोड़ें')}</button></li>
      ))}</ul></>}
      {draft.length > 0 ? <>
        {waiting > 0 && <p className="note" role="status">{L(`${here.length} of ${draft.length} ticked. Scan, speak or tick what has come.`, `${draft.length} में से ${here.length} मिले। स्कैन करें, बोलें या निशान लगाएं।`)} <button className="link" onClick={() => set((s) => ({ draft: s.draft.map((x) => ({ ...x, ok: true })) }))}>{L('Tick all', 'सब पर निशान')}</button></p>}
        <ul className="rows came">{draft.map((l) => {
          const p = d.products.find((x) => x.id === l.pid);
          if (!p) return null;
          return <li key={l.key} className={l.want !== undefined && !l.ok ? 'wait' : ''}><button className="tickbox" aria-pressed={l.want === undefined || !!l.ok} aria-label={L(`${p.en} has come`, `${p.hi} आ गया`)} onClick={() => l.want !== undefined && put(l.key, { ok: !l.ok })}><Icon.tick /></button><Pic p={p} size={50} /><div className="grow"><b>{nameOf(p, lang)}</b>{l.want !== undefined && l.ok && l.qty !== l.want && <small className="red">{L(`Ordered ${qtyText(l.want, p.unit, lang)}`, `${qtyText(l.want, p.unit, lang)} मंगाया था`)}</small>}<div className="three">
            <Num label={unitText(p.unit, lang)} value={l.qty || null} onChange={(v) => put(l.key, { qty: v ?? 0 })} />
            <Num label={L('Cost of one', 'एक की खरीद')} prefix="₹" value={l.cost ?? p.cost} onChange={(v) => put(l.key, { cost: v ?? undefined })} />
            <label className="field"><span>{L('Expiry', 'तारीख')}</span><span className="box"><input type="date" value={l.exp ?? ''} onChange={(e) => put(l.key, { exp: e.target.value })} /></span></label>
          </div></div><button className="ic" aria-label={L(`Remove ${p.en}`, `${p.hi} हटाएं`)} onClick={() => set((s) => ({ draft: s.draft.filter((x) => x.key !== l.key) }))}><Icon.close /></button></li>;
        })}</ul>
        <p className="hint">{L('Expiry can stay empty for goods that do not spoil.', 'जो खराब नहीं होता, उसकी तारीख खाली छोड़ सकते हैं।')}</p>
        <div className="dock"><button className="btn" disabled={!here.some((l) => l.qty > 0)} onClick={() => {
          act((x) => receive(x, here), L(`${here.length} ${here.length === 1 ? 'item' : 'items'} added to stock`, `${here.length} सामान स्टॉक में जुड़े`), { draft: [] });
          if (!unmatched.length) go('stock');
        }}>{waiting ? L(`Add ${here.length} to stock, ${waiting} did not come`, `${here.length} स्टॉक में जोड़ें, ${waiting} नहीं आए`) : L('Add to stock', 'स्टॉक में जोड़ें')}</button></div>
      </> : !unmatched.length && <p className="none">{L('Add what the supplier brought, or what is on your shelf now.', 'जो सप्लायर लाया, या अभी शेल्फ़ पर जो है, उसे जोड़ें।')}</p>}
      {pick === 'add' ? <PickProduct chosen={new Set(draft.map((l) => l.pid))} onClose={() => setPick(null)}
        onPick={(p) => (draft.some((l) => l.pid === p.id) ? set((s) => ({ draft: s.draft.filter((l) => l.pid !== p.id) })) : addLine(p))} />
        : pick && <PickProduct onClose={() => setPick(null)} onPick={(p) => { addLine(p, pick); setPick(null); }} />}
      {fresh && <ItemForm start={{ en: fresh.name, unit: fresh.unit, cost: fresh.cost || undefined }} onClose={() => setFresh(null)} onSaved={(id) => { const p = useStore.getState().data!.products.find((x) => x.id === id); if (p) addLine(p, fresh); setFresh(null); }} />}
    </div>
  );
}

export function BuyList() {
  const { d, m, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const rows = Object.entries(d.list).flatMap(([id, qty]) => { const p = d.products.find((x) => x.id === id); return p ? [{ p, qty }] : []; });
  const more = buyJobs(d, m).filter((j) => !(j.p.id in d.list));
  const cost = rows.reduce((s, r) => s + r.qty * r.p.cost, 0);
  const put = (id: string, qty: number) => useStore.getState().act((x) => { const list = { ...x.list }; if (qty > 0) list[id] = r3(qty); else delete list[id]; return { ...x, list }; });
  const unit = (p: Product) => (p.unit === 'pc' ? L('pcs', 'पीस') : '');
  const text = `${d.shop.name}\n${rows.map((r) => `${nameOf(r.p, lang)}: ${qtyText(r.qty, r.p.unit, lang)} ${unit(r.p)}`.trim()).join('\n')}`;
  return (
    <div className="page">
      <Top title={L('Buying list', 'खरीद की सूची')} to="stock" />
      {rows.length ? <>
        <ul className="rows">{rows.map(({ p, qty }) => (
          <li key={p.id}><Pic p={p} size={50} /><div className="grow"><b>{nameOf(p, lang)}</b><small>{L(`about ${rs(qty * p.cost)}`, `लगभग ${rs(qty * p.cost)}`)}</small></div>
            <div className="step"><button onClick={() => put(p.id, qty - p.lot)} aria-label={L(`Less ${p.en}`, `${p.hi} कम करें`)}>−</button><span className="v">{qtyText(qty, p.unit, lang)}</span><button onClick={() => put(p.id, qty + p.lot)} aria-label={L(`More ${p.en}`, `${p.hi} बढ़ाएं`)}>+</button></div></li>
        ))}</ul>
        <div className="total"><span>{L('Carry about', 'लगभग लगेंगे')}</span><b>{rs(cost)}</b></div>
        <a className="btn" target="_blank" rel="noreferrer" href={waLink(text)}>{L('Send list on WhatsApp', 'सूची व्हाट्सऐप पर भेजें')}</a>
        <button className="btn plain" onClick={() => { useStore.setState((s) => ({ draft: [...s.draft, ...rows.filter((r) => !s.draft.some((x) => x.pid === r.p.id)).map((r) => ({ key: uid(), pid: r.p.id, qty: r.qty, want: r.qty, ok: false, exp: freshDate(r.p) }))] })); go('receive'); }}>{L('Check what has come', 'आया माल मिलाएं')}</button>
      </> : <p className="none">{L('The list is empty.', 'सूची खाली है।')}</p>}
      {more.length > 0 && <><div className="head"><h2>{L('Running out', 'खत्म हो रहा है')}</h2><button className="link" onClick={() => act((x) => ({ ...x, list: { ...x.list, ...Object.fromEntries(more.map((j) => [j.p.id, j.qty])) } }), L(`${more.length} items added`, `${more.length} सामान जोड़े`))}>{L('Add all', 'सब जोड़ें')}</button></div>
        <ul className="rows">{more.map((j) => <li key={j.p.id}><Pic p={j.p} size={48} /><div className="grow"><b>{nameOf(j.p, lang)}</b><small>{L(`${qtyText(inHand(j.p, now), j.p.unit, lang)} left, buy ${qtyText(j.qty, j.p.unit, lang)}`, `${qtyText(inHand(j.p, now), j.p.unit, lang)} बचा, ${qtyText(j.qty, j.p.unit, lang)} मंगाएं`)}</small></div><button className="link" onClick={() => put(j.p.id, j.qty)}>{L('Add', 'जोड़ें')}</button></li>)}</ul></>}
    </div>
  );
}
