import type { Batch, Data, Entry, Lang, Pay, Product, Sale } from '../types';
import { popularity, shelfLife, starter } from './catalog';
import { expectOver, learn, plainAuto } from './predict';
import { DAY, addDays, dayKey, r3, startOfDay } from './util';

const empty = (lang: Lang): Data => ({
  v: 1, lang, shop: { name: '', upi: '', sample: false, auto: { ...plainAuto, on: true } },
  products: [], customers: [], sales: [], entries: [], closes: [], torn: {}, list: {},
});
export { empty };

/** A believable shop to try out. Same shop every time, dated from today. */
export function sampleShop(lang: Lang, now: number): Data {
  let seed = 20261225;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const weights = starter.map((p) => popularity[p.id]);
  const sum = weights.reduce((a, b) => a + b, 0);
  const item = () => { let x = rnd() * sum; let i = 0; while ((x -= weights[i]) > 0 && i < starter.length - 1) i++; return starter[i]; };

  const people = lang === 'hi'
    ? ['रमेश यादव', 'सुनीता देवी', 'इमरान खान', 'लक्ष्मी नायर', 'गुरप्रीत सिंह', 'शर्मा जी', 'फरीदा बेगम', 'मनोज कुमार']
    : ['Ramesh Yadav', 'Sunita Devi', 'Imran Khan', 'Lakshmi Nair', 'Gurpreet Singh', 'Sharma ji', 'Farida Begum', 'Manoj Kumar'];
  const customers = people.map((name, i) => ({ id: 'c' + i, name, auto: [0, 2, 5].includes(i) ? 7 : undefined, promise: i === 3 ? dayKey(addDays(now, -2)) : undefined }));

  const sales: Sale[] = [];
  let n = 0;
  const make = (t: number, pay: Pay) => {
    const lines = new Map<string, number>();
    for (let k = 1 + Math.floor(rnd() * 3.4); k > 0; k--) {
      const p = item();
      const q = p.unit === 'pc'
        ? (p.price <= 10 ? 1 + Math.floor(rnd() * 4) : rnd() < 0.8 ? 1 : 2) * (p.id === 'toffee' || p.id === 'eggs' ? 2 : 1)
        : pick([0.25, 0.5, 0.5, 1, 1, 2]);
      lines.set(p.id, r3((lines.get(p.id) ?? 0) + q));
    }
    const l = [...lines].map(([pid, qty]) => {
      const p = starter.find((x) => x.id === pid)!;
      return { pid, qty, amt: p.price * qty, cost: r3(p.cost * qty), takes: [] };
    });
    sales.push({ id: 's' + n++, t, lines: l, total: Math.round(l.reduce((a, x) => a + x.amt, 0)), pay });
  };
  const busy = [1.35, 0.85, 0.9, 0.95, 1, 1.05, 1.25];
  for (let d = 35; d >= 1; d--) {
    const day = startOfDay(addDays(now, -d));
    const count = Math.round((34 + rnd() * 10) * busy[new Date(day).getDay()]);
    for (let i = 0; i < count; i++) make(day + (7 + rnd() * 14) * 3600_000, rnd() < 0.56 ? 'cash' : 'upi');
  }
  const open = startOfDay(now) + (now - startOfDay(now) > 8 * 3600_000 ? 7 * 3600_000 : 0);
  const today = Math.max(4, Math.round(Math.min(1, (now - open) / (14 * 3600_000)) * 38));
  for (let i = 0; i < today; i++) make(open + rnd() * (now - open - 60_000), rnd() < 0.56 ? 'cash' : 'upi');

  // khata: [customer, days ago, amount]
  const entries: Entry[] = ([
    [0, 41, 620], [0, 27, 340], [0, 20, -400], [0, 6, 285], [1, 9, 410], [1, 3, 165], [2, 23, 780], [2, 11, 220],
    [3, 34, 450], [3, 18, 190], [4, 5, 350], [5, 52, 1240], [5, 30, 560], [5, 29, -500], [6, 12, 95], [7, 31, 300], [7, 14, -300],
  ] as const).map(([c, ago, amt], i) => ({ id: 'e' + i, cust: 'c' + c, t: startOfDay(addDays(now, -ago)) + 11 * 3600_000, amt, mode: amt < 0 ? ('cash' as const) : undefined }));
  const recent = sales.filter((s) => s.t < now - 2 * 3600_000).at(-3);
  if (recent) { recent.pay = 'khata'; recent.cust = 'c4'; entries.push({ id: 'ek', cust: 'c4', t: recent.t, amt: recent.total, sale: recent.id }); }

  sales.sort((a, b) => a.t - b.t);
  const m = learn(sales, now);
  const cover: Record<string, number> = { sugar: 0, maggi: 1, soap: -1, milk: 0, refined: 2, tea: 2, parle: 3 };
  const extra: Record<string, { days: number; mult: number }> = { bread: { days: 1, mult: 2.4 }, namkeen: { days: 9, mult: 2.2 }, juice: { days: 13, mult: 1.6 } };
  const products: Product[] = starter.map((p, i) => {
    const round = (q: number) => (p.unit === 'pc' ? Math.max(1, Math.round(q)) : Math.max(0.5, Math.round(q * 2) / 2));
    const exp = (d: number) => dayKey(addDays(now, d));
    const batches: Batch[] = [];
    const x = extra[p.id], c = cover[p.id] ?? 8 + (i * 7) % 13, life = shelfLife[p.id];
    if (x) batches.push({ id: 'b1' + p.id, qty: round(expectOver(m, p.id, x.days) * x.mult) + 2, exp: exp(x.days) });
    else if (c >= 0) {
      // goods that spoil fast are stocked for only as long as they last
      const days = life && life <= 15 ? Math.min(c, Math.max(0, life - 1)) : c;
      batches.push({ id: 'b1' + p.id, qty: round(expectOver(m, p.id, days) * 0.95), exp: life ? exp(life <= 15 ? life : Math.max(25, Math.round(life * 0.6))) : undefined });
    }
    if (p.id === 'curd') batches.push({ id: 'b0curd', qty: 3, exp: exp(-1) });
    return { ...p, counted: true, batches };
  });

  return {
    ...empty(lang),
    shop: { name: lang === 'hi' ? 'गुप्ता किराना स्टोर' : 'Gupta Kirana Store', upi: 'demo.shop@example', sample: true, auto: { ...plainAuto, on: true } },
    products, customers, sales, entries,
  };
}
export { DAY };
