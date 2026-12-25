import type { Data, Lang, Pay, Shelf } from '../types';
import { offerOn } from './predict';
import { setOff } from './promo';
import { answer } from './ask';
import { parse } from './parse';
import { balances, buyJobs, buyQty, dayTotals, daysLeft, expiryJobs, inHand, type Model } from './predict';
import { owing } from './remind';
import { receive, sell } from './shop';
import { addDays, dayKey, nameOf, rs, uid } from './util';

/** What the munim can do. It only proposes; nothing is written until the owner taps the button. */
export type Act =
  | { do: 'sale'; lines: Line[]; cust?: string; newName?: string; pay?: Pay }
  | { do: 'stock'; lines: Line[] }
  | { do: 'order'; lines: Line[] }
  | { do: 'paid' | 'due'; cust?: string; newName?: string; amount: number }
  | { do: 'person'; cust?: string; name: string; phone?: string; auto?: number }
  | { do: 'auto'; custs: string[]; days: number }
  | { do: 'remind'; custs: string[] }
  | { do: 'offer'; items: { pid: string; price: number; until: string }[] }
  | { do: 'price'; pid: string; price: number }
  | { do: 'cut'; pids: string[]; pct: number }
  | { do: 'coupon'; code: string; pct: number; shelf?: Shelf };
export interface Line { pid: string; qty: number }
export interface Reply { text: string; acts: Act[]; go?: string; lost?: boolean; unsure?: boolean }

const REMIND = /remind|yaad\s*(dila|kar)|takaz|taqaz|याद\s*(दिला|कर)|रिमाइंड|तकाज/;
const ORDER = /manga\s?(o|do|na|lo|wa)|\border\b|buying list|mang(wa|va)|मंगा|मंगवा|ऑर्डर/;
const OFFER = /discount|\boffer|chh?oo?t\b|sast[ae]|छूट|ऑफर|सस्त/;
const PRICE = /\b(daam|dam|price|rate|bhav|bhaav)\b|दाम|भाव|रेट/;
const PLAN = /kya kar(na|u|oo)|aaj ka kaam|kaam bata|what (should|do) i do|today'?s work|\bplan\b|क्या कर(ना|ूं|ूँ)|आज का काम|काम बता/;
const HELLO = /^(hi|hello|hey|namaste|help|madad|नमस्ते|हेलो|मदद)[\s!?.]*$/;
const ASKING = /\?|kitn|kaun|\bkya\b|\bwho\b|\bwhat\b|how much|which|कितन|कौन|क्या/;
const COUPON = /coupon|cupon|kupan|कूपन/, TELL = /\b(bhej|bhejo|bata|batao|send|tell)\b|भेज|बता/;
const SHELF: [Shelf, RegExp][] = [['snack', /biscuit|biskut|snack|namkeen|बिस्कुट|बिस्किट|नमकीन/], ['staple', /ration|anaj|राशन|अनाज/], ['dairy', /dairy|डेयरी/], ['drink', /cold ?drink|thanda|ठंडा|कोल्ड/], ['wash', /face ?wash|sabun|washing|cleaning|साबुन|सफाई|सफ़ाई/]];
const ALL = /\b(sab|sabko|sabhi|sabka|all|everyone|everybody)\b|सब/;
const NAMEWORDS = new Set('add new naya nayi customer grahak khata kholo khol number no phone mobile whatsapp ka ki ke ko hai save karo kar jodo jod do name naam and aur the for of is ग्राहक नया नई नंबर फोन फ़ोन मोबाइल व्हाट्सऐप का की के को है जोड़ो जोड़ें जोड़ सेव करो खाता नाम और'.split(' '));

const everyDays = (s: string) => {
  const n = /(?:har|every|हर)\s+(\d+)\s*(?:din|day|दिन)/.exec(s)?.[1];
  if (n) return Math.min(90, Math.max(1, Number(n)));
  return /har (hafte|hafta)|every week|weekly|हर हफ्त|हर हफ़्त/.test(s) ? 7 : /har roz|every day|daily|हर रोज/.test(s) ? 1 : null;
};
const digits = (s: string) => s.replace(/[०-९]/g, (x) => String(x.charCodeAt(0) - 0x0966));

export function plan(d: Data, m: Model, lang: Lang): Reply {
  const L = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  const buy = buyJobs(d, m).filter((j) => !(j.p.id in d.list)), exp = expiryJobs(d, m), owe = owing(d, m.now).filter((o) => o.days > 15);
  const acts: Act[] = [];
  if (buy.length) acts.push({ do: 'order', lines: buy.map((j) => ({ pid: j.p.id, qty: j.qty })) });
  const cut = exp.filter((j) => j.price !== null && !offerOn(j.p, m.now));
  if (cut.length) acts.push({ do: 'offer', items: cut.map((j) => ({ pid: j.p.id, price: j.price!, until: j.batch.exp! })) });
  if (owe.length) acts.push({ do: 'remind', custs: owe.map((o) => o.c.id) });
  const dead = exp.filter((j) => j.days < 0).map((j) => nameOf(j.p, lang));
  const t = dayTotals(d, m.now);
  const head = L(`Sold ${rs(t.sales)} so far today.`, `आज अब तक ${rs(t.sales)} की बिक्री हुई।`);
  const tail = acts.length ? L(' This is what needs doing:', ' अब यह काम करने हैं:') : L(' Nothing is urgent.', ' अभी कोई ज़रूरी काम नहीं है।');
  return { text: head + (dead.length ? L(` ${dead.join(', ')} has expired stock, take it off the shelf.`, ` ${dead.join(', ')} में तारीख निकला माल है, शेल्फ़ से हटा दें।`) : '') + tail, acts };
}

function one(t: string, d: Data, m: Model, lang: Lang): Reply {
  const L = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  const s = digits(t.toLowerCase().normalize('NFC'));
  const every = everyDays(s);

  // a phone number: a new customer, or the number of one we know
  const ph = /(?:\+?91[\s-]?)?([6-9]\d{4})[\s-]?(\d{5})(?!\d)/.exec(s);
  const adding = /\b(add|new|naya|nayi|jodo)\b.*\b(customer|grahak)\b|नया ग्राहक|ग्राहक जोड़/.test(s);
  if (ph || (adding && !REMIND.test(s))) {
    const rest = digits(t).replace(ph ? digits(t).slice(ph.index, ph.index + ph[0].length) : '', ' ');
    const cust = adding ? undefined : parse(rest, [], d.customers).cust;
    const name = cust ? d.customers.find((c) => c.id === cust)!.name
      : rest.replace(/[^\p{L}\p{M}\s.]/gu, ' ').split(/\s+/).filter((w) => w && !NAMEWORDS.has(w.toLowerCase().normalize('NFC')) && !NAMEWORDS.has(w.normalize('NFKC'))).slice(0, 4).join(' ').replace(/\b[a-z]/g, (x) => x.toUpperCase());
    if (!name) return { text: L('Whose number is it? Say it like "Suresh 98765 43210".', 'यह किसका नंबर है? ऐसे लिखें: "सुरेश 98765 43210"।'), acts: [] };
    return { text: '', acts: [{ do: 'person', cust, name, phone: ph ? ph[1] + ph[2] : undefined, auto: REMIND.test(s) ? every ?? 7 : undefined }] };
  }

  if (REMIND.test(s)) {
    const cust = parse(s.replace(/(har|every|हर)\s+\d+/, ' '), [], d.customers).cust;
    const owes = owing(d, m.now);
    const custs = cust ? [cust] : ALL.test(s) || every ? owes.map((o) => o.c.id) : owes.filter((o) => o.days > 15).map((o) => o.c.id);
    if (cust && !every && !owes.some((o) => o.c.id === cust)) return { text: L(`${d.customers.find((c) => c.id === cust)!.name} owes nothing.`, `${d.customers.find((c) => c.id === cust)!.name} पर कुछ बाकी नहीं है।`), acts: [] };
    if (!custs.length) return { text: L('Nobody needs a reminder.', 'अभी किसी को याद दिलाने की ज़रूरत नहीं।'), acts: [] };
    return { text: '', acts: [every ? { do: 'auto', custs, days: every } : { do: 'remind', custs }] };
  }
  if (PLAN.test(s)) return plan(d, m, lang);
  if (HELLO.test(s)) return { text: L('Namaste! Tell me a sale, new stock, a payment or a customer\'s number, or ask what to do today.', 'नमस्ते! बिक्री, नया माल, पैसे या ग्राहक का नंबर बताइए, या पूछिए कि आज क्या करना है।'), acts: [] };

  const said = parse(t, d.products, d.customers);
  const pct = Number(/(\d{1,2})\s*(%|percent|pratishat|fisdi|प्रतिशत|परसेंट|फीसदी|फ़ीसदी)/.exec(s)?.[1] ?? 0), shelf = SHELF.find(([, r]) => r.test(s))?.[0];
  if (COUPON.test(s) && !ASKING.test(s)) {
    if (!pct) return { text: L('How much off? Say it like "make coupon SAVE10 for 10%".', 'कितनी छूट? ऐसे बोलें: "10% का कूपन SAVE10 बनाओ"।'), acts: [], go: 'offers' };
    const code = t.match(/\b[A-Za-z]+\d+\b/)?.[0].toUpperCase() ?? `SAVE${pct}`;
    return d.coupons?.some((c) => c.code === code) ? { text: L(`Coupon ${code} already exists.`, `कूपन ${code} पहले से है।`), acts: [], go: 'offers' } : { text: '', acts: [{ do: 'coupon', code, pct, shelf }] };
  }
  if (TELL.test(s) && OFFER.test(s)) return { text: L('Your offer message is ready. Press Tell customers.', 'ऑफर का संदेश तैयार है। "ग्राहकों को बताएं" दबाएं।'), acts: [], go: 'offers' };
  if (pct && !ASKING.test(s)) {
    const pids = said.lines.length ? said.lines.map((l) => l.pid) : shelf ? d.products.filter((p) => p.shelf === shelf).map((p) => p.id) : [];
    if (pids.length) return { text: '', acts: [{ do: 'cut', pids, pct }] };
  }
  if (OFFER.test(s) && !ASKING.test(s)) {
    const items = expiryJobs(d, m).filter((j) => j.price !== null && (!said.lines.length || said.lines.some((l) => l.pid === j.p.id)));
    if (items.length) return { text: '', acts: [{ do: 'offer', items: items.map((j) => ({ pid: j.p.id, price: j.price!, until: j.batch.exp! })) }] };
    return { text: L('No offer is needed. These goods will sell before their date, or the price cannot go lower without a loss.', 'छूट की ज़रूरत नहीं है। यह माल तारीख से पहले बिक जाएगा, या इससे कम में नुकसान होगा।'), acts: [] };
  }
  if (PRICE.test(s) && !ASKING.test(s) && said.lines.length === 1) {
    const n = s.match(/\d+(\.\d+)?/g)?.at(-1);
    if (n && Number(n) > 0) return { text: '', acts: [{ do: 'price', pid: said.lines[0].pid, price: Number(n) }] };
  }
  if (ORDER.test(s) && !ASKING.test(s)) {
    const lines = said.lines.length
      ? said.lines.map((l) => ({ pid: l.pid, qty: l.qty === 1 && !/\d|\b(ek|one)\b|एक/.test(s) ? buyQty(m, d.products.find((p) => p.id === l.pid)!) : l.qty }))
      : buyJobs(d, m).filter((j) => !(j.p.id in d.list)).map((j) => ({ pid: j.p.id, qty: j.qty }));
    return lines.length ? { text: '', acts: [{ do: 'order', lines }] } : { text: L('Everything that is running out is already on the buying list.', 'जो खत्म हो रहा है, वह सब सूची में है।'), acts: [], go: 'list' };
  }

  const note = said.unknown.length ? L(`I did not understand: ${said.unknown.join(', ')}. Please check.`, `यह समझ नहीं आया: ${said.unknown.join(', ')}। देख लीजिए।`) : '';
  if (said.intent === 'sale') return { text: note, unsure: said.unknown.length > 1, acts: [{ do: 'sale', lines: said.lines, cust: said.cust, newName: said.newName, pay: said.pay }] };
  if (said.intent === 'stock') return { text: note, unsure: said.unknown.length > 1, acts: [{ do: 'stock', lines: said.lines }] };
  if ((said.intent === 'paid' || said.intent === 'due') && said.amount && (said.cust || said.newName)) return { text: note, unsure: said.unknown.length > 1, acts: [{ do: said.intent, cust: said.cust, newName: said.newName, amount: said.amount }] };
  if (said.intent === 'ask' || /\?|owe|sold|profit|buy|udhaar|bika|बिक|मुनाफ|उधार/i.test(t)) {
    const a = answer(t, d, m, lang);
    return { text: a.text, acts: [], go: a.go, lost: !a.go };
  }
  return { text: L('I did not understand. Try: "2 kilo sugar and one Parle-G", "Ramesh paid 500" or "remind everyone".', 'समझ नहीं आया। ऐसे कहें: "दो किलो चीनी और एक पारले-जी", "रमेश ने 500 दिए" या "सबको याद दिलाओ"।'), acts: [], lost: true };
}

const CMD = new RegExp([REMIND, ORDER, OFFER, PRICE].map((r) => r.source).join('|') + '|[6-9]\\d{9}|\\b(ne|paid|gave|diye|aaya|aaye|came|sold|becha|khate|khata|udhaar)\\b|बेचा|खाते|उधार|दिए|दिये|आया|आए');

/** Understands one or several requests in a sentence. Works on the phone, without internet. */
export function think(text: string, d: Data, m: Model, lang: Lang): Reply {
  const parts = text.split(/[;\n।]+|\.\s+|\s+(?:phir|then|फिर)\s+|\s+(?:aur|and|और)\s+/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1 && parts.every((p) => CMD.test(p.toLowerCase()))) {
    const rs1 = parts.map((p) => one(p, d, m, lang));
    // Only split when every part makes sense alone; "2 chini aur 3 maggi aaya" is one request.
    const kinds = new Set(rs1.flatMap((r) => r.acts.map((a) => a.do)));
    if (rs1.every((r) => r.acts.length && !(r.text && r.acts[0].do === 'sale')) && kinds.size > 1 && !(kinds.has('stock') && kinds.has('sale'))) return { text: '', acts: merge(rs1.flatMap((r) => r.acts)) };
  }
  return one(text, d, m, lang);
}
function merge(acts: Act[]) {
  const out: Act[] = [];
  for (const a of acts) {
    const b = out.at(-1);
    if (b && a.do === 'order' && b.do === 'order') b.lines = [...b.lines, ...a.lines];
    else if (b && a.do === 'remind' && b.do === 'remind') b.custs = [...new Set([...b.custs, ...a.custs])];
    else if (b && a.do === 'sale' && b.do === 'sale' && !b.cust && !b.newName) out[out.length - 1] = { ...a, lines: [...b.lines, ...a.lines] };
    else out.push(a);
  }
  return out;
}

/** Write an approved action into the shop's records. Reminders are sent from the screen, so they change nothing here. */
export function apply(d: Data, a: Act, now: number, pay?: Pay): Data {
  let id = 'cust' in a ? a.cust : undefined;
  let x = d;
  const person = () => {
    if (!id && 'newName' in a && a.newName) { id = 'c' + uid(); x = { ...x, customers: [...x.customers, { id, name: a.newName }] }; }
    return id;
  };
  switch (a.do) {
    case 'sale': {
      const cart: Record<string, number> = {};
      for (const l of a.lines) cart[l.pid] = (cart[l.pid] ?? 0) + l.qty;
      const how = pay ?? a.pay ?? 'cash';
      const who = how === 'khata' ? person() : undefined;
      return how === 'khata' && !who ? d : sell(x, cart, how, who, now);
    }
    case 'stock': return receive(d, a.lines);
    case 'order': return { ...d, list: { ...d.list, ...Object.fromEntries(a.lines.map((l) => [l.pid, l.qty])) } };
    case 'paid': case 'due': {
      const who = person();
      if (!who) return d;
      const paid = a.do === 'paid';
      return {
        ...x, entries: [...x.entries, { id: uid(), cust: who, t: now, amt: paid ? -a.amount : a.amount, mode: paid ? 'cash' : undefined }],
        customers: paid ? x.customers.map((c) => (c.id === who ? { ...c, promise: undefined } : c)) : x.customers,
      };
    }
    case 'person': {
      const more = { ...(a.phone ? { phone: a.phone } : {}), ...(a.auto ? { auto: a.auto } : {}) };
      return a.cust ? { ...d, customers: d.customers.map((c) => (c.id === a.cust ? { ...c, ...more } : c)) }
        : { ...d, customers: [...d.customers, { id: 'c' + uid(), name: a.name, ...more }] };
    }
    case 'auto': return { ...d, customers: d.customers.map((c) => (a.custs.includes(c.id) ? { ...c, auto: a.days } : c)) };
    case 'offer': return { ...d, products: d.products.map((p) => { const o = a.items.find((i) => i.pid === p.id); return o ? { ...p, offer: { price: o.price, until: o.until } } : p; }) };
    case 'cut': return setOff(d, a.pids, a.pct, now);
    case 'coupon': return { ...d, coupons: [...(d.coupons ?? []), { id: uid(), code: a.code, pct: a.pct, shelf: a.shelf, until: dayKey(addDays(now, 30)) }] };
    case 'price': return { ...d, products: d.products.map((p) => (p.id === a.pid ? { ...p, price: a.price } : p)) };
    case 'remind': return d;
  }
}

/* ---------- optional online brain ---------- */

/** What the online AI is told about the shop. Phone numbers and past bills are left out. */
export function brief(d: Data, m: Model) {
  const bal = balances(d), t = dayTotals(d, m.now), w = [0, 1, 2, 3, 4, 5, 6].map((i) => dayTotals(d, m.now - i * 86_400_000));
  return {
    shop: d.shop.name, today: { sales: t.sales, profit: Math.round(t.profit), khata: t.khata }, last7days: w.map((x) => Math.round(x.sales)),
    goods: d.products.map((p) => ({ id: p.id, name: p.en, unit: p.unit, price: p.price, cost: p.cost, stock: p.counted ? inHand(p, m.now) : null, daysLeft: daysLeft(m, p) })),
    expiring: expiryJobs(d, m).map((j) => ({ id: j.p.id, days: j.days, extra: j.left, offerPrice: j.price })),
    customers: d.customers.map((c) => ({ id: c.id, name: c.name, owes: bal.get(c.id)?.amount ?? 0 })),
  };
}

/** The AI's answer is checked against the shop's own records; anything that does not fit is dropped. */
export function checkActs(raw: unknown, d: Data, m: Model): Act[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).flatMap((r): Act[] => {
    const x = r as Record<string, unknown>;
    const lines = (Array.isArray(x.items) ? x.items : []).flatMap((i: Record<string, unknown>) => {
      const p = d.products.find((y) => y.id === i?.id), q = Number(i?.qty);
      return p && (q > 0 || x.type === 'discount' || x.type === 'price') && !(q >= 100_000) ? [{ pid: p.id, qty: p.unit === 'pc' ? Math.max(1, Math.round(q || 1)) : Math.round((q || 1) * 1000) / 1000 }] : [];
    });
    const c = d.customers.find((y) => y.id === x.customer);
    const name = String(x.newName ?? '').trim().slice(0, 60) || undefined;
    const amount = Number(x.amount), days = Math.round(Number(x.days));
    const who = c ? { cust: c.id } : name ? { newName: name } : null;
    switch (x.type) {
      case 'sale': return lines.length ? [{ do: 'sale', lines, ...who, pay: x.pay === 'cash' || x.pay === 'upi' || (x.pay === 'khata' && who) ? (x.pay as Pay) : undefined }] : [];
      case 'stock': case 'order': return lines.length ? [{ do: x.type, lines }] : [];
      case 'paid': case 'due': return who && amount > 0 && amount < 1e7 ? [{ do: x.type, ...who, amount }] : [];
      case 'customer': {
        const ph = String(x.phone ?? '').replace(/\D/g, '').slice(-10);
        return c || name ? [{ do: 'person', cust: c?.id, name: c?.name ?? name!, phone: /^[6-9]\d{9}$/.test(ph) ? ph : undefined, auto: days > 0 && days <= 90 ? days : undefined }] : [];
      }
      case 'auto_remind': return days > 0 && days <= 90 ? [{ do: 'auto', custs: c ? [c.id] : owing(d, m.now).map((o) => o.c.id), days }] : [];
      case 'remind': return [{ do: 'remind', custs: c ? [c.id] : owing(d, m.now).map((o) => o.c.id) }].filter((a) => a.custs.length) as Act[];
      case 'offer': {
        const ids = new Set(lines.map((l) => l.pid));
        const items = expiryJobs(d, m).filter((j) => j.price !== null && (!ids.size || ids.has(j.p.id))).map((j) => ({ pid: j.p.id, price: j.price!, until: j.batch.exp! }));
        return items.length ? [{ do: 'offer', items }] : [];
      }
      case 'discount': { const pids = lines.map((l) => l.pid); return pids.length && amount > 0 && amount <= 90 ? [{ do: 'cut', pids, pct: Math.round(amount) }] : []; }
      case 'coupon': { const code = String(x.newName ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14); return code.length > 2 && amount > 0 && amount <= 90 && !d.coupons?.some((k) => k.code === code) ? [{ do: 'coupon', code, pct: Math.round(amount) }] : []; }
      case 'price': return lines.length && amount > 0 && amount < 1e6 ? [{ do: 'price', pid: lines[0].pid, price: amount }] : [];
      default: return [];
    }
  });
}
