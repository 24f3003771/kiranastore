import type { Coupon, Data, Pay, Product, SaleLine } from '../types';
import { expired, fefo, priceOf } from './predict';
import { fromKey, r3, startOfDay, uid } from './util';

export const lineAmount = (p: Product, qty: number, now: number) => Math.round(priceOf(p, now) * qty * 100) / 100;
/** What a coupon takes off this bill, or why it does not work */
export function couponOff(d: Data, cart: Record<string, number>, code: string, now: number): { amt: number; why?: 'none' | 'old' | 'min' | 'goods'; c?: Coupon } {
  const c = d.coupons?.find((x) => x.code === code.trim().toUpperCase());
  if (!c) return { amt: 0, why: 'none' };
  if (c.until && fromKey(c.until) < startOfDay(now)) return { amt: 0, why: 'old', c };
  if (c.min && cartTotal(d, cart, now) < c.min) return { amt: 0, why: 'min', c };
  const on = Object.entries(cart).reduce((s, [id, q]) => { const p = d.products.find((x) => x.id === id); return p && (!c.shelf || p.shelf === c.shelf) ? s + lineAmount(p, q, now) : s; }, 0);
  return on ? { amt: Math.min(Math.round(on), Math.round(c.pct ? on * c.pct / 100 : c.flat ?? 0)), c } : { amt: 0, why: 'goods', c };
}
export const cartTotal = (d: Data, cart: Record<string, number>, now: number) =>
  Math.round(Object.entries(cart).reduce((s, [id, q]) => {
    const p = d.products.find((x) => x.id === id);
    return s + (p ? lineAmount(p, q, now) : 0);
  }, 0));

/** Take stock from the batch that expires first. If the book says less than was sold, stock stops at zero. */
export function take(p: Product, qty: number, now: number) {
  let need = qty;
  const takes: SaleLine['takes'] = [];
  const used = new Map<string, number>();
  for (const b of fefo(p.batches)) {
    if (need <= 0) break;
    if (expired(b, now) || b.qty <= 0) continue;
    const q = Math.min(b.qty, need);
    takes.push({ batch: b.id, qty: r3(q), exp: b.exp });
    used.set(b.id, q);
    need = r3(need - q);
  }
  const batches = p.batches.map((b) => (used.has(b.id) ? { ...b, qty: r3(b.qty - used.get(b.id)!) } : b)).filter((b) => b.qty > 0);
  return { p: { ...p, batches }, takes };
}

export function sell(d: Data, cart: Record<string, number>, pay: Pay, cust: string | undefined, now: number, code?: string | null): Data {
  const lines: SaleLine[] = [];
  const products = d.products.map((p) => {
    const qty = cart[p.id];
    if (!qty) return p;
    const r = take(p, qty, now);
    lines.push({ pid: p.id, qty, amt: lineAmount(p, qty, now), cost: r3(p.cost * qty), takes: r.takes });
    return r.p;
  });
  if (!lines.length) return d;
  const off = code ? couponOff(d, cart, code, now) : null;
  const total = cartTotal(d, cart, now) - (off?.amt ?? 0);
  const id = uid();
  return {
    ...d, products,
    sales: [...d.sales, { id, t: now, lines, total, pay, cust, ...(off?.amt ? { off: { code: off.c!.code, amt: off.amt } } : {}) }],
    entries: pay === 'khata' && cust ? [...d.entries, { id: uid(), cust, t: now, amt: total, sale: id }] : d.entries,
  };
}

/** Cancel a saved sale: goods go back on the shelf and the khata entry goes away. */
export function cancelSale(d: Data, id: string): Data {
  const s = d.sales.find((x) => x.id === id);
  if (!s) return d;
  return {
    ...d,
    sales: d.sales.filter((x) => x.id !== id),
    entries: d.entries.filter((e) => e.sale !== id),
    products: d.products.map((p) => {
      const l = s.lines.find((x) => x.pid === p.id);
      if (!l) return p;
      const batches = p.batches.map((b) => ({ ...b }));
      for (const t of l.takes) {
        const b = batches.find((x) => x.id === t.batch);
        if (b) b.qty = r3(b.qty + t.qty);
        else batches.push({ id: t.batch, qty: t.qty, exp: t.exp });
      }
      return { ...p, batches };
    }),
  };
}

export interface Incoming { pid: string; qty: number; cost?: number; exp?: string }
export function receive(d: Data, items: Incoming[]): Data {
  const list = { ...d.list };
  const products = d.products.map((p) => {
    const mine = items.filter((i) => i.pid === p.id && i.qty > 0);
    if (!mine.length) return p;
    delete list[p.id];
    const cost = mine.findLast((i) => i.cost)?.cost;
    return {
      ...p,
      cost: cost ?? p.cost,
      counted: true,
      batches: [...p.batches, ...mine.map((i) => ({ id: uid(), qty: r3(i.qty), exp: i.exp || undefined }))],
    };
  });
  return { ...d, products, list };
}

/** Owner counted the shelf. Extra goes on the newest batch; missing comes off the oldest. */
export function setStock(old: Product, qty: number, now: number): Product {
  const p = { ...old, counted: true };
  const good = p.batches.filter((b) => !expired(b, now));
  const have = r3(good.reduce((s, b) => s + b.qty, 0));
  if (qty < have) return take(p, r3(have - qty), now).p;
  if (qty === have) return p;
  const last = fefo(good).at(-1);
  const add = r3(qty - have);
  return {
    ...p,
    batches: last ? p.batches.map((b) => (b.id === last.id ? { ...b, qty: r3(b.qty + add) } : b)) : [...p.batches, { id: uid(), qty: add }],
  };
}
