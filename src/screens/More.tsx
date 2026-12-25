import { useRef, useState } from 'react';
import { useShop } from '../ctx';
import { dayTotals } from '../lib/predict';
import { addDays, dateText, dayKey, rs, startOfDay } from '../lib/util';
import { stockText, remindText } from '../lib/remind';
import { go, useStore } from '../store';
import type { Data } from '../types';
import { StoreCard } from './Account';
import { Num, Sheet, Text, Top } from '../ui/kit';

export function Hisaab() {
  const { d, now, lang, L } = useShop();
  const act = useStore((s) => s.act);
  const day = dayKey(now), t = dayTotals(d, now);
  const done = d.closes.find((c) => c.day === day), last = d.closes.filter((c) => c.day < day).at(-1);
  const [opening, setOpening] = useState<number | null>(done?.opening ?? last?.counted ?? null);
  const [out, setOut] = useState<number | null>(done?.out || null);
  const [counted, setCounted] = useState<number | null>(done?.counted ?? null);
  const expected = Math.round((opening ?? 0) + t.cash + t.gotCash - (out ?? 0));
  const diff = counted === null ? null : counted - expected;
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ i, at: addDays(startOfDay(now), -i), ...dayTotals(d, addDays(now, -i)) }));
  return (
    <div className="page">
      <Top title={L('Close the day', 'दिन का हिसाब')} to="today" />
      <div className="closing">
        <Num label={L('Cash in the box this morning', 'सुबह गल्ले में नकद')} prefix="₹" value={opening} onChange={setOpening} />
        <dl><div><dt>{L('Cash sales', 'नकद बिक्री')}</dt><dd>+ {rs(t.cash)}</dd></div><div><dt>{L('Khata money in cash', 'उधार के नकद मिले')}</dt><dd>+ {rs(t.gotCash)}</dd></div></dl>
        <Num label={L('Cash taken out (supplier, home)', 'निकाला नकद (सप्लायर, घर)')} prefix="₹" value={out} onChange={setOut} />
        <div className="total"><span>{L('Should be in the box', 'गल्ले में होना चाहिए')}</span><b>{rs(expected)}</b></div>
        <Num label={L('Count the box now', 'अब गल्ला गिनें')} prefix="₹" value={counted} onChange={setCounted} />
        {diff !== null && <p className={'verdict ' + (diff === 0 ? 'leaf' : 'red')} role="status">{diff === 0 ? L('Matches exactly.', 'हिसाब बराबर है।') : diff < 0 ? L(`${rs(-diff)} less than expected. A sale may be marked cash that was UPI or khata.`, `${rs(-diff)} कम हैं। शायद कोई यूपीआई या उधार बिक्री नकद लिख दी।`) : L(`${rs(diff)} more than expected. A cash sale may not be written.`, `${rs(diff)} ज़्यादा हैं। शायद कोई नकद बिक्री लिखी नहीं।`)}</p>}
        <button className="btn" disabled={counted === null} onClick={() => act((x) => ({ ...x, closes: [...x.closes.filter((c) => c.day !== day), { day, opening: opening ?? 0, out: out ?? 0, expected, counted: counted! }] }), L('Day closed', 'दिन का हिसाब सेव हुआ'))}>{L('Save and close', 'सेव करें')}</button>
      </div>
      <h2>{L('Last 7 days', 'पिछले 7 दिन')}</h2>
      <table><thead><tr><th scope="col">{L('Day', 'दिन')}</th><th scope="col">{L('Sales', 'बिक्री')}</th><th scope="col">{L('On khata', 'उधार')}</th><th scope="col">{L('Profit, about', 'मुनाफ़ा, लगभग')}</th></tr></thead>
        <tbody>{week.map((w) => <tr key={w.i}><th scope="row">{w.i === 0 ? L('Today', 'आज') : w.i === 1 ? L('Yesterday', 'कल') : dateText(w.at, lang)}</th><td>{rs(w.sales)}</td><td>{rs(w.khata)}</td><td>{rs(w.profit)}</td></tr>)}</tbody>
        <tfoot><tr><th scope="row">{L('Total', 'कुल')}</th><td>{rs(week.reduce((s, w) => s + w.sales, 0))}</td><td>{rs(week.reduce((s, w) => s + w.khata, 0))}</td><td>{rs(week.reduce((s, w) => s + w.profit, 0))}</td></tr></tfoot></table>
      <p className="hint">{L('Profit is selling price less your cost. Rent and electricity are not counted.', 'मुनाफ़ा यानी बिक्री दाम में से खरीद घटाकर। किराया और बिजली इसमें नहीं हैं।')}</p>
    </div>
  );
}

const isData = (x: unknown): x is Data => {
  const d = x as Data;
  return !!d && d.v === 1 && !!d.shop && [d.products, d.customers, d.sales, d.entries, d.closes].every(Array.isArray)
    && d.products.every((p) => p.id && p.art && Array.isArray(p.batches) && Array.isArray(p.aka)) && !!d.torn && !!d.list;
};

export function Settings() {
  const { d, L } = useShop();
  const { act, setLang, wipe, start, say } = useStore();
  const [name, setName] = useState(d.shop.name);
  const [upi, setUpi] = useState(d.shop.upi);
  const { server, account } = useStore();
  const [msg, setMsg] = useState(d.shop.msg ?? stockText(d.lang));
  const [sure, setSure] = useState(false);
  const [restore, setRestore] = useState<Data | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const okUpi = !upi.trim() || /^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(upi.trim());
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
    a.download = `ladi-backup-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say(L('Backup saved in Downloads. Send it to yourself on WhatsApp to keep it safe.', 'बैकअप डाउनलोड में सेव हुआ। सुरक्षित रखने के लिए खुद को व्हाट्सऐप कर लें।'));
  };
  return (
    <div className="page">
      <Top title={L('Settings', 'सेटिंग')} to="today" />
      <fieldset><legend>भाषा / Language</legend><div className="tabs"><button aria-pressed={d.lang === 'hi'} onClick={() => setLang('hi')}>हिन्दी</button><button aria-pressed={d.lang === 'en'} onClick={() => setLang('en')}>English</button></div></fieldset>
      <form onSubmit={(e) => { e.preventDefault(); act((x) => ({ ...x, shop: { ...x.shop, name: name.trim() || x.shop.name, upi: upi.trim() } }), L('Shop details saved', 'दुकान की जानकारी सेव हुई')); }}>
        <Text label={L('Shop name', 'दुकान का नाम')} value={name} onChange={setName} />
        <Text label={L('UPI ID', 'यूपीआई आईडी')} value={upi} onChange={setUpi} placeholder="name@bank" inputMode="email" hint={okUpi ? L('Used for the payment QR and reminders.', 'क्यूआर और याद दिलाने के संदेश में लगेगी।') : L('This does not look right. It should be like name@bank.', 'यह सही नहीं लगती। name@bank जैसी होनी चाहिए।')} />
        <button className="btn" disabled={!okUpi || (name.trim() === d.shop.name && upi.trim() === d.shop.upi)}>{L('Save details', 'सेव करें')}</button>
      </form>
      <StoreCard L={L} d={d} />
      <h2>{L('Payment reminders', 'पैसे की याद')}</h2>
      <form onSubmit={(e) => { e.preventDefault(); const own = msg.trim() && msg.trim() !== stockText(d.lang) ? msg.trim() : undefined; act((x) => ({ ...x, shop: { ...x.shop, msg: own } }), L('Reminder saved', 'संदेश सेव हुआ')); if (!own) setMsg(stockText(d.lang)); }}>
        <label className="field"><span>{L('Your message', 'आपका संदेश')}</span><span className="box"><textarea rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} /></span><small>{L('{name}, {amount} and {shop} are filled in for you.', '{name}, {amount} और {shop} अपने आप भरेंगे।')}</small></label>
        <blockquote>{remindText({ ...d, shop: { ...d.shop, msg } }, L('Ramesh', 'रमेश'), 450)}</blockquote>
        {server.whatsapp || server.email ? <p className="hint">{L('Due reminders go by themselves between 9 am and 8 pm while the app is open. WhatsApp uses the wording Meta approved for you, not the message above.', 'ऐप खुला रहने पर सुबह 9 से रात 8 के बीच संदेश अपने आप जाते हैं। व्हाट्सऐप में मेटा का मंज़ूर संदेश जाता है, ऊपर वाला नहीं।')}</p>
          : <p className="hint">{L('The app tells you when a reminder is due and writes it. You press send in WhatsApp. WhatsApp allows sending without a press only from a WhatsApp Business account.', 'याद दिलाने का दिन ऐप बताता है और संदेश भी लिख देता है। व्हाट्सऐप में भेजना आप दबाते हैं। बिना दबाए भेजना सिर्फ़ व्हाट्सऐप बिज़नेस खाते से होता है।')}</p>}
        <button className="btn">{L('Save reminder', 'संदेश सेव करें')}</button>
      </form>
      <h2>{L('Backup', 'बैकअप')}</h2>
      <p>{account ? L('Your records are on this phone and online. A backup file is an extra copy.', 'आपका हिसाब इस फ़ोन में और ऑनलाइन है। बैकअप एक और कॉपी है।') : L('Your records stay on this phone only. Save a backup every week.', 'आपका हिसाब सिर्फ़ इसी फ़ोन में है। हर हफ्ते बैकअप लें।')}</p>
      <div className="acts"><button className="btn plain" onClick={save}>{L('Save a backup', 'बैकअप लें')}</button><button className="btn plain" onClick={() => file.current?.click()}>{L('Bring back a backup', 'बैकअप वापस लाएं')}</button></div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (!f) return;
        try { const x: unknown = JSON.parse(await f.text()); if (!isData(x)) throw 0; setRestore(x); } catch { say(L('This is not a Ladi backup file.', 'यह लड़ी की बैकअप फ़ाइल नहीं है।')); }
      }} />
      <h2>{d.shop.sample ? L('Ready for your own shop?', 'अपनी दुकान शुरू करें?') : L('Start again', 'फिर से शुरू करें')}</h2>
      {account ? <p>{L('Sign out above to open another store on this phone.', 'इस फ़ोन पर दूसरी दुकान खोलने के लिए ऊपर से लॉगआउट करें।')}</p> : <button className={'btn' + (d.shop.sample ? '' : ' plain')} onClick={() => setSure(true)}>{d.shop.sample ? L('Leave the sample shop', 'नमूना दुकान छोड़ें') : L('Erase this shop', 'यह दुकान मिटाएं')}</button>}
      <p className="hint"><a href="/credits.html">{L('Photo credits', 'तस्वीरें किसकी हैं')}</a></p>
      {sure && <Sheet title={d.shop.sample ? L('Leave the sample shop?', 'नमूना दुकान छोड़ें?') : L('Erase everything?', 'सब कुछ मिटाएं?')} onClose={() => setSure(false)}>
        <p>{d.shop.sample ? L('Sample sales and customers will be cleared, and you can set up your own shop.', 'नमूने की बिक्री और ग्राहक हट जाएंगे, और आप अपनी दुकान बना सकेंगे।') : L(`All stock, sales and khata of ${d.shop.name} will be erased from this phone. This cannot be undone without a backup.`, `${d.shop.name} का सारा माल, बिक्री और खाता इस फ़ोन से मिट जाएगा। बैकअप के बिना वापस नहीं आएगा।`)}</p>
        {!d.shop.sample && <button className="btn" onClick={save}>{L('Save a backup first', 'पहले बैकअप लें')}</button>}
        <button className={'btn' + (d.shop.sample ? '' : ' lal')} onClick={() => { location.hash = ''; wipe(); }}>{d.shop.sample ? L('Start my shop', 'मेरी दुकान शुरू करें') : L('Erase this shop', 'यह दुकान मिटाएं')}</button>
      </Sheet>}
      {restore && <Sheet title={L(`Bring back ${restore.shop.name}?`, `${restore.shop.name} वापस लाएं?`)} onClose={() => setRestore(null)}>
        <p>{L(`The backup has ${restore.products.length} items, ${restore.sales.length} sales and ${restore.customers.length} customers. It will replace what is on this phone now.`, `बैकअप में ${restore.products.length} सामान, ${restore.sales.length} बिक्री और ${restore.customers.length} ग्राहक हैं। यह अभी के हिसाब की जगह ले लेगा।`)}</p>
        <button className="btn" onClick={() => { start(restore); go('today'); }}>{L('Replace with backup', 'बैकअप लगाएं')}</button>
      </Sheet>}
    </div>
  );
}
