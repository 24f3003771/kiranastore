import { useMemo } from 'react';
import { qrSvg, readPay, upiLink } from '../lib/pay';
import { rs } from '../lib/util';
import { Logo } from '../ui/Art';

/** What a customer sees after tapping the link in a reminder */
export function PayPage({ code }: { code: string }) {
  const x = useMemo(() => readPay(code), [code]);
  if (!x) return <div className="start"><div className="start-in"><h1>This payment link is not complete</h1><p>Ask the shop to send it again. दुकान से लिंक फिर मंगाएं।</p></div></div>;
  return (
    <div className="start paypage"><header className="brand"><Logo /><strong>{x.s}</strong></header>
      <div className="start-in">
        <p>{x.n ? `${x.n}, please pay · कृपया दें`.replace(' · ', ' / ') : 'Please pay / कृपया दें'}</p>
        <h1 className="payamt">{rs(x.a)}</h1>
        <div className="qr" role="img" aria-label="UPI QR code" dangerouslySetInnerHTML={{ __html: qrSvg(x) }} />
        <a className="btn" href={upiLink(x.u, x.s, x.a)}>Pay with a UPI app / यूपीआई ऐप से दें</a>
        <p className="hint">UPI ID: <b>{x.u}</b>. Check the name your UPI app shows before you pay. पैसे देने से पहले ऐप में नाम देख लें।</p>
      </div></div>
  );
}
