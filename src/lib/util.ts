import type { Lang, Product, Unit } from '../types';

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const DAY = 86_400_000;
export const r3 = (n: number) => Math.round(n * 1000) / 1000;

export const dayKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
/** whole calendar days from a to b */
export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);

export const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const rsExact = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const nameOf = (p: Pick<Product, 'en' | 'hi'>, l: Lang) => (l === 'hi' ? p.hi : p.en);

export function qtyText(q: number, u: Unit, l: Lang) {
  const n = (x: number) => x.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (u === 'pc') return n(q);
  const [big, small] = u === 'kg' ? (l === 'hi' ? ['किलो', 'ग्राम'] : ['kg', 'g']) : l === 'hi' ? ['लीटर', 'मिली'] : ['litre', 'ml'];
  return q > 0 && q < 1 ? `${Math.round(q * 1000)} ${small}` : `${n(q)} ${big}`;
}
export const unitText = (u: Unit, l: Lang) =>
  u === 'pc' ? (l === 'hi' ? 'पैकेट' : 'packs') : u === 'kg' ? (l === 'hi' ? 'किलो' : 'kg') : l === 'hi' ? 'लीटर' : 'litres';

export const dateText = (t: number, l: Lang) =>
  new Date(t).toLocaleDateString(l === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
export const timeText = (t: number, l: Lang) =>
  new Date(t).toLocaleTimeString(l === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' });
export function whenText(t: number, now: number, l: Lang) {
  const d = daysBetween(t, now);
  if (d === 0) return timeText(t, l);
  if (d === 1) return l === 'hi' ? 'कल' : 'Yesterday';
  return dateText(t, l);
}
