import type { Data } from '../types';
import { parse, type Said } from './parse';

export type Heard = { do: 'add' | 'remove'; said: Said } | { do: 'last' | 'bill' | 'stop' | 'none'; said: Said };
const REMOVE = /\b(hatao|hata|hatado|nikalo|nikal|remove|delete|cancel|wapas)\b|हटा|निकाल|रद्द|वापस/;
const BILL = /\b(bill|total|hisab|hisaab|checkout|payment)\b|बिल|टोटल|हिसाब|पेमेंट/;
const STOP = /\b(bas|band|stop|ruko|khatam|done|finish)\b|(^|\s)(बस|बंद|रुको|खत्म)/;

/** What one spoken sentence means at the counter */
export function hear(text: string, d: Data): Heard {
  const said = parse(text, d.products, d.customers), s = text.toLowerCase();
  if (REMOVE.test(s)) return { do: said.lines.length ? 'remove' : 'last', said };
  if (said.lines.length) return { do: 'add', said };
  if (BILL.test(s) || said.pay || said.cust || said.newName) return { do: 'bill', said };
  return { do: STOP.test(s) ? 'stop' : 'none', said };
}
/** The browser offers several guesses. Take the one that names the most goods and leaves the fewest unknown words. */
export const bestGuess = (alts: string[], d: Data) => alts.map((t, i) => { const p = parse(t, d.products, d.customers); return { t, n: p.lines.length * 3 + (p.cust ? 2 : 0) + (p.pay ? 1 : 0) - p.unknown.length - i * 0.1 }; }).sort((a, b) => b.n - a.n)[0]?.t ?? '';
