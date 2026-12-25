import { useState } from 'react';
import { useShop } from '../ctx';
import { cancelSale } from '../lib/shop';
import { MIN_HISTORY, offerOn, buyJobs, cover, dayTotals, expiryJobs, hidden, oweJobs, type Job } from '../lib/predict';
import { addDays, dayKey, nameOf, qtyText, rs, rsExact, startOfDay, timeText, unitText } from '../lib/util';
import { remindText } from '../lib/remind';
import { aisle, shelves } from '../lib/catalog';
import { askMunim, go, useStore } from '../store';
import type { Data } from '../types';
import { Icon, Logo, Pic } from '../ui/Art';
import { Num, Sheet } from '../ui/kit';
import { Face } from './Remind';
import { face } from './Sell';

export const tear = (d: Data, id: string, days: number): Data => ({ ...d, torn: { ...d.torn, [id]: dayKey(addDays(Date.now(), days)) } });

const daysText = (n: number, L: (en: string, hi: string) => string) => L(`${n} ${n === 1 ? 'day' : 'days'} left`, `${n} दिन बचे`);

export function Today() {
  const { d, m, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [open, setOpen] = useState<Job | null>(null);
  const t = dayTotals(d, now);
  const show = <T extends Job>(j: T[]) => j.filter((x) => !hidden(d, x.id, now));
  const buy = show(buyJobs(d, m)).filter((j) => !(j.p.id in d.list));
  const exp = show(expiryJobs(d, m)), owe = show(oweJobs(d, m));
  const recent = d.sales.filter((s) => s.t >= startOfDay(now)).reverse().slice(0, 6);
  const listed = Object.keys(d.list).length, jobs = buy.length + exp.filter((j) => !offerOn(j.p, now)).length + owe.length;

  return (
    <div className="today">
      <header className="store">
        <div className="sign"><Logo size={44} /><div><strong>{d.shop.name}</strong><span>{new Date(now).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
          <a className="ic" href="#/settings" aria-label={L('Settings', 'सेटिंग')}><Icon.gear /></a></div>
        <a className="search fake" href="#/sell/search"><Icon.search />{L('Search item to bill', 'बिल के लिए सामान खोजें')}</a>
        <div className="till"><div><h1>{L('Sold today', 'आज की बिक्री')}</h1><b>{rs(t.sales)}</b></div><a className="btn yellow" href="#/sell">{L('New bill', 'नया बिल')}</a>
          <p>{L('Cash', 'नकद')} <b>{rs(t.cash)}</b></p><p>UPI <b>{rs(t.upi)}</b></p><p>{L('Khata', 'उधार')} <b>{rs(t.khata)}</b></p></div>
      </header>

      <button className="helper" onClick={() => askMunim(false)}><span><b>{jobs ? L(`${jobs} jobs for today`, `आज के ${jobs} काम`) : L('All work is done', 'सब काम हो गया')}</b><small>{jobs ? L('Munim has them ready. Check and approve.', 'मुनीम ने तैयार रखे हैं। देखकर हां करें।') : L('Ask the munim anything about the shop.', 'दुकान के बारे में मुनीम से कुछ भी पूछें।')}</small></span><i>{L('Open', 'खोलें')}</i></button>

      <nav className="quick" aria-label={L('Shortcuts', 'शॉर्टकट')}>
        <button onClick={() => useStore.setState({ scan: 'sell' })}><Icon.scan />{L('Scan to bill', 'स्कैन से बिल')}</button><a href="#/receive"><Icon.stock />{L('Stock in', 'माल आया')}</a><a href="#/offers"><Icon.tag />{L('Offers', 'ऑफर')}</a><a href="#/khata"><Icon.khata />{L('Customers', 'ग्राहक')}</a>
      </nav>

      <nav className="aisles" aria-label={L('Categories', 'श्रेणियां')}>{shelves.filter((x) => d.products.some((p) => p.shelf === x.id)).map((x) => <a key={x.id} href={'#/sell/' + x.id} style={{ background: aisle[x.id] }}><span>{nameOf(x, lang)}</span><Pic p={d.products.find((p) => p.id === face[x.id]) ?? d.products.find((p) => p.shelf === x.id)!} size={84} /></a>)}</nav>

      <section className="lane">
        <div className="head"><h2>{L('Running out', 'खत्म हो रहा है')} {buy.length > 0 && <i>{buy.length}</i>}</h2><a href="#/list">{listed ? L(`Buying list (${listed})`, `खरीद सूची (${listed})`) : L('Buying list', 'खरीद सूची')}</a></div>
        {buy.length ? <div className="scroll">{buy.map((j) => (
          <article key={j.id} className="card"><button className="shot" style={{ background: aisle[j.p.shelf] }} onClick={() => setOpen(j)} aria-label={nameOf(j.p, lang)}><Pic p={j.p} size={112} /></button>
            <h3>{nameOf(j.p, lang)}</h3>
            <p className="state red">{j.have <= 0 ? L('Out of stock', 'स्टॉक खत्म') : j.days === null ? L('Running low', 'कम बचा है') : j.days === 0 ? L('Ends today', 'आज खत्म होगा') : daysText(j.days, L)}</p>
            <button className="add" onClick={() => act((x) => ({ ...x, list: { ...x.list, [j.p.id]: j.qty } }), L(`${j.p.en}: ${qtyText(j.qty, j.p.unit, lang)} on buying list`, `${j.p.hi}: ${qtyText(j.qty, j.p.unit, lang)} सूची में`))}>{L(`Order ${qtyText(j.qty, j.p.unit, lang)}`, `${qtyText(j.qty, j.p.unit, lang)} मंगाएं`)}</button></article>
        ))}</div> : <p className="ok">{listed ? L(`${listed} items are on your buying list.`, `${listed} सामान खरीद सूची में हैं।`) : d.products.some((p) => p.counted) ? L('Enough stock of everything.', 'सब माल पूरा है।') : <>{L('Enter your stock first.', 'पहले अपना माल लिखें।')} <a href="#/receive">{L('Enter stock', 'माल लिखें')}</a></>}</p>}
      </section>

      <section className="lane sale">
        <div className="head"><h2>{L('Expiring soon', 'तारीख पास है')} {exp.length > 0 && <i>{exp.length}</i>}</h2></div>
        {exp.length ? <div className="scroll">{exp.map((j) => (
          <article key={j.id} className="card"><button className="shot" style={{ background: aisle[j.p.shelf] }} onClick={() => setOpen(j)} aria-label={nameOf(j.p, lang)}><Pic p={j.p} size={112} />{j.price !== null && <span className="offbadge">{L(`${rsExact(j.p.price - j.price)} OFF`, `${rsExact(j.p.price - j.price)} छूट`)}</span>}</button>
            <h3>{nameOf(j.p, lang)}</h3>
            <p className={'state' + (j.days < 0 ? ' red' : '')}>{j.days < 0 ? L('Expired', 'तारीख निकल गई') : j.days === 0 ? L('Last day', 'आखिरी दिन') : daysText(j.days, L)}</p>
            <p className="price">{j.days < 0 ? <span>{L(`${qtyText(j.left, j.p.unit, lang)} to remove`, `${qtyText(j.left, j.p.unit, lang)} हटाएं`)}</span> : <><b>{rsExact(j.price ?? j.p.price)}</b>{j.price !== null && <s>{rsExact(j.p.price)}</s>}</>}</p>
            <button className="add" onClick={() => (j.days >= 0 && offerOn(j.p, now) ? go('offers') : setOpen(j))}>{j.days >= 0 && offerOn(j.p, now) ? L('Tell customers', 'ग्राहकों को बताएं') : j.days < 0 ? L('Remove', 'हटाएं') : j.price !== null ? L('Put on offer', 'छूट लगाएं') : L('See', 'देखें')}</button></article>
        ))}</div> : <p className="ok">{L('Nothing is at risk of expiring.', 'कुछ भी खराब होने वाला नहीं है।')}</p>}
      </section>

      <section className="lane due">
        <div className="head"><h2>{L('Payments due', 'पैसे लेने हैं')} {owe.length > 0 && <i>{owe.length}</i>}</h2><a href="#/khata">{L('All khata', 'सारे खाते')}</a></div>
        {owe.length ? <ul className="rows people">{owe.slice(0, 5).map((j) => (
          <li key={j.id}><Face name={d.customers.find((c) => c.id === j.cust)?.name ?? '?'} /><a href={'#/khata/' + j.cust} className="grow"><b>{d.customers.find((c) => c.id === j.cust)?.name}</b><small className={j.late ? 'red' : ''}>{j.late ? L('Promised day has passed', 'वादे का दिन निकल गया') : (j.days < 1 ? L('Since today', 'आज से') : j.days === 1 ? L('For 1 day', '1 दिन से') : L(`For ${j.days} days`, `${j.days} दिन से`))}</small></a>
            <span className="amt">{rs(j.amount)}</span><button className="add" onClick={() => useStore.setState({ sending: [j.cust] })}>{L('Remind', 'याद दिलाएं')}</button></li>
        ))}</ul> : <p className="ok">{L('Nobody is late.', 'किसी को देर नहीं हुई।')}</p>}
      </section>

      <section className="lane recent">
        <div className="head"><h2>{L("Today's bills", 'आज के बिल')}</h2><a href="#/hisaab">{L('Close the day', 'दिन का हिसाब')}</a></div>
        {recent.length ? <ul className="rows">{recent.map((s) => (
          <li key={s.id}>
            <div className="grow"><b>{s.lines.map((l) => { const p = d.products.find((x) => x.id === l.pid); return p ? `${nameOf(p, lang)}${l.qty === 1 && p.unit === 'pc' ? '' : ' ' + (p.unit === 'pc' ? '×' : '') + qtyText(l.qty, p.unit, lang)}` : L('Removed item', 'हटाया सामान'); }).join(', ')}</b>
              <small>{timeText(s.t, lang)}, {s.pay === 'cash' ? L('cash', 'नकद') : s.pay === 'upi' ? 'UPI' : L('khata', 'उधार')}{s.cust ? `, ${d.customers.find((c) => c.id === s.cust)?.name ?? ''}` : ''}</small></div>
            <span className="amt">{rs(s.total)}</span>
            <button className="link" onClick={() => act((x) => cancelSale(x, s.id), L(`Sale of ${rs(s.total)} cancelled`, `${rs(s.total)} की बिक्री रद्द`))}>{L('Cancel', 'रद्द')}</button>
          </li>
        ))}</ul> : <p className="ok">{L('No bills yet today.', 'आज अभी कोई बिल नहीं।')}</p>}
      </section>
      {open && <JobSheet job={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function JobSheet({ job, onClose }: { job: Job; onClose: () => void }) {
  const { d, m, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const [qty, setQty] = useState<number | null>(job.kind === 'buy' ? job.qty : null);
  const done = (fn: (x: Data) => Data, msg: string) => { onClose(); act(fn, msg); };

  if (job.kind === 'buy') {
    const p = job.p, name = nameOf(p, lang), rate = m.rate.get(p.id) ?? 0;
    const r = Math.max(0.1, Math.round(rate * 10) / 10);
    return (
      <Sheet title={name} onClose={onClose}>
        <div className="why"><Pic p={p} size={96} /><p>
          {job.have > 0 ? L(`${qtyText(job.have, p.unit, lang)} left. `, `${qtyText(job.have, p.unit, lang)} बचा है। `) : L('None left. ', 'बिल्कुल नहीं बचा। ')}
          {job.days !== null ? L(`You sell about ${qtyText(r, p.unit, lang)} a day, so buy enough for ${cover(p) < 8 ? `${cover(p)} days. It does not keep longer.` : 'the next week.'}`, `रोज़ लगभग ${qtyText(r, p.unit, lang)} बिकता है, इसलिए ${cover(p) < 8 ? `${cover(p)} दिन का मंगाएं। इससे ज़्यादा नहीं टिकता।` : 'अगले हफ्ते भर का मंगा लें।'}`)
            : L('Write sales for a few days and the amount will be worked out for you.', 'कुछ दिन बिक्री लिखें, फिर मात्रा अपने आप निकलेगी।')}
        </p></div>
        <Num label={L('How much to buy', 'कितना मंगाना है')} value={qty} onChange={setQty} suffix={unitText(p.unit, lang)} />
        <button className="btn" disabled={!qty} onClick={() => done((x) => ({ ...x, list: { ...x.list, [p.id]: qty! } }), L(`${name} is on the buying list`, `${name} सूची में जुड़ा`))}>{L('Put on buying list', 'सूची में डालें')}</button>
        <button className="btn plain" onClick={() => done((x) => tear(x, job.id, 2), L('Will ask again in 2 days', '2 दिन बाद फिर याद दिलाएंगे'))}>{L('Not now', 'अभी नहीं')}</button>
      </Sheet>
    );
  }

  if (job.kind === 'expiry') {
    const p = job.p, name = nameOf(p, lang), dead = job.days < 0;
    const take = (x: Data): Data => ({ ...x, products: x.products.map((y) => (y.id === p.id ? { ...y, batches: y.batches.filter((b) => b.id !== job.batch.id) } : y)) });
    const n = qtyText(job.left, p.unit, lang);
    return (
      <Sheet title={name} onClose={onClose}>
        <div className="why"><Pic p={p} size={96} /><p>
          {dead ? L(`${n} passed the date. Take ${p.unit === 'pc' && job.left === 1 ? 'it' : 'them'} off the shelf. Ask the distributor if they take returns.`, `${n} की तारीख निकल गई। शेल्फ़ से हटा दें। वापसी के लिए डिस्ट्रीब्यूटर से पूछें।`)
            : L(`${qtyText(job.batch.qty, p.unit, lang)} expire in ${job.days} ${job.days === 1 ? 'day' : 'days'}. ${m.days < MIN_HISTORY ? 'Sell these first.' : `At the usual speed, about ${n} will be left over.`}`, `${qtyText(job.batch.qty, p.unit, lang)} की तारीख ${job.days} दिन में है। ${m.days < MIN_HISTORY ? 'इन्हें पहले बेचें।' : `इसी रफ़्तार से लगभग ${n} बच जाएंगे।`}`)}
          {!dead && (job.price !== null ? L(` Selling at ${rsExact(job.price)} instead of ${rsExact(p.price)} still covers your cost of ${rsExact(p.cost)}.`, ` ${rsExact(p.price)} की जगह ${rsExact(job.price)} में बेचें, तब भी आपकी खरीद ${rsExact(p.cost)} निकल आएगी।`)
            : L(' There is no room to cut the price. Keep it in front, or ask the distributor to take it back.', ' दाम घटाने की गुंजाइश नहीं है। सामने रखें, या डिस्ट्रीब्यूटर से वापसी पूछें।'))}
        </p></div>
        {!dead && job.price !== null && <button className="btn" onClick={() => done((x) => tear({ ...x, products: x.products.map((y) => (y.id === p.id ? { ...y, offer: { price: job.price!, until: job.batch.exp! } } : y)) }, job.id, job.days + 1), L(`${name} now sells at ${rsExact(job.price!)}`, `${name} अब ${rsExact(job.price!)} में`))}>{L(`Sell at ${rsExact(job.price)}`, `${rsExact(job.price)} में बेचें`)}</button>}
        {!dead && job.price === null && <button className="btn" onClick={() => done((x) => tear(x, job.id, Math.min(3, job.days + 1)), L('Done for now', 'ठीक है'))}>{L('Kept in front', 'सामने रख दिया')}</button>}
        <button className={'btn' + (dead ? '' : ' plain')} onClick={() => done(take, L(`${name} taken out of stock`, `${name} स्टॉक से हटाया`))}>{L('Returned or thrown away', 'लौटाया या फेंका')}</button>
      </Sheet>
    );
  }

  const c = d.customers.find((x) => x.id === job.cust)!;
  return (
    <Sheet title={c.name} onClose={onClose}>
      <div className="why"><p>
        {L(`Owes ${rs(job.amount)}. The oldest part is ${job.days} days old.`, `${rs(job.amount)} बाकी हैं। सबसे पुराना हिस्सा ${job.days} दिन पुराना है।`)}
        {job.late && L(' The day they promised has passed.', ' जिस दिन का वादा किया था, वह निकल गया।')}
      </p></div>
      <blockquote>{remindText(d, c.name, job.amount)}</blockquote>
      <button className="btn" onClick={() => { onClose(); useStore.setState({ sending: [c.id] }); }}>{L('Send on WhatsApp', 'व्हाट्सऐप पर भेजें')}</button>
      <button className="btn plain" onClick={() => { onClose(); go('khata/' + c.id); }}>{L('Open khata', 'खाता खोलें')}</button>
    </Sheet>
  );
}
