import type { AutoOff, Data, Product } from '../types';
import { expiryJobs, offerOn, plainAuto, priceOf, type Model } from './predict';
import { starterCodes } from './catalog';
import { addDays, dateText, dayKey, fromKey, nameOf, rs, rsExact } from './util';

export const autoRule = (d: Data): AutoOff => d.shop.auto ?? plainAuto;

/** Puts goods that will not sell before their date on discount, and ends it when the reason is gone.
 *  A discount the owner gave by hand is never touched. Returns the same object when nothing changes. */
export function runAuto(d: Data, m: Model): Data {
  const on = autoRule(d).on, want = new Map<string, { price: number; until: string }>();
  if (on) for (const j of expiryJobs(d, m)) if (j.price !== null && !want.has(j.p.id)) want.set(j.p.id, { price: j.price, until: j.batch.exp! });
  let changed = false;
  const products = d.products.map((p) => {
    if (offerOn(p, m.now) && !p.offer!.auto) return p;
    const w = want.get(p.id);
    if (w ? p.offer?.price === w.price && p.offer.until === w.until : !p.offer?.auto) return p;
    changed = true;
    return { ...p, offer: w ? { ...w, auto: true } : undefined };
  });
  return changed ? { ...d, products } : d;
}

export const cutPrice = (p: Product, pct: number) => Math.max(1, Math.round(p.price * (1 - pct / 100)));
export const setOff = (d: Data, pids: string[], pct: number, now: number, days = 7): Data => ({
  ...d, products: d.products.map((p) => (pids.includes(p.id) ? { ...p, offer: pct > 0 ? { price: cutPrice(p, pct), until: dayKey(addDays(now, days)) } : undefined } : p)),
});
export const onOffer = (d: Data, now: number) => d.products.filter((p) => offerOn(p, now) && priceOf(p, now) < p.price);

export const byCode = (d: Data, code: string) => d.products.find((p) => p.codes?.includes(code)) ?? d.products.find((p) => p.id === starterCodes[code]);

/** The message for customers: goods on offer, and a coupon if one is chosen */
export function offerText(d: Data, goods: Product[], coupon: string | null, now: number) {
  const hi = d.lang === 'hi', c = d.coupons?.find((x) => x.code === coupon);
  const lines = goods.slice(0, 8).map((p) => `${nameOf(p, d.lang)}: ${rsExact(priceOf(p, now))}${hi ? ` (पहले ${rsExact(p.price)})` : ` (was ${rsExact(p.price)})`}`);
  const off = c && (c.pct ? `${c.pct}%` : rs(c.flat ?? 0)), till = c?.until ? dateText(fromKey(c.until), d.lang) : '';
  return [
    hi ? `नमस्ते {name}! ${d.shop.name} में छूट चल रही है।` : `Namaste {name}! There are offers at ${d.shop.name}.`,
    ...lines,
    c ? (hi ? `कोड ${c.code} बताएं और ${off} छूट पाएं${c.min ? `, कम से कम ${rs(c.min)} के बिल पर` : ''}${till ? `, ${till} तक` : ''}।` : `Say code ${c.code} for ${off} off${c.min ? ` on bills of ${rs(c.min)} or more` : ''}${till ? `, until ${till}` : ''}.`) : '',
  ].filter(Boolean).join('\n');
}
