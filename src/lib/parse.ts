import type { Customer, Pay, Product } from '../types';
import { r3 } from './util';

// Understands "do kilo chini aur ek Parle-G Ramesh ke khate mein", in Hindi or English letters. Runs on the phone.

/* ---------- letters ---------- */
const CONS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l',
};
const VOW: Record<string, string> = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e' };
const MAT: Record<string, string> = { 'ा': 'aa', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };

export function latin(s: string) {
  let out = '';
  const c = [...s.normalize('NFD')].filter((x) => x !== '\u093c');
  for (let i = 0; i < c.length; i++) {
    const x = c[i], n = c[i + 1];
    if (CONS[x]) {
      out += CONS[x];
      if (n && MAT[n]) { out += MAT[n]; i++; }
      else if (n === '\u094d') i++;
      else if (n && (CONS[n] || n === '\u0902' || n === '\u0901')) out += 'a';
    } else if (VOW[x]) out += VOW[x];
    else if (x === '\u0902' || x === '\u0901') out += 'n';
    else if (x >= '०' && x <= '९') out += String(x.charCodeAt(0) - 0x0966);
    else if (x !== '\u0903') out += x;
  }
  return out;
}

/** Spelling-proof form: cheeni, chini and चीनी all become the same key. */
export function key(word: string) {
  const w = latin(word.toLowerCase())
    .replace(/[^a-z0-9]/g, '')
    .replace(/chh/g, 'ch').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/x/g, 'ks').replace(/q/g, 'k')
    .replace(/ck/g, 'k').replace(/ee|ii|ea/g, 'i').replace(/oo|uu/g, 'u').replace(/y$/, 'i').replace(/ie$/, 'i')
    .replace(/c(?!h)/g, 'k').replace(/([bcdgjkpst])h/g, '$1')
    .replace(/(.)\1+/g, '$1');
  return w.slice(0, 1) + w.slice(1).replace(/a/g, '');
}

function dist(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return p[b.length];
}
const near = (a: string, b: string) => a === b || (a[0] === b[0] && dist(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 5 ? 1 : 0));

/* ---------- words ---------- */
const table = (o: Record<string, number>) => new Map(Object.entries(o).flatMap(([k, v]) => k.split(' ').map((w) => [w, v] as const)));
const NUM = table({
  'ek one an एक': 1, 'do two दो': 2, 'teen tin three तीन': 3, 'char chaar four चार': 4, 'panch paanch five पांच पाँच': 5,
  'chhe che chhah chah six छह छः छे': 6, 'saat seven सात': 7, 'aath eight आठ': 8, 'nau nine नौ': 9, 'das dus ten दस': 10,
  'gyarah eleven ग्यारह': 11, 'barah twelve बारह': 12, 'pandrah fifteen पंद्रह पन्द्रह': 15, 'bees twenty बीस': 20, 'pachis pachees पच्चीस': 25,
  'tees thirty तीस': 30, 'chalis chalees forty चालीस': 40, 'pachas pachaas fifty पचास': 50, 'saath sixty साठ': 60, 'sattar seventy सत्तर': 70,
  'assi eighty अस्सी': 80, 'nabbe ninety नब्बे': 90,
  'aadha adha aadhi adhi half आधा आधी': 0.5, 'dedh डेढ़ डेढ': 1.5, 'dhai ढाई': 2.5, 'pav paav पाव': 0.25, 'sava सवा': 1.25, 'paune pauna पौना पौने': 0.75,
});
const HUND = new Set(['sau', 'hundred', 'सौ']);
const THOU = new Set(['hazar', 'hazaar', 'thousand', 'हज़ार', 'हजार']);
const SADHE = new Set(['sadhe', 'saadhe', 'साढ़े', 'साढे']);
type U = 'kg' | 'g' | 'l' | 'ml' | 'pc' | 'doz' | 'rs';
const UNIT = new Map<string, U>(([
  ['kg', 'kilo kg kgs kilogram kilos किलो केजी किलोग्राम'], ['g', 'gram grams gm gms ग्राम'],
  ['l', 'litre liter litres liters ltr लीटर'], ['ml', 'ml एमएल मिली'],
  ['pc', 'packet packets pkt pack packs piece pieces pcs bottle bottles botal dabba dabbe पैकेट पीस पैक बोतल डब्बा डिब्बा'],
  ['doz', 'dozen darjan darzan दर्जन'], ['rs', 'rupay rupaye rupaya rupee rupees rupye rupiya rs ₹ रुपये रुपए रुपया रूपये रूपए रुपये'],
] as [U, string][]).flatMap(([u, w]) => w.split(' ').map((x) => [x, u] as const)));

const set = (s: string) => new Set(s.split(' '));
const OF = set('ka ki ke of का की के');
const AND = set('aur and or plus phir और तथा फिर');
const KHATA = set('khata khate khaate udhaar udhar udhari credit baki baaki खाता खाते उधार उधारी बाकी');
const PAID = set('diye diya diye jama paid gave given chukaye chukaya mile mila lautaya lautaye received दिए दिये दिया जमा चुकाए चुकाया मिले मिला लौटाए');
const CAME = set('aaya aaye aya aye aayi came arrived stock maal mal delivery आया आए आये आई माल स्टॉक');
const CASH = set('cash nakad nagad कैश नकद नगद');
const UPI = set('upi online phonepe gpay paytm googlepay यूपीआई ऑनलाइन फोनपे पेटीएम');
const ASK = set('kitna kitne kitni kaun kisko kisne kiska kab kya how who what which when कितना कितने कितनी कौन किसको किसने किसका कब क्या');
const VERB = set('likh likho likhna kar karo de दे लिख लिखो कर करो');
const STOP = set('mein me mai main ne ko se hai hain ho gaya gaye gayi the a to for in on from please bhai didi ji wala wali vala add write put sell sold becho likh likho likhna kar karo de dena do lo le liya lena aapka mera new naya में मे ने को से है हैं हो गया गए गई भाई दीदी जी वाला वाली लिख लिखो लिखना कर करो दे देना दो लो ले लिया बेचो नया');

/* ---------- matching ---------- */
interface Name { id: string; keys: string[] }
const names = new WeakMap<object, Name[]>();
function index<T extends { id: string }>(list: T[], words: (x: T) => string[]): Name[] {
  let x = names.get(list);
  if (!x) {
    x = list.flatMap((p) => [...new Set(words(p))].map((w) => ({ id: p.id, keys: w.toLowerCase().split(/[\s-]+/).map(key).filter(Boolean) })));
    names.set(list, x);
  }
  return x;
}
const prodIndex = (l: Product[]) => index(l, (p) => [p.en, p.hi, p.en.replace(/\s[\d.]+\s?(kg|g|ml|l)$/i, ''), ...p.aka]);
const custIndex = (l: Customer[]) => index(l, (c) => [c.name, c.name.split(' ')[0]]);

function longest(idx: Name[], keys: string[], i: number, exact: boolean) {
  let best: { id: string; n: number } | null = null;
  for (const c of idx) {
    const n = c.keys.length;
    if (!n || i + n > keys.length || (best && n <= best.n)) continue;
    if (c.keys.every((k, j) => (exact ? k === keys[i + j] : near(k, keys[i + j])))) best = { id: c.id, n };
  }
  return best;
}

/** Match a whole name, such as a line on a printed bill. */
export function findProduct(products: Product[], name: string): string | null {
  const keys = name.toLowerCase().split(/[\s\-/,()]+/).map(key).filter(Boolean);
  let best: { id: string; n: number } | null = null;
  for (const exact of [true, false]) {
    for (let i = 0; i < keys.length; i++) {
      const m = longest(prodIndex(products), keys, i, exact);
      if (m && (!best || m.n > best.n)) best = m;
    }
    if (best) return best.id;
  }
  return null;
}

/* ---------- sentence ---------- */
export interface Said {
  intent: 'sale' | 'stock' | 'paid' | 'due' | 'ask' | 'none';
  lines: { pid: string; qty: number }[];
  cust?: string;
  newName?: string;
  pay?: Pay;
  amount?: number;
  unknown: string[];
}

export function parse(text: string, products: Product[], customers: Customer[]): Said {
  const tok = text.normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/₹/g, ' ₹ ').replace(/₹\s*(\d+(?:\.\d+)?)/g, '$1 ₹')
    .replace(/(\d)([^\d\s.])/g, '$1 $2')
    .replace(/[,;+&\n]/g, ' and ').replace(/[?!।"'()]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/-/g, ' ')
    .split(/\s+/).filter(Boolean);
  const keys = tok.map(key);
  const pi = prodIndex(products), ci = custIndex(customers);
  const byId = new Map(products.map((p) => [p.id, p]));

  const out: Said = { intent: 'none', lines: [], unknown: [] };
  const lines: { pid: string; q: number | null; u: U | null }[] = [];
  let pend: { q: number; u: U | null } | null = null;
  let amount: number | undefined;
  let khata = false, paid = false, came = false, ask = false;

  const attach = () => {
    const last = lines.at(-1);
    if (pend && last && last.q === null) { last.q = pend.q; last.u = pend.u; pend = null; }
  };
  const number = (i: number): { q: number; n: number } | null => {
    let n = 0, q = 0, seen = false;
    const read = (w?: string) => (w === undefined ? undefined : /^\d+(\.\d+)?$/.test(w) ? Number(w) : NUM.get(w));
    if (SADHE.has(tok[i]) && read(tok[i + 1]) !== undefined) return { q: read(tok[i + 1])! + 0.5, n: 2 };
    const a = read(tok[i]);
    if (a !== undefined) { q = a; n = 1; seen = true; }
    for (const [w, k] of [[THOU, 1000], [HUND, 100]] as const) if (w.has(tok[i + n])) {
      q = (seen ? q : 1) * k; n++; seen = true;
      const b = read(tok[i + n]);
      if (b !== undefined && b < k && b >= 1) { q += b; n++; }
    }
    return seen ? { q, n } : null;
  };

  // "chini 2 kilo" style puts the number after the item; "2 kilo chini" puts it before.
  let numberFirst: boolean | null = null;

  for (let i = 0; i < tok.length;) {
    const w = tok[i];
    if (ASK.has(w)) { ask = true; i++; continue; }
    // "likh do", "de do": here "do" is a verb, not two
    if ((w === 'do' || w === 'दो') && i && VERB.has(tok[i - 1])) { i++; continue; }

    const found = longest(pi, keys, i, true);
    const exactItem = found?.n === 1 && (OF.has(w) || STOP.has(w)) ? null : found;
    const num = exactItem && exactItem.n > 1 ? null : number(i);
    if (num) {
      numberFirst ??= lines.length === 0;
      attach();
      i += num.n;
      let u: U | null = null;
      if (UNIT.has(tok[i])) u = UNIT.get(tok[i++])!;
      else if (tok[i] === 'g') { u = 'g'; i++; }
      else if (OF.has(tok[i]) && longest(pi, keys, i + 1, false)) u = 'rs'; // "20 ki chini"
      pend = { q: num.q, u };
      if (!numberFirst) attach();
      continue;
    }
    if (AND.has(w)) { attach(); i++; continue; }
    if (KHATA.has(w)) { khata = true; i++; continue; }
    if (PAID.has(w)) { paid = true; i++; continue; }
    if (CASH.has(w)) { out.pay = 'cash'; i++; continue; }
    if (UPI.has(w)) { out.pay = 'upi'; i++; continue; }

    // A name followed by "ke khate" or "ne" is a person, even if it sounds like an item.
    const c = longest(ci, keys, i, true);
    if (c && (!exactItem || c.n >= exactItem.n)) { out.cust = c.id; i += c.n; continue; }
    const m = exactItem ?? (CAME.has(w) || STOP.has(w) || OF.has(w) || UNIT.has(w) ? null : longest(pi, keys, i, false));
    if (m) {
      attach();
      lines.push({ pid: m.id, q: pend?.q ?? null, u: pend?.u ?? null });
      pend = null;
      i += m.n;
      continue;
    }
    if (CAME.has(w)) { came = true; i++; continue; }
    if (UNIT.has(w) || STOP.has(w) || OF.has(w)) { i++; continue; }
    const c2 = longest(ci, keys, i, false);
    if (c2) { out.cust = c2.id; i += c2.n; continue; }
    // unknown word before "ke khate" / "ne 500 diye" is a new customer's name
    let j = i + 1;
    while (j < tok.length && /^(bhai|didi|ji|भाई|दीदी|जी)$/.test(tok[j])) j++;
    if ((OF.has(tok[j]) && KHATA.has(tok[j + 1])) || tok[j] === 'ne' || tok[j] === 'ने') {
      const n = tok.slice(i, j).join(' ');
      out.newName = n.replace(/\b[a-z]/g, (x) => x.toUpperCase());
      i = j; continue;
    }
    out.unknown.push(w);
    i++;
  }
  attach();
  if (pend) amount = pend.q;

  for (const l of lines) {
    const p = byId.get(l.pid)!;
    const q = toQty(p, l.q, l.u);
    const same = out.lines.find((x) => x.pid === l.pid);
    if (same) same.qty = r3(same.qty + q);
    else out.lines.push({ pid: l.pid, qty: q });
  }
  const who = !!(out.cust || out.newName);
  if (khata && who) out.pay = 'khata';
  if (ask) out.intent = 'ask';
  else if (out.lines.length) out.intent = came ? 'stock' : 'sale';
  else if (amount && who) { out.intent = khata && !paid ? 'due' : 'paid'; out.amount = amount; }
  return out;
}

function toQty(p: Product, q: number | null, u: U | null): number {
  if (q === null) return 1;
  if (u === 'rs') return p.unit === 'pc' ? Math.max(1, Math.round(q / p.price)) : r3(q / p.price);
  if (u === 'doz') return q * 12;
  const base = u === 'g' || u === 'ml' ? q / 1000 : q;
  if (p.unit !== 'pc') return r3(base);
  // weight said for a packed item: turn it into packs
  if ((u === 'kg' || u === 'g' || u === 'l' || u === 'ml') && p.size) return Math.max(1, Math.round(base / p.size.n));
  return Math.max(1, Math.round(q));
}
