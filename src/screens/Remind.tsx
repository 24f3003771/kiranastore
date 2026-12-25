import { useEffect, useRef, useState } from 'react';
import { useShop } from '../ctx';
import { dueReminders, fullPhone, markReminded, owing, remindText, waLink } from '../lib/remind';
import { api, push } from '../lib/cloud';
import { qrPicture } from '../lib/pay';
import { dayKey, rs } from '../lib/util';
import { useStore } from '../store';
import { Sheet, Text } from '../ui/kit';

/** Send reminders one after another: tap, WhatsApp opens with the message ready, come back for the next. */
export function Sending() {
  const { d, now, L } = useShop();
  const { sending, act, server, account, say } = useStore();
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
      <div className="person"><Face name={c.name} /><div><b>{c.name}</b><small>{(days < 1 ? L('Since today', 'आज से') : days === 1 ? L('For 1 day', '1 दिन से') : L(`For ${days} days`, `${days} दिन से`))}{c.phone ? ', ' + c.phone : ''}</small></div><strong className="red">{rs(amount)}</strong></div>
      <blockquote>{text}</blockquote>
      {!fullPhone(c.phone) && <Text label={L(`${c.name}'s WhatsApp number`, `${c.name} का व्हाट्सऐप नंबर`)} value={phone} onChange={setPhone} type="tel" inputMode="tel" hint={L('Saved for next time. Leave empty to choose the person in WhatsApp.', 'अगली बार के लिए सेव होगा। खाली छोड़ें तो व्हाट्सऐप में खुद चुनें।')} />}
      <a className="btn" target="_blank" rel="noreferrer" href={waLink(text, typed ?? c.phone)} onClick={() => setTimeout(sent, 60)}>{L('Send on WhatsApp', 'व्हाट्सऐप पर भेजें')}</a>
      {d.shop.upi ? <button className="btn plain" onClick={async () => {
        const pic = await qrPicture({ s: d.shop.name, u: d.shop.upi, a: Math.round(amount), n: c.name }), data = { files: [pic], text };
        if (navigator.canShare?.(data)) navigator.share(data).then(sent, () => {});
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(pic); a.download = 'pay.png'; a.click(); say(L('QR picture saved. Attach it in the chat.', 'क्यूआर की तस्वीर सेव हुई। चैट में लगा दें।')); }
      }}>{L(`Send with a QR for ${rs(amount)}`, `${rs(amount)} के क्यूआर के साथ भेजें`)}</button> : <p className="hint">{L('Add your UPI ID in Settings to send a payment link and QR with the amount.', 'रकम वाला लिंक और क्यूआर भेजने के लिए सेटिंग में यूपीआई आईडी डालें।')}</p>}
      {c.email && (server.email && account ? <button className="btn plain" onClick={async () => { await push(); try { await api('send', { channel: 'email', kind: 'remind', ids: [c.id], text: d.shop.msg, lang: d.lang, site: location.origin }); sent(); } catch { say(L('The email was not sent.', 'ईमेल नहीं गया।')); } }}>{L('Send by email', 'ईमेल से भेजें')}</button>
        : <a className="btn plain" href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(L(`${rs(amount)} pending at ${d.shop.name}`, `${d.shop.name}: ${rs(amount)} बाकी`))}&body=${encodeURIComponent(text)}`} onClick={() => setTimeout(sent, 60)}>{L('Send by email', 'ईमेल से भेजें')}</a>)}
      <button className="link wide" onClick={next}>{total > 1 && sending.length > 1 ? L('Skip, next one', 'छोड़ें, अगला') : L('Not now', 'अभी नहीं')}</button>
    </Sheet>
  );
}

const tones = ['#12372A', '#8C2F39', '#1D4E89', '#7A4B0A', '#5B3A86', '#0F6E6E'];
export const Face = ({ name }: { name: string }) => (
  <i className="face" aria-hidden="true" style={{ background: tones[[...name].reduce((a, x) => a + x.codePointAt(0)!, 0) % tones.length] }}>{[...new Intl.Segmenter('hi').segment(name)][0]?.segment.toUpperCase()}</i>
);

/** With WhatsApp Business or email connected, due reminders go out by themselves while the app is open in the daytime. */
export function useAutoSend() {
  const { d, now, L } = useShop();
  const { server, account } = useStore();
  const busy = useRef(false), stopped = useRef(false);
  useEffect(() => {
    const h = new Date(now).getHours();
    if (!account?.good || !(server.whatsapp || server.email) || d.shop.sample || busy.current || stopped.current || h < 9 || h >= 20) return;
    const due = dueReminders(d, now), wa = due.filter((x) => server.whatsapp && fullPhone(x.c.phone)), em = due.filter((x) => !wa.includes(x) && server.email && x.c.email);
    if (!wa.length && !em.length) return;
    busy.current = true;
    (async () => {
      let n = 0;
      for (const [channel, list] of [['whatsapp', wa], ['email', em]] as const) {
        if (!list.length) continue;
        // Marked and saved first, so another phone or a reload cannot send it twice.
        useStore.setState((s) => ({ data: list.reduce((x, y) => markReminded(x, y.c.id, dayKey(Date.now())), s.data!) }));
        try {
          if (!(await push())) throw 0;
          n += (await api('send', { channel, kind: 'remind', ids: list.map((x) => x.c.id), text: channel === 'email' ? d.shop.msg : undefined, lang: d.lang, site: location.origin })).sent;
        } catch { useStore.setState((s) => ({ data: list.reduce((x, y) => markReminded(x, y.c.id, y.c.last), s.data!) })); stopped.current = true; }
      }
      useStore.getState().say(stopped.current ? L('Some reminders could not be sent. They are waiting in Khata.', 'कुछ संदेश नहीं गए। वे खाते में हैं।') : L(`${n} ${n === 1 ? 'reminder' : 'reminders'} sent`, `${n} को याद दिलाया`));
      busy.current = false;
    })();
  }, [d, now, server, account, L]);
}
