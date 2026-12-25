import type { Customer, Data, Lang } from '../types';
import { balances } from './predict';
import { payUrl } from './pay';
import { dayKey, daysBetween, fromKey, rs } from './util';

/** WhatsApp number in full form (91...), or null when it cannot be right */
export function fullPhone(s?: string) {
  const n = (s ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const f = n.length === 10 ? '91' + n : n;
  return f.length >= 11 && f.length <= 15 ? f : null;
}
export const waLink = (text: string, phone?: string) => `https://wa.me/${fullPhone(phone) ?? ''}?text=${encodeURIComponent(text)}`;

export const stockText = (l: Lang) => (l === 'hi'
  ? 'नमस्ते {name}, {shop} से। आपके खाते में {amount} बाकी हैं। जब सुविधा हो, दे दीजिए। धन्यवाद।'
  : 'Namaste {name}, this is {shop}. {amount} is pending on your khata. Please pay when you can. Thank you.');

/** The owner's own wording if there is one, otherwise ours */
export function remindText(d: Data, name: string, amount: number) {
  const put: Record<string, string> = { name, shop: d.shop.name, amount: rs(amount) };
  return (d.shop.msg?.trim() || stockText(d.lang)).replace(/\{(name|shop|amount)\}/g, (_, k: string) => put[k])
    + (d.shop.upi ? `\n${d.lang === 'hi' ? 'यूपीआई से देने के लिए' : 'Pay by UPI'}: ${payUrl({ s: d.shop.name, u: d.shop.upi, a: Math.round(amount), n: name })}` : '');
}

export interface Due { c: Customer; amount: number; days: number }
/** Everyone who owes, oldest money first */
export function owing(d: Data, now: number): Due[] {
  const bal = balances(d);
  return d.customers.flatMap((c) => {
    const b = bal.get(c.id);
    return b && b.amount >= 1 && b.since !== null ? [{ c, amount: b.amount, days: daysBetween(b.since, now) }] : [];
  }).sort((a, b) => b.days - a.days);
}

/** Automatic reminders whose day has come. A promise that is still ahead is respected. */
export function dueReminders(d: Data, now: number): Due[] {
  return owing(d, now).filter(({ c, days }) => {
    if (!c.auto) return false;
    if (c.promise && c.promise >= dayKey(now)) return false;
    const wait = c.last ? Math.min(days, daysBetween(fromKey(c.last), now)) : days;
    return wait >= c.auto;
  });
}
/** Days until the next automatic reminder, or null when it is off or nothing is owed */
export function nextReminder(d: Data, id: string, now: number): number | null {
  const x = owing(d, now).find((o) => o.c.id === id);
  if (!x?.c.auto) return null;
  const wait = x.c.last ? Math.min(x.days, daysBetween(fromKey(x.c.last), now)) : x.days;
  const promise = x.c.promise && x.c.promise >= dayKey(now) ? daysBetween(now, fromKey(x.c.promise)) + 1 : 0;
  return Math.max(0, x.c.auto - wait, promise);
}
export const markReminded = (d: Data, id: string, day?: string): Data => ({ ...d, customers: d.customers.map((c) => (c.id === id ? { ...c, last: day } : c)) });
