import type { Data, Lang } from '../types';
import { balances, buyJobs, dayTotals, daysLeft, expiryJobs, inHand, type Model } from './predict';
import { addDays, nameOf, qtyText, rs } from './util';
import { parse } from './parse';

export interface Answer { text: string; go?: string }

/** Answers questions from the shop's own records. Nothing leaves the phone. */
export function answer(q: string, d: Data, m: Model, lang: Lang): Answer {
  const s = q.toLowerCase();
  const has = (...w: string[]) => w.some((x) => s.includes(x));
  const L = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  const said = parse(q, d.products, d.customers);
  const bal = balances(d);

  if (said.cust) {
    const c = d.customers.find((x) => x.id === said.cust)!;
    const b = bal.get(c.id)?.amount ?? 0;
    return b > 0
      ? { text: L(`${c.name} owes ${rs(b)}.`, `${c.name} पर ${rs(b)} बाकी हैं।`), go: 'khata/' + c.id }
      : { text: L(`${c.name} owes nothing.`, `${c.name} पर कुछ बाकी नहीं है।`), go: 'khata/' + c.id };
  }
  if (said.lines.length) {
    const p = d.products.find((x) => x.id === said.lines[0].pid)!;
    const have = inHand(p, m.now), n = daysLeft(m, p), name = nameOf(p, lang);
    const base = have > 0
      ? L(`${name}: ${qtyText(have, p.unit, lang)} left.`, `${name}: ${qtyText(have, p.unit, lang)} बचा है।`)
      : L(`${name} is finished.`, `${name} खत्म है।`);
    const more = have > 0 && n !== null
      ? n === 0 ? L(' It will run out today.', ' आज खत्म हो जाएगा।') : L(` Enough for about ${n} ${n === 1 ? 'day' : 'days'}.`, ` लगभग ${n} दिन चलेगा।`)
      : '';
    return { text: base + more, go: 'stock/' + p.id };
  }
  if (has('udhaar', 'udhar', 'owe', 'credit', 'khata', 'baki', 'baaki', 'pending', 'paise dene', 'उधार', 'बाकी', 'खाता', 'खाते', 'पैसे देने', 'पैसे लेने', 'paise lene')) {
    const list = d.customers.map((c) => ({ c, b: bal.get(c.id)?.amount ?? 0 })).filter((x) => x.b >= 1).sort((a, b) => b.b - a.b);
    if (!list.length) return { text: L('Nobody owes you money.', 'किसी पर कुछ बाकी नहीं है।'), go: 'khata' };
    const sum = list.reduce((a, x) => a + x.b, 0);
    const top = list.slice(0, 3).map((x) => `${x.c.name} ${rs(x.b)}`).join(', ');
    return { text: L(`${list.length} customers owe ${rs(sum)}. Most: ${top}.`, `${list.length} ग्राहकों पर ${rs(sum)} बाकी हैं। सबसे ज़्यादा: ${top}।`), go: 'khata' };
  }
  if (has('expir', 'kharab', 'date', 'एक्सपायर', 'खराब', 'ख़राब')) {
    const j = expiryJobs(d, m);
    if (!j.length) return { text: L('Nothing is at risk of expiring.', 'कुछ भी खराब होने वाला नहीं है।'), go: 'stock' };
    return { text: L('Sell soon: ', 'जल्दी बेचें: ') + j.slice(0, 4).map((x) => nameOf(x.p, lang)).join(', ') + L('.', '।'), go: 'stock' };
  }
  if (has('buy', 'order', 'mangana', 'mangwa', 'kharid', 'khatam', 'run out', 'finish', 'low', 'मंगा', 'मँगा', 'खरीद', 'ख़रीद', 'खत्म', 'ख़त्म', 'लाना')) {
    const j = buyJobs(d, m);
    if (!j.length) return { text: L('Nothing to buy right now.', 'अभी कुछ नहीं मंगाना है।'), go: 'list' };
    return { text: L(`Buy ${j.length} items. First: `, `${j.length} चीज़ें मंगानी हैं। पहले: `) + j.slice(0, 4).map((x) => nameOf(x.p, lang)).join(', ') + L('.', '।'), go: 'list' };
  }
  const y = has('yesterday', 'kal ', 'कल');
  const week = has('week', 'hafte', 'hafta', 'हफ्ते', 'हफ़्ते', 'हफ्ता');
  if (has('profit', 'munafa', 'kamaya', 'kamai', 'मुनाफ', 'कमाई', 'कमाया', 'sale', 'sold', 'sell', 'bika', 'bikri', 'becha', 'बिका', 'बिक्री', 'बेचा', 'earn')) {
    if (has('most', 'best', 'sabse', 'सबसे')) {
      const by = new Map<string, number>();
      for (const x of d.sales) if (x.t > addDays(m.now, -7)) for (const l of x.lines) by.set(l.pid, (by.get(l.pid) ?? 0) + l.amt);
      const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, v]) => {
        const p = d.products.find((x) => x.id === id);
        return p ? `${nameOf(p, lang)} ${rs(v)}` : '';
      }).filter(Boolean);
      return top.length
        ? { text: L('Top sellers this week: ', 'इस हफ्ते सबसे ज़्यादा बिका: ') + top.join(', ') + L('.', '।'), go: 'hisaab' }
        : { text: L('No sales recorded this week.', 'इस हफ्ते कोई बिक्री नहीं लिखी है।') };
    }
    let sales = 0, profit = 0;
    for (let i = y ? 1 : 0; i < (week ? 7 : y ? 2 : 1); i++) { const t = dayTotals(d, addDays(m.now, -i)); sales += t.sales; profit += t.profit; }
    const when = week ? L('In 7 days', '7 दिन में') : y ? L('Yesterday', 'कल') : L('Today', 'आज');
    return { text: L(`${when} you sold ${rs(sales)}. Profit is about ${rs(profit)}.`, `${when} ${rs(sales)} की बिक्री हुई। मुनाफ़ा लगभग ${rs(profit)}।`), go: 'hisaab' };
  }
  return {
    text: L(
      'I could not answer that. Try: "How much sold today?", "Who owes money?", "What should I buy?"',
      'यह समझ नहीं आया। ऐसे पूछें: "आज कितना बिका?", "किस पर उधार है?", "क्या मंगाना है?"',
    ),
  };
}
