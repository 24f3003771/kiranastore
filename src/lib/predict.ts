import type { AutoOff, Batch, Data, Product, Sale } from '../types';
import { DAY, addDays, dayKey, daysBetween, fromKey, r3, startOfDay } from './util';

const WINDOW = 28;
export const MIN_HISTORY = 5;

export const expired = (b: Batch, now: number) => !!b.exp && fromKey(b.exp) < startOfDay(now);
export const inHand = (p: Product, now: number) => r3(p.batches.reduce((s, b) => s + (expired(b, now) ? 0 : b.qty), 0));
export const plainAuto: AutoOff = { on: false, tiers: [{ days: 30, pct: 10 }, { days: 15, pct: 20 }, { days: 7, pct: 30 }] };
export const offerOn = (p: Product, now: number) => !!p.offer && fromKey(p.offer.until) >= startOfDay(now);
export const priceOf = (p: Product, now: number) =>
  p.offer && fromKey(p.offer.until) >= startOfDay(now) ? p.offer.price : p.price;

export interface Model {
  now: number;
  days: number;
  weekday: number[];
  rate: Map<string, number>;
}

/** Learn each item's daily rate and the shop's busy weekdays from past sales. Today is left out: it is not finished. */
export function learn(sales: Sale[], now: number): Model {
  const today = startOfDay(now);
  let first = Infinity;
  const qty = new Map<string, Float64Array>();
  const money = new Float64Array(WINDOW + 1);
  for (const s of sales) {
    if (s.t >= today) continue;
    first = Math.min(first, s.t);
    const ago = daysBetween(s.t, now);
    if (ago < 1 || ago > WINDOW) continue;
    money[ago] += s.total;
    for (const l of s.lines) {
      let a = qty.get(l.pid);
      if (!a) qty.set(l.pid, (a = new Float64Array(WINDOW + 1)));
      a[ago] += l.qty;
    }
  }
  const days = first === Infinity ? 0 : Math.min(WINDOW, daysBetween(first, now));

  const weekday = Array(7).fill(1) as number[];
  if (days >= 14) {
    const sum = Array(7).fill(0), n = Array(7).fill(0);
    let all = 0;
    for (let i = 1; i <= days; i++) {
      const w = new Date(addDays(today, -i)).getDay();
      sum[w] += money[i]; n[w]++; all += money[i];
    }
    const avg = all / days;
    if (avg > 0) for (let w = 0; w < 7; w++) {
      // One or two weeks is thin evidence, so pull each factor halfway back to normal.
      weekday[w] = Math.min(1.6, Math.max(0.6, 1 + (sum[w] / n[w] / avg - 1) * (n[w] / (n[w] + 2))));
    }
  }

  const rate = new Map<string, number>();
  if (days > 0) for (const [pid, a] of qty) {
    let s = 0, w = 0;
    for (let i = 1; i <= days; i++) { const k = i <= 7 ? 2 : 1; s += a[i] * k; w += k; }
    rate.set(pid, s / w);
  }
  return { now, days, weekday, rate };
}

/** Expected sales on the day `ahead` days from now. For today, only the part of the shop day still left. */
export function expect(m: Model, pid: string, ahead: number) {
  const base = m.rate.get(pid) ?? 0;
  if (!base) return 0;
  const d = new Date(addDays(m.now, ahead));
  const left = ahead ? 1 : Math.min(1, Math.max(0, (21 - d.getHours() - d.getMinutes() / 60) / 14));
  return base * m.weekday[d.getDay()] * left;
}
export const expectOver = (m: Model, pid: string, days: number) => {
  let s = 0;
  for (let i = 0; i <= days; i++) s += expect(m, pid, i);
  return s;
};

/** Days until the item runs out, or null when there is not enough history. */
export function daysLeft(m: Model, p: Product): number | null {
  if (m.days < MIN_HISTORY || !m.rate.get(p.id)) return null;
  let left = inHand(p, m.now);
  if (left <= 0) return 0;
  for (let i = 0; i < 90; i++) {
    const e = expect(m, p.id, i);
    if (e >= left) return i;
    left -= e;
  }
  return 90;
}

/** How many days one purchase should last: a week and a day, or less for goods that spoil first. */
export const cover = (p: Product) => Math.min(8, p.keep ?? 8);

export function buyQty(m: Model, p: Product) {
  const have = inHand(p, m.now);
  const want = m.days < MIN_HISTORY || !m.rate.get(p.id) ? p.min * 2 : expectOver(m, p.id, cover(p));
  return Math.max(p.lot, Math.ceil(r3(want - have) / p.lot) * p.lot);
}

export type Job =
  | { kind: 'buy'; id: string; p: Product; days: number | null; have: number; qty: number }
  | { kind: 'expiry'; id: string; p: Product; batch: Batch; days: number; left: number; price: number | null }
  | { kind: 'owe'; id: string; cust: string; amount: number; days: number; late: boolean };

export function buyJobs(d: Data, m: Model): Extract<Job, { kind: 'buy' }>[] {
  return d.products.flatMap((p) => {
    if (!p.counted) return [];
    const days = daysLeft(m, p);
    const have = inHand(p, m.now);
    const low = days === null ? have < p.min : days <= Math.min(3, cover(p) - 1);
    return low ? [{ kind: 'buy' as const, id: 'buy:' + p.id, p, days, have, qty: buyQty(m, p) }] : [];
  }).sort((a, b) => (a.days ?? (a.have ? 2 : 0)) - (b.days ?? (b.have ? 2 : 0))
    || (m.rate.get(b.p.id) ?? 0) * b.p.price - (m.rate.get(a.p.id) ?? 0) * a.p.price);
}

export function expiryJobs(d: Data, m: Model): Extract<Job, { kind: 'expiry' }>[] {
  const out: Extract<Job, { kind: 'expiry' }>[] = [], rule = d.shop.auto ?? plainAuto;
  const tiers = [...rule.tiers].sort((a, b) => a.days - b.days), far = Math.max(15, ...tiers.map((t) => t.days));
  for (const p of d.products) {
    let ahead = 0; // stock that will be sold before this batch
    for (const b of fefo(p.batches)) {
      if (!b.exp || b.qty <= 0) continue;
      const days = daysBetween(m.now, fromKey(b.exp));
      if (days < 0) {
        out.push({ kind: 'expiry', id: 'exp:' + b.id, p, batch: b, days, left: b.qty, price: null });
        continue;
      }
      // Without sales to go by, only say so when the date is really close.
      if (days <= (m.days < MIN_HISTORY ? (p.keep ? 3 : far) : far)) {
        const sold = m.days < MIN_HISTORY ? 0 : expectOver(m, p.id, days);
        const raw = Math.min(b.qty, ahead + b.qty - sold);
        const left = p.unit === 'pc' ? Math.round(raw) : r3(raw);
        if (left >= (p.unit === 'pc' ? 1 : 0.5)) {
          const cut = 1 - (tiers.find((t) => days <= t.days)?.pct ?? 0) / 100;
          const price = Math.max(rule.loss ? 1 : Math.ceil(p.cost), Math.round(p.price * cut));
          out.push({ kind: 'expiry', id: 'exp:' + b.id, p, batch: b, days, left, price: price < p.price ? price : null });
        }
      }
      ahead += b.qty;
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

export const fefo = (b: Batch[]) => [...b].sort((x, y) => (x.exp ?? '9999').localeCompare(y.exp ?? '9999'));

/** Payments clear the oldest credit first, so `since` is the date of the oldest amount still unpaid. */
export function balances(d: Pick<Data, 'entries'>) {
  const by = new Map<string, { due: { t: number; amt: number }[]; paid: number }>();
  for (const e of [...d.entries].sort((a, b) => a.t - b.t)) {
    let x = by.get(e.cust);
    if (!x) by.set(e.cust, (x = { due: [], paid: 0 }));
    if (e.amt > 0) x.due.push({ t: e.t, amt: e.amt });
    else x.paid -= e.amt;
  }
  const out = new Map<string, { amount: number; since: number | null }>();
  for (const [id, x] of by) {
    let paid = x.paid;
    let since: number | null = null;
    let amount = -paid;
    for (const q of x.due) {
      amount += q.amt;
      if (since !== null) continue;
      if (paid >= q.amt - 0.01) paid -= q.amt;
      else since = q.t;
    }
    out.set(id, { amount: Math.round(amount * 100) / 100, since: amount > 0.01 ? since : null });
  }
  return out;
}

export function oweJobs(d: Data, m: Model): Extract<Job, { kind: 'owe' }>[] {
  const bal = balances(d);
  return d.customers.flatMap((c) => {
    const b = bal.get(c.id);
    if (!b || b.amount < 1 || b.since === null) return [];
    const days = daysBetween(b.since, m.now);
    const promise = c.promise ? daysBetween(m.now, fromKey(c.promise)) : null;
    const late = promise !== null && promise < 0;
    if (promise !== null ? promise > 0 : days <= 15) return [];
    return [{ kind: 'owe' as const, id: 'owe:' + c.id, cust: c.id, amount: b.amount, days, late }];
  }).sort((a, b) => Number(b.late) - Number(a.late) || b.amount * b.days - a.amount * a.days);
}

export const hidden = (d: Data, id: string, now: number) => (d.torn[id] ?? '') > dayKey(now);

export function dayTotals(d: Data, t: number) {
  const from = startOfDay(t), to = addDays(from, 1);
  const r = { sales: 0, cash: 0, upi: 0, khata: 0, profit: 0, got: 0, gotCash: 0, bills: 0 };
  for (let i = d.sales.length - 1; i >= 0; i--) {
    const s = d.sales[i];
    if (s.t < from || s.t >= to) continue;
    r.sales += s.total; r[s.pay] += s.total; r.bills++;
    r.profit += s.total - s.lines.reduce((a, l) => a + l.cost, 0);
  }
  for (const e of d.entries) if (e.amt < 0 && e.t >= from && e.t < to) {
    r.got -= e.amt;
    if (e.mode !== 'upi') r.gotCash -= e.amt;
  }
  return r;
}
export { DAY };
