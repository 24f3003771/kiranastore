import { useEffect, useRef, useState } from 'react';
import { useShop } from '../ctx';
import { dueReminders, fullPhone, markReminded, owing, remindText, waLink } from '../lib/remind';
import { dayKey, rs } from '../lib/util';
import { useStore } from '../store';
import { Sheet, Text } from '../ui/kit';

/** Send reminders one after another: tap, WhatsApp opens with the message ready, come back for the next. */
export function Sending() {
  const { d, now, L } = useShop();
  const { sending, act } = useStore();
  const [total] = useState(sending.length);
  const [phone, setPhone] = useState('');
  const x = owing(d, now).find((o) => o.c.id === sending[0]);
  const next = () => { setPhone(''); useStore.setState((s) => ({ sending: s.sending.slice(1) })); };
  // paid or removed in the meantime
  useEffect(() => { if (!x) next(); }, [x]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!x) return null;
  const { c, amount, days } = x, text = remindText(d, c.name, amount), typed = fullPhone(phone);
  const sent = () => {
    act((y) => markReminded({ ...y, torn: { ...y.torn, ['owe:' + c.id]: dayKey(Date.now() + 4 * 86_400_000) }, customers: typed ? y.customers.map((z) => (z.id === c.id ? { ...z, phone } : z)) : y.customers }, c.id, dayKey(Date.now())));
    next();
  };
  return (
    <Sheet title={total > 1 ? L(`Reminder ${total - sending.length + 1} of ${total}`, `${total} में से ${total - sending.length + 1}`) : L('Send a reminder', 'याद दिलाएं')} onClose={() => useStore.setState({ sending: [] })}>
      <div className="person"><Face name={c.name} /><div><b>{c.name}</b><small>{L(`For ${days} days`, `${days} दिन से`)}{c.phone ? ', ' + c.phone : ''}</small></div><strong className="red">{rs(amount)}</strong></div>
      <blockquote>{text}</blockquote>
      {!fullPhone(c.phone) && <Text label={L(`${c.name}'s WhatsApp number`, `${c.name} का व्हाट्सऐप नंबर`)} value={phone} onChange={setPhone} type="tel" inputMode="tel" hint={L('Saved for next time. Leave empty to choose the person in WhatsApp.', 'अगली बार के लिए सेव होगा। खाली छोड़ें तो व्हाट्सऐप में खुद चुनें।')} />}
      <a className="btn" target="_blank" rel="noreferrer" href={waLink(text, typed ?? c.phone)} onClick={() => setTimeout(sent, 60)}>{L('Send on WhatsApp', 'व्हाट्सऐप पर भेजें')}</a>
      <button className="link wide" onClick={next}>{total > 1 && sending.length > 1 ? L('Skip, next one', 'छोड़ें, अगला') : L('Not now', 'अभी नहीं')}</button>
    </Sheet>
  );
}

const tones = ['#12372A', '#8C2F39', '#1D4E89', '#7A4B0A', '#5B3A86', '#0F6E6E'];
export const Face = ({ name }: { name: string }) => (
  <i className="face" aria-hidden="true" style={{ background: tones[[...name].reduce((a, x) => a + x.codePointAt(0)!, 0) % tones.length] }}>{[...new Intl.Segmenter('hi').segment(name)][0]?.segment.toUpperCase()}</i>
);

/** With WhatsApp Business connected, due reminders go out by themselves whenever the app is open in the daytime. */
export function useAutoSend() {
  const { d, now, L } = useShop();
  const on = useStore((s) => s.server.whatsapp);
  const busy = useRef(false), stopped = useRef(false);
  useEffect(() => {
    const h = new Date(now).getHours();
    if (!on || !d.shop.pin || d.shop.sample || busy.current || stopped.current || h < 9 || h >= 20) return;
    const list = dueReminders(d, now).filter((x) => fullPhone(x.c.phone));
    if (!list.length) return;
    busy.current = true;
    (async () => {
      let n = 0;
      const { act, say } = useStore.getState();
      for (const { c, amount } of list) {
        // Marked first, so a second tab or a reload cannot send it twice.
        act((x) => markReminded(x, c.id, dayKey(Date.now())));
        const r = await fetch('/api/remind', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: d.shop.pin, to: fullPhone(c.phone), name: c.name, shop: d.shop.name, amount, lang: d.lang }) }).catch(() => null);
        if (r?.ok) { n++; continue; }
        act((x) => markReminded(x, c.id, c.last));
        stopped.current = true;
        say(r?.status === 401 ? L('Reminders not sent. The PIN in Settings is wrong.', 'याद नहीं दिलाई गई। सेटिंग में पिन गलत है।') : L(`${n} reminders sent, then WhatsApp stopped answering. The rest are waiting in Khata.`, `${n} संदेश गए, फिर व्हाट्सऐप ने जवाब नहीं दिया। बाकी खाते में हैं।`));
        break;
      }
      if (!stopped.current) say(L(`${n} ${n === 1 ? 'reminder' : 'reminders'} sent on WhatsApp`, `${n} को व्हाट्सऐप पर याद दिलाया`));
      busy.current = false;
    })();
  }, [d, now, on, L]);
}
