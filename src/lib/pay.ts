import qrcode from 'qrcode-generator';
import { rs } from './util';

export interface PayAsk { s: string; u: string; a: number; n?: string }
export const upiLink = (id: string, shop: string, amount: number) => `upi://pay?pa=${id}&pn=${encodeURIComponent(shop)}&am=${amount.toFixed(2)}&cu=INR`;

/** The details sit after the #, so they stay in the customer's phone and are not sent to any server. */
export function payUrl(x: PayAsk) {
  const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${globalThis.location?.origin ?? 'https://ladi-kirana.vercel.app'}/#/pay/${b}`;
}
export function readPay(s: string): PayAsk | null {
  try {
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    return typeof x.s === 'string' && /^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(x.u) && x.a > 0 && x.a < 1e6 ? { s: x.s.slice(0, 80), u: x.u, a: Number(x.a), n: typeof x.n === 'string' ? x.n.slice(0, 80) : undefined } : null;
  } catch { return null; }
}
const make = (x: PayAsk) => { const q = qrcode(0, 'M'); q.addData(upiLink(x.u, x.s, x.a)); q.make(); return q; };
export const qrSvg = (x: PayAsk) => make(x).createSvgTag({ scalable: true, margin: 2 });

/** A picture with the QR and the amount, to send in a chat */
export async function qrPicture(x: PayAsk): Promise<File> {
  const q = make(x), n = q.getModuleCount(), k = Math.floor(560 / n), side = k * n, c = document.createElement('canvas');
  c.width = 720; c.height = side + 300;
  const g = c.getContext('2d')!, left = (720 - side) / 2;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 720, c.height);
  g.fillStyle = '#12372A'; g.fillRect(0, 0, 720, 96);
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 38px "Anek Devanagari Variable", sans-serif'; g.fillText(x.s, 360, 62, 680);
  g.fillStyle = '#14261D'; for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) g.fillRect(left + i * k, 126 + r * k, k, k);
  g.font = '800 72px "Anek Devanagari Variable", sans-serif'; g.fillText(rs(x.a), 360, side + 218);
  g.font = '500 28px "Anek Devanagari Variable", sans-serif'; g.fillText(x.u, 360, side + 266, 680);
  const b = await new Promise<Blob>((ok, bad) => c.toBlob((z) => (z ? ok(z) : bad()), 'image/png'));
  return new File([b], 'pay.png', { type: 'image/png' });
}
