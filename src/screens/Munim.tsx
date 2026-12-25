import { useEffect, useRef, useState } from 'react';
import { useShop } from '../ctx';
import { apply, brief, checkActs, plan, think, type Act, type Line, type Reply } from '../lib/agent';
import { aisle } from '../lib/catalog';
import { cutPrice } from '../lib/promo';
import { cartTotal } from '../lib/shop';
import { canListen, speak, useSpeech } from '../lib/speech';
import { bestGuess } from '../lib/voice';
import { Ear } from '../ui/Voice';
import { shelves } from '../lib/catalog';
import { nameOf, qtyText, rs, rsExact, uid } from '../lib/util';
import { go, noCart, useStore, type Msg } from '../store';
import type { Pay } from '../types';
import { freshDate } from './Stock';
import { Icon, Logo, Pic } from '../ui/Art';
import { Top } from '../ui/kit';
import { Face } from './Remind';

export function Munim() {
  const { d, m, now, lang, L } = useShop();
  const { chat, listen, server } = useStore();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const put = (x: Omit<Msg, 'id'>) => useStore.setState((s) => ({ chat: [...s.chat, { id: uid(), ...x }].slice(-40) }));

  const send = async (t: string, spoken = false) => {
    if (!t.trim() || busy) return;
    setText(''); put({ mine: true, text: t.trim() });
    const { data } = useStore.getState();
    let r: Reply = think(t, data!, m, lang);
    if ((r.lost || r.unsure) && server.ai) {
      setBusy(true);
      try {
        const a = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t.trim(), lang, shop: brief(data!, m) }) });
        if (a.ok) { const j = await a.json(); const acts = checkActs(j.actions, data!, m);
          // A half-understood message keeps the phone's own card unless the online AI has a better one.
          if (acts.length || !r.unsure)
          // If nothing it proposed made sense, do not show a reply that sounds as if it was done.
          r = { text: j.actions?.length && !acts.length ? L('I did not get all of that. Say the item, how many, and for whom.', 'पूरी बात समझ नहीं आई। सामान, कितना और किसके लिए, यह बोलें।') : String(j.reply), acts }; }
      } catch { /* offline: keep the phone's own answer */ }
      setBusy(false);
    }
    put({ text: r.text, acts: r.acts, go: r.go });
    if (spoken && r.text) speak(r.text, lang);
  };
  const sp = useSpeech((t) => send(t, true), { pick: (a) => bestGuess(a, d) });
  useEffect(() => { if (listen) { useStore.setState({ listen: false }); if (canListen) sp.start(); } }, [listen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!useStore.getState().chat.length) { const p = plan(d, m, lang); put({ text: p.text, acts: p.acts }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (chat.length > 1) end.current?.scrollIntoView({ block: 'end' }); }, [chat.length, busy]);

  const trouble = sp.trouble && {
    denied: L('The mic is blocked. Allow it in browser settings, or type.', 'माइक बंद है। ब्राउज़र सेटिंग में चालू करें, या लिखें।'),
    network: L('Listening needs internet. Type instead.', 'सुनने के लिए इंटरनेट चाहिए। लिख दें।'),
    silent: L('Heard nothing. Press the mic and speak again.', 'कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलें।'),
  }[sp.trouble];
  const tries = lang === 'hi'
    ? ['आज क्या करना है?', 'दो किलो चीनी और एक पारले-जी', 'सबको याद दिलाओ', 'आज कितना बिका?', '24 मैगी आया', 'ग्राहक सुरेश 98765 43210 जोड़ें']
    : ['What should I do today?', '2 kilo sugar and one Parle-G', 'Remind everyone', 'How much sold today?', '24 Maggi came', 'Add customer Suresh 98765 43210'];

  return (
    <div className="page munim">
      <Top title={L('Munim', 'मुनीम')} to="today"><span className="sub">{server.ai ? L('Online AI is on', 'ऑनलाइन एआई चालू') : L('Works on this phone', 'इसी फ़ोन पर चलता है')}</span></Top>
      <div className="talk" role="log" aria-live="polite">
        {chat.map((x) => x.mine ? <p key={x.id} className="mine">{x.text}</p> : <div key={x.id} className="his"><Logo size={30} /><div>
          {x.text && <p>{x.text}</p>}
          {x.acts?.map((a, i) => <Todo key={i} a={a} msg={x} i={i} />)}
          {x.go && <button className="btn plain" onClick={() => go(x.go!)}>{L('Show me', 'दिखाएं')}</button>}
        </div></div>)}
        {busy && <p className="hint">{L('Thinking', 'सोच रहे हैं')}</p>}
        <div ref={end} className="end" />
      </div>
      <div className="ask">
        {(sp.on || trouble) && <p className="live" role="status">{sp.on ? sp.live || L('Listening. Say what was sold, or ask.', 'सुन रहे हैं। बिक्री बताएं, या पूछें।') : trouble}</p>}
        {sp.on && <Ear />}
        {server.ai && chat.length < 2 && <p className="hint">{L('Questions this phone cannot answer go to the online AI with your stock, sales and customer balances. Phone numbers are not sent.', 'जो सवाल फ़ोन नहीं समझता, वह ऑनलाइन एआई को जाता है, साथ में स्टॉक, बिक्री और ग्राहकों का बाकी भी। फ़ोन नंबर नहीं जाते।')}</p>}
        <div className="tries">{tries.map((t) => <button key={t} onClick={() => send(t)}>{t}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label className="box"><span className="sr">{L('Tell the munim', 'मुनीम को बताएं')}</span><input value={text} onChange={(e) => setText(e.target.value)} placeholder={L('Tell or ask', 'बताएं या पूछें')} autoComplete="off" enterKeyHint="send" /></label>
          {text.trim() || !canListen ? <button className="round" aria-label={L('Send', 'भेजें')} disabled={!text.trim()}><Icon.send /></button>
            : <button type="button" className={'round' + (sp.on ? ' on' : '')} onClick={sp.on ? sp.stop : sp.start} aria-label={sp.on ? L('Stop', 'रुकें') : L('Speak', 'बोलें')}><Icon.mic /></button>}
        </form>
      </div>
      <span hidden>{now}</span>
    </div>
  );
}

/** One proposed job. Nothing is written until its button is pressed. */
function Todo({ a, msg, i }: { a: Act; msg: Msg; i: number }) {
  const { d, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const done = msg.done?.includes(i);
  const find = (id: string) => d.products.find((p) => p.id === id);
  const who = 'cust' in a || 'newName' in a ? d.customers.find((c) => c.id === (a as { cust?: string }).cust)?.name ?? (a as { newName?: string }).newName : undefined;
  const ticked = () => useStore.getState().chat.map((x) => (x.id === msg.id ? { ...x, done: [...(x.done ?? []), i] } : x));
  const run = (say: string, pay?: Pay) => act((x) => apply(x, a, Date.now(), pay), say, { chat: ticked() });
  const goods = (l: Line[], price?: (id: string) => string) => <ul className="lines">{l.slice(0, 5).map((x) => { const p = find(x.pid); return p && <li key={x.pid}><i style={{ background: aisle[p.shelf] }}><Pic p={p} size={36} /></i><span>{nameOf(p, lang)}</span><b>{price ? price(x.pid) : qtyText(x.qty, p.unit, lang)}</b></li>; })}{l.length > 5 && <li className="more">{L(`and ${l.length - 5} more`, `और ${l.length - 5}`)}</li>}</ul>;
  let title = '', body = null, buttons = null;

  if (a.do === 'sale') {
    const cart: Record<string, number> = {};
    for (const l of a.lines) cart[l.pid] = (cart[l.pid] ?? 0) + l.qty;
    const total = rs(cartTotal(d, cart, now));
    title = who ? L(`Bill for ${who}, ${total}`, `${who} का बिल, ${total}`) : L(`Bill, ${total}`, `बिल, ${total}`);
    body = goods(a.lines);
    buttons = <>
      {who && a.pay !== 'cash' && a.pay !== 'upi' ? <button className="btn" onClick={() => run(L(`${total} written on ${who}'s khata`, `${who} के खाते में ${total} लिखे`), 'khata')}>{L('Write on khata', 'खाते में लिखें')}</button>
        : <button className="btn" onClick={() => run(a.pay === 'upi' ? L(`${total} UPI sale saved`, `${total} यूपीआई बिक्री लिखी`) : L(`${total} cash sale saved`, `${total} नकद बिक्री लिखी`), a.pay === 'upi' ? 'upi' : 'cash')}>{a.pay === 'upi' ? L('UPI received', 'यूपीआई मिला') : L('Cash received', 'नकद मिला')}</button>}
      <button className="btn plain" onClick={() => { useStore.setState((s) => { const c = { ...s.cart }; for (const [k, q] of Object.entries(cart)) c[k] = Math.round(((c[k] ?? 0) + q) * 1000) / 1000; return { ...noCart, cart: c, cartCust: a.cust ?? null, cartName: a.newName ?? null, billOpen: true, chat: ticked() }; }); go('sell'); }}>{L('Open bill', 'बिल खोलें')}</button></>;
  } else if (a.do === 'stock') {
    title = L('Stock came in', 'माल आया'); body = goods(a.lines);
    buttons = <><button className="btn" onClick={() => act((x) => apply(x, { ...a, lines: a.lines.map((l) => ({ ...l, exp: freshDate(find(l.pid)!) })) }, Date.now()), L('Added to stock', 'स्टॉक में जुड़ा'), { chat: ticked() })}>{L('Add to stock', 'स्टॉक में जोड़ें')}</button>
      <button className="btn plain" onClick={() => { useStore.setState((s) => ({ draft: [...s.draft, ...a.lines.map((l) => ({ ...l, key: uid(), exp: freshDate(find(l.pid)!) }))], chat: ticked() })); go('receive'); }}>{L('Add cost and date', 'दाम और तारीख लिखें')}</button></>;
  } else if (a.do === 'order') {
    title = L(`Put ${a.lines.length} ${a.lines.length === 1 ? 'item' : 'items'} on the buying list`, `${a.lines.length} सामान खरीद सूची में डालें`); body = goods(a.lines);
    buttons = <button className="btn" onClick={() => run(L(`${a.lines.length} items on the buying list`, `${a.lines.length} सामान सूची में`))}>{L('Put on list', 'सूची में डालें')}</button>;
  } else if (a.do === 'offer') {
    title = L(`Lower the price of ${a.items.length}, before the date passes`, `तारीख से पहले ${a.items.length} के दाम घटाएं`);
    body = goods(a.items.map((x) => ({ pid: x.pid, qty: 1 })), (id) => `${rsExact(find(id)!.price)} → ${rsExact(a.items.find((x) => x.pid === id)!.price)}`);
    buttons = <button className="btn" onClick={() => run(L('Offers are on', 'छूट लग गई'))}>{L('Start offers', 'छूट लगाएं')}</button>;
  } else if (a.do === 'cut') {
    title = L(`${a.pct}% off for 7 days`, `7 दिन ${a.pct}% छूट`);
    body = goods(a.pids.map((pid) => ({ pid, qty: 1 })), (id) => `${rsExact(find(id)!.price)} → ${rsExact(cutPrice(find(id)!, a.pct))}`);
    buttons = <button className="btn" onClick={() => run(L('Discount is on', 'छूट लग गई'))}>{L('Start discount', 'छूट शुरू करें')}</button>;
  } else if (a.do === 'coupon') {
    title = L(`Make coupon ${a.code}: ${a.pct}% off`, `कूपन ${a.code} बनाएं: ${a.pct}% छूट`);
    body = <p>{a.shelf ? nameOf(shelves.find((s) => s.id === a.shelf)!, lang) : L('On the whole bill, for 30 days', 'पूरे बिल पर, 30 दिन तक')}</p>;
    buttons = <button className="btn" onClick={() => run(L(`Coupon ${a.code} is ready`, `कूपन ${a.code} तैयार`))}>{L('Make coupon', 'कूपन बनाएं')}</button>;
  } else if (a.do === 'price') {
    const p = find(a.pid);
    title = p ? L(`Sell ${p.en} at ${rsExact(a.price)} instead of ${rsExact(p.price)}`, `${p.hi} ${rsExact(p.price)} की जगह ${rsExact(a.price)} में बेचें`) : '';
    if (p && a.price < p.cost) body = <p className="red">{L(`This is below your cost of ${rsExact(p.cost)}.`, `यह आपकी खरीद ${rsExact(p.cost)} से कम है।`)}</p>;
    buttons = <button className="btn" onClick={() => run(L('Price changed', 'दाम बदल गया'))}>{L('Change price', 'दाम बदलें')}</button>;
  } else if (a.do === 'paid' || a.do === 'due') {
    title = a.do === 'paid' ? L(`${who} paid ${rs(a.amount)}`, `${who} ने ${rs(a.amount)} दिए`) : L(`Write ${rs(a.amount)} on ${who}'s khata`, `${who} के खाते में ${rs(a.amount)} लिखें`);
    buttons = <button className="btn" onClick={() => run(a.do === 'paid' ? L(`${rs(a.amount)} received from ${who}`, `${who} से ${rs(a.amount)} मिले`) : L(`${rs(a.amount)} written for ${who}`, `${who} के खाते में ${rs(a.amount)} लिखे`))}>{L('Yes, save', 'हां, लिखें')}</button>;
  } else if (a.do === 'person') {
    title = a.cust ? L(`Save ${a.name}'s number`, `${a.name} का नंबर सेव करें`) : L(`Open a khata for ${a.name}`, `${a.name} का खाता खोलें`);
    body = <p>{[a.phone, a.auto && L(`reminder every ${a.auto} days`, `हर ${a.auto} दिन में याद`)].filter(Boolean).join(', ')}</p>;
    buttons = <button className="btn" onClick={() => run(L(`${a.name} saved`, `${a.name} सेव हुए`))}>{L('Save', 'सेव करें')}</button>;
  } else if (a.do === 'auto' || a.do === 'remind') {
    const names = a.custs.map((id) => d.customers.find((c) => c.id === id)?.name).filter(Boolean) as string[];
    title = a.do === 'auto' ? L(`Remind ${names.length === 1 ? names[0] : names.length + ' customers'} every ${a.days} days`, `${names.length === 1 ? names[0] : names.length + ' ग्राहकों'} को हर ${a.days} दिन याद दिलाएं`)
      : names.length === 1 ? L(`Remind ${names[0]} to pay`, `${names[0]} को याद दिलाएं`) : L(`Remind ${names.length} customers to pay`, `${names.length} ग्राहकों को याद दिलाएं`);
    body = <p className="faces">{names.slice(0, 6).map((n) => <Face key={n} name={n} />)}<span>{names.slice(0, 3).join(', ')}{names.length > 3 ? L(` and ${names.length - 3} more`, ` और ${names.length - 3}`) : ''}</span></p>;
    buttons = a.do === 'auto' ? <button className="btn" onClick={() => run(L('Reminders are on', 'याद दिलाना चालू'))}>{L('Turn on', 'चालू करें')}</button>
      : <button className="btn" onClick={() => useStore.setState({ sending: a.custs })}>{L('Send reminders', 'संदेश भेजें')}</button>;
  }
  return <section className={'todo' + (done ? ' done' : '')}><h3>{title}</h3>{body}{done ? <p className="ticked"><Icon.tick />{L('Done', 'हो गया')}</p> : <div className="acts">{buttons}</div>}</section>;
}
