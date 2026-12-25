import { merge } from '../src/lib/cloud';
import { payUrl, readPay } from '../src/lib/pay';
import { byCode, onOffer, runAuto, setOff } from '../src/lib/promo';
import { bestGuess, hear } from '../src/lib/voice';
import { couponOff } from '../src/lib/shop';
import { starterCodes } from '../src/lib/catalog';
// @ts-ignore plain JS
import { lock, opens } from '../server/store.js';
import { describe, expect, it } from 'vitest';
import { starter } from '../src/lib/catalog';
import { findProduct, key, parse } from '../src/lib/parse';
import { balances, buyJobs, buyQty, daysLeft, expiryJobs, inHand, learn, oweJobs } from '../src/lib/predict';
import { empty, sampleShop } from '../src/lib/sample';
import { cancelSale, receive, sell, setStock } from '../src/lib/shop';
import { answer } from '../src/lib/ask';
import { addDays, dayKey } from '../src/lib/util';
import type { Data, Product } from '../src/types';
// @ts-ignore plain JS
import { cleanItems, handle } from '../server/read-bill.js';
// @ts-ignore plain JS
import { handleAgent, short } from '../server/agent.js';
import { apply, brief, checkActs, think } from '../src/lib/agent';
import { dueReminders, remindText, waLink } from '../src/lib/remind';

const people = [{ id: 'r', name: 'Ramesh Yadav' }, { id: 's', name: 'Sunita Devi' }, { id: 'g', name: 'गुरप्रीत सिंह' }];
const p = (t: string) => parse(t, starter, people);
const L = (t: string) => p(t).lines.map((l) => `${l.pid}:${l.qty}`).join(' ');
const NOW = new Date(2026, 11, 25, 12).getTime();

describe('words', () => {
  it('spells the same item many ways', () => {
    for (const w of ['chini', 'cheeni', 'Chinee', 'चीनी']) expect(key(w)).toBe(key('chini'));
    expect(key('रमेश')).toBe(key('Ramesh'));
    expect(key('दूध')).toBe(key('doodh'));
  });
  it.each([
    ['do kilo chini aur ek Parle-G', 'sugar:2 parle:1'],
    ['2 किलो चीनी और एक पारले जी', 'sugar:2 parle:1'],
    ['दो किलो चीनी, तीन मैगी', 'sugar:2 maggi:3'],
    ['chini 2 kilo maggi 3 packet', 'sugar:2 maggi:3'],
    ['aadha kilo toor dal', 'toor:0.5'],
    ['500 gram moong dal', 'moong:0.5'],
    ['dhai kilo chawal', 'rice:2.5'],
    ['saadhe teen kilo atta', 'atta:3.5'],
    ['pav kilo poha', 'poha:0.25'],
    ['ek darjan ande', 'eggs:12'],
    ['1 litre doodh', 'milk:2'],
    ['₹20 की चीनी', 'sugar:0.435'],
    ['20 rupaye ki chini', 'sugar:0.435'],
    ['20 ki chini', 'sugar:0.435'],
    ['20 ka parle g', 'parle:2'],
    ['maggi and bread', 'maggi:1 bread:1'],
    ['ek parle g aur chini 2 kilo', 'parle:1 sugar:2'],
    ['two maggi one bread', 'maggi:2 bread:1'],
    ['sarson ka tel ek', 'mustard:1'],
    ['nariyal tel', 'hairoil:1'],
    ['kapde ka sabun do', 'rin:2'],
    ['एक किलो आटा दे दो', 'atta:1'],
    ['1.5 kg sugar', 'sugar:1.5'],
    ['2 tata namak 1 surf excel', 'salt:2 surf:1'],
  ])('%s', (said, want) => expect(L(said)).toBe(want));

  it('puts a sale on khata', () => {
    expect(p('do kilo chini Ramesh ke khate mein likh do')).toMatchObject({ intent: 'sale', cust: 'r', pay: 'khata', lines: [{ pid: 'sugar', qty: 2 }] });
    expect(p('रमेश के खाते में एक मैगी')).toMatchObject({ intent: 'sale', cust: 'r', pay: 'khata' });
    expect(p('ek bread gurpreet ke khate mein')).toMatchObject({ cust: 'g', pay: 'khata' });
    expect(p('ek bread Mohan ke khate mein')).toMatchObject({ newName: 'Mohan', pay: 'khata', lines: [{ pid: 'bread', qty: 1 }] });
  });
  it('hears payments, credit and stock', () => {
    expect(p('Ramesh ne 500 diye')).toMatchObject({ intent: 'paid', cust: 'r', amount: 500 });
    expect(p('सुनीता ने 200 रुपये जमा किए')).toMatchObject({ intent: 'paid', cust: 's', amount: 200 });
    expect(p('Sunita ne ek sau bees rupaye diye')).toMatchObject({ intent: 'paid', cust: 's', amount: 120 });
    expect(p('Ramesh 200 udhaar')).toMatchObject({ intent: 'due', cust: 'r', amount: 200 });
    expect(p('24 parle g aur 10 kilo chini aaya')).toMatchObject({ intent: 'stock', lines: [{ pid: 'parle', qty: 24 }, { pid: 'sugar', qty: 10 }] });
    expect(p('aaj kitna bika').intent).toBe('ask');
  });
  it('reports words it does not know', () => {
    expect(p('2 kilo xylophone').lines).toEqual([]);
    expect(p('2 kilo xylophone').unknown).toContain('xylophone');
  });
  it('matches bill lines', () => {
    expect(findProduct(starter, 'PARLE-G GLUCOSE 80G')).toBe('parle');
    expect(findProduct(starter, 'Surf Excel Easy Wash 500g')).toBe('surf');
    expect(findProduct(starter, 'Zebra crossing')).toBe(null);
  });
});

/** a shop that sells exactly 4 of one item a day */
function steady(stock: Product['batches'], perDay = 4, days = 28): Data {
  const d = empty('en');
  const item = { ...starter.find((x) => x.id === 'maggi')!, counted: true, batches: stock };
  d.products = [item];
  for (let i = days; i >= 1; i--) d.sales.push({ id: 's' + i, t: addDays(NOW, -i), total: 60, pay: 'cash', lines: [{ pid: 'maggi', qty: perDay, amt: 60, cost: 52, takes: [] }] });
  return d;
}

describe('prediction', () => {
  it('learns a steady rate and days left', () => {
    const d = steady([{ id: 'b', qty: 11 }]);
    const m = learn(d.sales, NOW);
    expect(m.rate.get('maggi')).toBeCloseTo(4);
    // noon: 9/14 of today left (2.57), then 4 + 4 = 10.57, so it runs out on day 3
    expect(daysLeft(m, d.products[0])).toBe(3);
    expect(buyQty(m, d.products[0])).toBe(24); // 34.57 needed, less 11
  });
  it('does not overbuy goods that spoil', () => {
    const d = steady([{ id: 'b', qty: 2 }]);
    d.products[0] = { ...d.products[0], keep: 2, lot: 1 };
    // 2.57 today + 4 + 4, less 2 in hand
    expect(buyQty(learn(d.sales, NOW), d.products[0])).toBe(9);
  });
  it('falls back to a minimum for a new shop', () => {
    const d = steady([{ id: 'b', qty: 5 }], 4, 2);
    const m = learn(d.sales, NOW);
    expect(daysLeft(m, d.products[0])).toBe(null);
    expect(buyJobs(d, m)).toHaveLength(1);
  });
  it('does not call unentered stock finished', () => {
    const d = { ...empty('en'), products: starter };
    expect(buyJobs(d, learn([], NOW))).toHaveLength(0);
    const one = receive(d, [{ pid: 'maggi', qty: 2 }]);
    expect(buyJobs(one, learn([], NOW)).map((j) => j.p.id)).toEqual(['maggi']);
  });
  it('flags only stock that will not sell in time', () => {
    const exp = dayKey(addDays(NOW, 5));
    const ok = steady([{ id: 'b', qty: 15, exp }]);
    expect(expiryJobs(ok, learn(ok.sales, NOW))).toHaveLength(0);
    const bad = steady([{ id: 'b', qty: 40, exp }]);
    const [j] = expiryJobs(bad, learn(bad.sales, NOW));
    expect(j.left).toBe(17); // sells 22.57
    expect(j.price).toBe(13); // 20% off is 12, held at cost
  });
  it('counts earlier batches first', () => {
    const d = steady([{ id: 'a', qty: 20, exp: dayKey(addDays(NOW, 4)) }, { id: 'b', qty: 10, exp: dayKey(addDays(NOW, 5)) }]);
    expect(expiryJobs(d, learn(d.sales, NOW)).map((j) => [j.batch.id, j.left])).toEqual([['a', 1], ['b', 7]]);
  });
});

describe('money and stock', () => {
  it('sells oldest first, skips expired, and undoes cleanly', () => {
    const d = steady([{ id: 'old', qty: 9, exp: dayKey(addDays(NOW, -1)) }, { id: 'b', qty: 5, exp: '2027-06-01' }, { id: 'a', qty: 3, exp: '2027-01-01' }]);
    d.customers = [{ id: 'r', name: 'R' }];
    const s = sell(d, { maggi: 4 }, 'khata', 'r', NOW);
    expect(s.products[0].batches).toEqual([{ id: 'old', qty: 9, exp: dayKey(addDays(NOW, -1)) }, { id: 'b', qty: 4, exp: '2027-06-01' }]);
    expect(balances(s).get('r')!.amount).toBe(60);
    const c = cancelSale(s, s.sales.at(-1)!.id);
    expect(inHand(c.products[0], NOW)).toBe(8);
    expect(c.products[0].batches.find((b) => b.id === 'a')).toEqual({ id: 'a', qty: 3, exp: '2027-01-01' });
    expect(c.entries).toEqual([]);
  });
  it('never goes below zero', () => {
    const d = steady([{ id: 'b', qty: 2 }]);
    expect(inHand(sell(d, { maggi: 5 }, 'cash', undefined, NOW).products[0], NOW)).toBe(0);
  });
  it('receives and corrects stock', () => {
    let d = steady([{ id: 'b', qty: 2 }]);
    d.list = { maggi: 24 };
    d = receive(d, [{ pid: 'maggi', qty: 24, cost: 12.5, exp: '2027-05-01' }]);
    expect(inHand(d.products[0], NOW)).toBe(26);
    expect(d.products[0].cost).toBe(12.5);
    expect(d.list).toEqual({});
    expect(inHand(setStock(d.products[0], 20, NOW), NOW)).toBe(20);
    expect(inHand(setStock(d.products[0], 30, NOW), NOW)).toBe(30);
  });
  it('clears the oldest credit first', () => {
    const e = (t: number, amt: number) => ({ id: String(t), cust: 'r', t: addDays(NOW, -t), amt });
    const b = balances({ entries: [e(40, 300), e(20, 200), e(5, -300)] }).get('r')!;
    expect(b).toEqual({ amount: 200, since: addDays(NOW, -20) });
    expect(balances({ entries: [e(4, 100), e(1, -100)] }).get('r')).toEqual({ amount: 0, since: null });
  });
});

describe('sample shop', () => {
  for (const h of [0, 7, 12, 23]) it(`has jobs of every kind at ${h}:30`, () => {
    const now = new Date(2026, 11, 25, h, 30).getTime();
    const d = sampleShop('en', now);
    const m = learn(d.sales, now);
    expect(d.sales.every((s) => s.t <= now)).toBe(true);
    expect(buyJobs(d, m).length).toBeGreaterThan(3);
    expect(buyJobs(d, m).length).toBeLessThan(16);
    expect(expiryJobs(d, m).length).toBeGreaterThan(2);
    expect(expiryJobs(d, m).length).toBeLessThan(9);
    expect(oweJobs(d, m).length).toBeGreaterThan(2);
  });
  it('answers questions', () => {
    const d = sampleShop('en', NOW), m = learn(d.sales, NOW);
    expect(answer('aaj kitna bika', d, m, 'en').text).toMatch(/^Today you sold ₹/);
    expect(answer('आज कितना बिका', d, m, 'hi').text).toMatch(/^आज ₹/);
    expect(answer('kisko paise dene hain', d, m, 'en').text).toMatch(/customers owe/);
    expect(answer('who owes money', d, m, 'en').text).toMatch(/customers owe/);
    expect(answer('chini kitni bachi hai', d, m, 'en').text).toMatch(/^Sugar/);
    expect(answer('kya mangana hai', d, m, 'en').text).toMatch(/^Buy/);
    expect(answer('Ramesh ka kitna baki hai', d, m, 'en').text).toMatch(/Ramesh Yadav owes/);
  });
});

describe('bill reader', () => {
  it('drops junk from the model', () => {
    expect(cleanItems('```json\n{"items":[{"name":"Maggi","qty":24,"unit":"pc","cost":13,"expiry":"soon"},{"name":"","qty":1},{"name":"x","qty":-2}]}\n```'))
      .toEqual([{ name: 'Maggi', qty: 24, unit: 'pc', cost: 13, expiry: '' }]);
  });
  it.each([
    ['GEMINI_API_KEY', 'generativelanguage.googleapis.com', (t: string) => ({ candidates: [{ content: { parts: [{ text: t }] } }] })],
    ['ANTHROPIC_API_KEY', 'api.anthropic.com', (t: string) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] })],
  ])('reads a bill with %s', async (name, host, wrap) => {
    delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY;
    process.env[name] = 'test';
    const real = globalThis.fetch;
    let sent = '';
    globalThis.fetch = (async (u: string, o: { body: string }) => { sent = u + o.body; return new Response(JSON.stringify(wrap('{"items":[{"name":"Maggi","qty":48,"unit":"pc","cost":12.9,"expiry":"2027-05-01"}]}'))); }) as never;
    try {
      const r = await handle('POST', { image: 'data:image/jpeg;base64,QUJD' });
      expect(r).toEqual({ status: 200, body: { items: [{ name: 'Maggi', qty: 48, unit: 'pc', cost: 12.9, expiry: '2027-05-01' }] } });
      expect(sent).toContain(host);
      expect(sent).toContain('QUJD');
      expect((await handle('POST', { image: 'http://evil' })).status).toBe(400);
      globalThis.fetch = (async () => new Response('no', { status: 429 })) as never;
      expect((await handle('POST', { image: 'data:image/jpeg;base64,QUJD' })).status).toBe(502);
    } finally { globalThis.fetch = real; delete process.env[name]; }
  });
  it('says when there is no key', async () => {
    delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY;
    expect(await handle('GET')).toEqual({ status: 200, body: { ready: false } });
    expect((await handle('POST', {})).status).toBe(503);
  });
});

describe('munim', () => {
  const d = sampleShop('en', NOW), m = learn(d.sales, NOW);
  const t = (x: string) => think(x, d, m, 'en');
  const kinds = (x: string) => t(x).acts.map((a) => a.do).join(' ');
  it.each([
    ['do kilo chini aur ek Parle-G Ramesh ke khate mein', 'sale'],
    ['24 maggi aaya', 'stock'],
    ['Ramesh ne 500 diye', 'paid'],
    ['add customer Suresh Patil 98765 43210', 'person'],
    ['Ramesh ka number 9876543210', 'person'],
    ['remind everyone', 'remind'],
    ['sabko yaad dilao', 'remind'],
    ['सबको याद दिलाओ', 'remind'],
    ['remind Ramesh every 7 days', 'auto'],
    ['jo khatam ho raha hai sab mangao', 'order'],
    ['maggi aur chini mangao', 'order'],
    ['bread par discount lagao', 'offer'],
    ['maggi ka daam 16 karo', 'price'],
    ['aaj kya karna hai', 'order offer remind'],
    ['Ramesh ne 500 diye aur Imran ko remind karo', 'paid remind'],
    ['do kilo chini aur teen maggi', 'sale'],
    ['aaj kitna bika?', ''],
  ])('%s', (x, k) => expect(kinds(x)).toBe(k));
  it('picks the right person and number', () => {
    expect(t('add customer Suresh Patil 98765 43210').acts[0]).toMatchObject({ cust: undefined, name: 'Suresh Patil', phone: '9876543210' });
    expect(t('Ramesh ka number 9876543210').acts[0]).toMatchObject({ cust: 'c0', phone: '9876543210' });
    expect(t('सुरेश का नंबर 98765 43210').acts[0]).toMatchObject({ name: 'सुरेश', phone: '9876543210' });
  });
  it('changes nothing by itself, and writes only what was approved', () => {
    const a = t('Ramesh ne 500 diye').acts[0];
    const before = balances(d).get('c0')!.amount;
    expect(balances(apply(d, a, NOW)).get('c0')!.amount).toBe(before - 500);
    expect(balances(d).get('c0')!.amount).toBe(before);
    const o = apply(d, t('sab mangao').acts[0], NOW);
    expect(Object.keys(o.list).length).toBe(buyJobs(d, m).length);
    expect(apply(d, t('maggi ka daam 16 karo').acts[0], NOW).products.find((x) => x.id === 'maggi')!.price).toBe(16);
    expect(apply(d, t('ek bread Ramesh ke khate mein').acts[0], NOW).entries.at(-1)).toMatchObject({ cust: 'c0', amt: 45 });
  });
  it('drops anything from the online AI that does not fit the shop', () => {
    expect(checkActs([{ type: 'sale', items: [{ id: 'nope', qty: 2 }] }, { type: 'paid', customer: 'zzz', amount: 50 }, { type: 'paid', customer: 'c0', amount: -5 }, { type: 'wipe' }, null].filter(Boolean), d, m)).toEqual([]);
    expect(checkActs([{ type: 'sale', items: [{ id: 'maggi', qty: 2 }], customer: 'c0', pay: 'khata' }], d, m)).toEqual([{ do: 'sale', lines: [{ pid: 'maggi', qty: 2 }], cust: 'c0', pay: 'khata' }]);
    expect(checkActs('x', d, m)).toEqual([]);
  });
  it('does not send phone numbers to the online AI', () => {
    const x = apply(d, t('Ramesh ka number 9876543210').acts[0], NOW);
    expect(JSON.stringify(brief(x, m))).not.toContain('9876543210');
  });
});

describe('reminders', () => {
  const base = { ...empty('en'), shop: { name: 'S', upi: '', sample: false }, customers: [{ id: 'a', name: 'A', auto: 7 }], entries: [{ id: '1', cust: 'a', t: addDays(NOW, -8), amt: 100 }] } as Data;
  const due = (c: object) => dueReminders({ ...base, customers: [{ ...base.customers[0], ...c }] }, NOW).length;
  it('come due after the chosen days, once', () => {
    expect(due({})).toBe(1);
    expect(due({ auto: 9 })).toBe(0);
    expect(due({ auto: undefined })).toBe(0);
    expect(due({ last: dayKey(NOW) })).toBe(0);
    expect(due({ last: dayKey(addDays(NOW, -7)) })).toBe(1);
  });
  it('wait for a promise and stop when paid', () => {
    expect(due({ promise: dayKey(addDays(NOW, 1)) })).toBe(0);
    expect(due({ promise: dayKey(addDays(NOW, -1)) })).toBe(1);
    expect(dueReminders({ ...base, entries: [...base.entries, { id: '2', cust: 'a', t: NOW, amt: -100 }] }, NOW)).toEqual([]);
  });
  it('use the owner\'s wording and a full number', () => {
    expect(remindText({ ...base, shop: { ...base.shop, msg: '{name} ji, {amount} dena hai' } }, 'Asha', 1500)).toBe('Asha ji, ₹1,500 dena hai');
    expect(waLink('x', '098765 43210')).toBe('https://wa.me/919876543210?text=x');
    expect(waLink('x', '123')).toBe('https://wa.me/?text=x');
  });
});

describe('online munim', () => {
  it('uses NVIDIA, moves to the second model when the first fails, and keeps photos off', async () => {
    const old = globalThis.fetch, reply = JSON.stringify({ reply: 'ok', actions: [] }), models: string[] = [];
    process.env.NVIDIA_API_KEY = 'k';
    try {
      globalThis.fetch = (async (_: string, o: { body: string }) => { models.push(JSON.parse(o.body).model); return models.length === 1 ? new Response('busy', { status: 503 }) : new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: reply } }] })); }) as never;
      expect(await handleAgent('POST', { text: 'hi', shop: {} })).toEqual({ status: 200, body: JSON.parse(reply) });
      expect(new Set(models).size).toBe(2);
      expect((await handleAgent('GET')).body).toEqual({ ready: true });
      expect((await handle('GET')).body).toEqual({ ready: false });
      expect((await handle('POST', { image: 'data:image/jpeg;base64,QUJD' })).status).toBe(503);
    } finally { globalThis.fetch = old; delete process.env.NVIDIA_API_KEY; }
  });
  it('cuts a rambling answer short', () => {
    expect(short('One is Rs. 500. Two. Three? Four. Five.')).toBe('One is Rs. 500. Two. Three?');
  });
  it('knows when it only half understood', () => {
    const d = sampleShop('en', NOW), m = learn(d.sales, NOW);
    expect(think('Sharma ji ka beta aaya tha, do Maggi le gaya, unke hisaab mein chadha dena', d, m, 'en').unsure).toBe(true);
    expect(think('do kilo chini aur teen maggi', d, m, 'en').unsure).toBeFalsy();
  });
  it('takes a discount without a quantity but not a sale without one', () => {
    const d = sampleShop('en', NOW), m = learn(d.sales, NOW), items = [{ id: 'maggi', qty: 0 }];
    expect(checkActs([{ type: 'discount', items, amount: 10 }], d, m)).toEqual([{ do: 'cut', pids: ['maggi'], pct: 10 }]);
    expect(checkActs([{ type: 'sale', items }], d, m)).toEqual([]);
  });
  it('answers through either provider and fails politely', async () => {
    const old = globalThis.fetch, reply = JSON.stringify({ reply: 'ok', actions: [{ type: 'remind' }] });
    try {
      process.env.GEMINI_API_KEY = 'k';
      globalThis.fetch = (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }))) as unknown as typeof fetch;
      expect(await handleAgent('POST', { text: 'hi', shop: {} })).toEqual({ status: 200, body: JSON.parse(reply) });
      expect((await handleAgent('POST', { text: '' })).status).toBe(400);
      delete process.env.GEMINI_API_KEY; process.env.ANTHROPIC_API_KEY = 'k';
      globalThis.fetch = (async () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: reply }] }))) as unknown as typeof fetch;
      expect((await handleAgent('POST', { text: 'hi', shop: {} })).body).toEqual(JSON.parse(reply));
      globalThis.fetch = (async () => new Response('no', { status: 500 })) as unknown as typeof fetch;
      expect((await handleAgent('POST', { text: 'hi', shop: {} })).status).toBe(502);
    } finally { globalThis.fetch = old; delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; }
    expect((await handleAgent('POST', { text: 'hi' })).status).toBe(503);
  });
});

describe('offers', () => {
  const d = sampleShop('en', NOW), m = learn(d.sales, NOW);
  it('discounts goods that will not sell in time, and only those', () => {
    const x = runAuto(d, m), on = onOffer(x, NOW);
    expect(on.length).toBeGreaterThan(0);
    expect(on.every((p) => p.offer!.auto && p.offer!.price >= p.cost && p.offer!.price < p.price)).toBe(true);
    expect(runAuto(x, m)).toBe(x);
    expect(onOffer(runAuto({ ...x, shop: { ...x.shop, auto: { ...x.shop.auto!, on: false } } }, m), NOW)).toEqual([]);
  });
  it('never touches a discount given by hand', () => {
    const x = setOff(d, ['bread'], 5, NOW), p = runAuto(x, m).products.find((y) => y.id === 'bread')!;
    expect(p.offer).toEqual(x.products.find((y) => y.id === 'bread')!.offer);
  });
  it('coupons work on the right goods, bill size and dates', () => {
    const c = { ...d, coupons: [{ id: '1', code: 'SOAP10', pct: 10, shelf: 'wash' as const }, { id: '2', code: 'FLAT50', flat: 50, min: 200 }, { id: '3', code: 'OLD', pct: 5, until: '2020-01-01' }] };
    expect(couponOff(c, { surf: 2, maggi: 1 }, 'soap10', NOW).amt).toBe(15);
    expect(couponOff(c, { maggi: 1 }, 'SOAP10', NOW).why).toBe('goods');
    expect(couponOff(c, { maggi: 1 }, 'FLAT50', NOW).why).toBe('min');
    expect(couponOff(c, { maggi: 1 }, 'OLD', NOW).why).toBe('old');
    expect(couponOff(c, { maggi: 1 }, 'NOPE', NOW).why).toBe('none');
    const s = sell(c, { surf: 2 }, 'cash', undefined, NOW, 'SOAP10').sales.at(-1)!;
    expect([s.total, s.off]).toEqual([135, { code: 'SOAP10', amt: 15 }]);
  });
  it('finds goods by the barcode on the pack', () => {
    const [code, id] = Object.entries(starterCodes)[0];
    expect(byCode(d, code)?.id).toBe(id);
    expect(byCode({ ...d, products: d.products.map((p) => (p.id === 'pen' ? { ...p, codes: ['123456'] } : p)) }, '123456')?.id).toBe('pen');
    expect(byCode(d, '0000')).toBeUndefined();
  });
  it('payment links carry the amount and refuse nonsense', () => {
    const x = { s: 'गुप्ता स्टोर', u: 'gupta@upi', a: 450, n: 'रमेश' };
    expect(readPay(payUrl(x).split('/pay/')[1])).toEqual(x);
    expect(readPay('zzz')).toBeNull();
    expect(readPay(payUrl({ ...x, u: 'javascript:1' }).split('/pay/')[1])).toBeNull();
  });
});

describe('counter voice', () => {
  const d = sampleShop('en', NOW);
  it.each([['do kilo chini aur teen maggi', 'add'], ['मैगी हटाओ', 'remove'], ['last wala hatao', 'last'], ['bill dikhao', 'bill'], ['Ramesh ke khate mein', 'bill'], ['bas', 'stop'], ['kuch bhi xyz', 'none']])('%s', (t, k) => expect(hear(t, d).do).toBe(k));
  it('picks the guess that names real goods', () => expect(bestGuess(['do kilo jeeni or maggie', 'do kilo chini aur maggi'], d)).toBe('do kilo chini aur maggi'));
  it.each([['maggi par 20% discount do', 'cut'], ['बिस्कुट पर 10 प्रतिशत छूट', 'cut'], ['10% ka coupon SAVE10 banao', 'coupon']])('munim: %s', (t, k) => expect(think(t, d, learn(d.sales, NOW), 'en').acts.map((a) => a.do).join()).toBe(k));
});

describe('two phones', () => {
  it('keeps the sales of both and takes the goods off once', () => {
    const d = { ...sampleShop('en', NOW), sales: [], entries: [] } as Data, have = inHand(d.products.find((p) => p.id === 'surf')!, NOW);
    const j = merge(sell(d, { surf: 2 }, 'cash', undefined, NOW), sell(d, { surf: 3 }, 'cash', undefined, NOW + 1));
    expect(j.sales.length).toBe(2);
    expect(inHand(j.products.find((p) => p.id === 'surf')!, NOW)).toBe(have - 5);
  });
  it('locks passwords so they cannot be read back', async () => {
    const x = await lock('correct horse');
    expect(x).not.toContain('correct');
    expect(await opens('correct horse', x)).toBe(true);
    expect(await opens('wrong', x)).toBe(false);
    expect(await opens('anything', null)).toBe(false);
  });
});
