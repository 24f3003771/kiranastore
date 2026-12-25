// Store accounts, licences, online records and messages.
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { hash } from './http.js';
import { hasDb, sql, storeId, within } from './db.js';
import { canEmail, canWhatsApp, sendEmails, sendWhatsApp } from './send.js';

const scrypt = promisify(scryptCb);
const ok = (body = {}, cookie) => ({ status: 200, body, cookie });
const no = (status, error) => ({ status, body: { error } });
const str = (x, n) => String(x ?? '').trim().slice(0, n);
export const goodEmail = (s) => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s);
export const fullPhone = (s) => { const n = String(s ?? '').replace(/\D/g, '').replace(/^0+/, ''); const f = n.length === 10 ? '91' + n : n; return f.length >= 11 && f.length <= 15 ? f : null; };

export async function lock(pass) { const salt = randomBytes(16); return salt.toString('hex') + ':' + (await scrypt(pass, salt, 32)).toString('hex'); }
export async function opens(pass, saved) {
  const [salt, want] = (saved ?? '00:' + '00'.repeat(32)).split(':');
  const got = await scrypt(pass, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(got, Buffer.from(want, 'hex')) && !!saved;
}
const same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const jar = (name, value, ctx, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${ctx.secure ? '; Secure' : ''}`;
async function session(id, admin, ctx) {
  const t = randomBytes(32).toString('base64url'), days = admin ? 1 : 60;
  await sql`insert into sessions (token, store_id, admin, expires_at) values (${hash(t)}, ${id}, ${admin}, now() + ${days} * interval '1 day')`;
  return jar(admin ? 'ladi_admin' : 'ladi', t, ctx, days * 86400);
}
const words = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = (n) => Array.from({ length: n }, () => words[randomInt(words.length)]).join('');
const card = (s) => ({ id: s.id, name: s.name, owner: s.owner, email: s.email, plan: s.plan, till: s.till, active: s.active, good: s.good });
const getStore = async (id) => (await sql`select *, to_char(paid_till, 'YYYY-MM-DD') till, (active and paid_till >= current_date) good from stores where id = ${id}`)[0];

const open = {
  async signup(b, ctx) {
    const name = str(b.name, 60), owner = str(b.owner, 60), email = str(b.email, 120).toLowerCase(), phone = str(b.phone, 20), pass = String(b.pass ?? '');
    if (!name || !goodEmail(email)) return no(400, 'details');
    if (pass.length < 8 || pass.length > 100) return no(400, 'short');
    if (!(await within(ctx.ip, 'signup', 10))) return no(429, 'limit');
    if ((await sql`select 1 from stores where lower(email) = ${email}`).length) return no(409, 'taken');
    const head = (name.normalize('NFKD').replace(/[^A-Za-z]/g, '').toUpperCase() + 'SHOP').slice(0, 4);
    const id = head + randomInt(10000, 100000);
    try { await sql`insert into stores (id, name, owner, email, phone, pass, seen_at) values (${id}, ${name}, ${owner}, ${email}, ${phone || null}, ${await lock(pass)}, now())`; } catch { return no(409, 'taken'); }
    return ok({ store: card(await getStore(id)) }, await session(id, false, ctx));
  },
  async login(b, ctx) {
    const who = str(b.id, 120);
    if (!(await within(ctx.ip, 'login', 100))) return no(429, 'limit');
    const [s] = await sql`select id, pass, locked_until > now() as locked from stores where id = ${who.toUpperCase()} or lower(email) = ${who.toLowerCase()} limit 1`;
    if (s?.locked) return no(429, 'locked');
    if (!(await opens(String(b.pass ?? '').slice(0, 100), s?.pass))) {
      if (s) await sql`update stores set fails = case when fails >= 7 then 0 else fails + 1 end, locked_until = case when fails >= 7 then now() + interval '15 minutes' else locked_until end where id = ${s.id}`;
      return no(401, 'wrong');
    }
    await sql`update stores set fails = 0, seen_at = now() where id = ${s.id}`;
    const full = await getStore(s.id);
    return ok({ store: card(full), data: full.data, rev: full.rev }, await session(s.id, false, ctx));
  },
  async 'admin-login'(b, ctx) {
    if (!process.env.ADMIN_PASSWORD) return no(503, 'not-set');
    if (!(await within(ctx.ip, 'admin', 20))) return no(429, 'limit');
    return same(b.pass ?? '', process.env.ADMIN_PASSWORD) ? ok({}, await session(null, true, ctx)) : no(401, 'wrong');
  },
  'admin-demo': () => panel(true),
};

const mine = {
  me: async (s) => ok({ store: card(s), rev: s.rev }),
  pull: async (s) => ok({ store: card(s), data: s.data, rev: s.rev }),
  async logout(s, b, ctx) { await sql`delete from sessions where token = ${hash(ctx.cookie.ladi)}`; return ok({}, jar('ladi', '', ctx, 0)); },
  async push(s, b) {
    const d = b.data;
    if (!s.good) return no(402, 'licence');
    if (d?.v !== 1 || !Array.isArray(d.customers) || !Array.isArray(d.sales) || !Array.isArray(d.products) || d.shop?.sample) return no(400, 'data');
    const people = d.customers.slice(0, 5000).map((c) => ({ id: str(c.id, 40), name: str(c.name, 80), phone: str(c.phone, 20) || null, email: goodEmail(str(c.email, 120)) ? str(c.email, 120) : null, owes: Number(b.owes?.[c.id]) || 0, offers: !c.mute }));
    const from = Date.now() - 30 * 86400000, sales = d.sales.reduce((a, x) => a + (x.t > from ? Number(x.total) || 0 : 0), 0);
    const [r] = await sql`with s as (
        update stores set data = ${JSON.stringify(d)}::jsonb, rev = rev + 1, name = ${str(d.shop.name, 60) || s.name}, items = ${d.products.length}, customers = ${people.length}, sales30 = ${sales}, seen_at = now()
        where id = ${s.id} and rev = ${Number(b.rev) || 0} returning id, rev),
      p as (select * from jsonb_to_recordset(${JSON.stringify(people)}::jsonb) as x(id text, name text, phone text, email text, owes numeric, offers boolean)),
      gone as (delete from customers c using s where c.store_id = s.id and c.id not in (select id from p)),
      kept as (insert into customers (store_id, id, name, phone, email, owes, offers) select s.id, p.id, p.name, p.phone, p.email, p.owes, p.offers from s, p
        on conflict (store_id, id) do update set name = excluded.name, phone = excluded.phone, email = excluded.email, owes = excluded.owes, offers = excluded.offers, updated_at = now())
      select rev from s`;
    if (r) return ok({ rev: r.rev });
    const now = await getStore(s.id);
    return { status: 409, body: { error: 'newer', data: now.data, rev: now.rev } };
  },
  async licence(s, b) {
    const k = str(b.key, 40).toUpperCase();
    if (!(await within(s.id, 'licence', 10))) return no(429, 'limit');
    const [r] = await sql`with l as (update licenses set used_by = ${s.id}, used_at = now() where key = ${k} and used_by is null returning days)
      update stores set plan = 'pro', paid_till = greatest(paid_till, current_date) + l.days from l where id = ${s.id} returning id`;
    return r ? ok({ store: card(await getStore(s.id)) }) : no(404, 'key');
  },
  /** People are looked up in the store's own customer list, so nobody else can be messaged. */
  async send(s, b) {
    const channel = b.channel === 'email' ? 'email' : 'whatsapp', kind = b.kind === 'offer' ? 'offer' : 'remind';
    if (!s.good) return no(402, 'licence');
    if (channel === 'email' ? !canEmail() : !canWhatsApp()) return no(503, 'not-connected');
    const ids = Array.isArray(b.ids) ? b.ids.slice(0, 1000).map(String) : [], text = str(b.text, 1500);
    if (!ids.length || (kind === 'offer' && !text)) return no(400, 'details');
    const people = (await sql`select id, name, phone, email, owes::float owes from customers where store_id = ${s.id} and id = any(${ids}) and (${kind} = 'remind' or offers)`)
      .filter((c) => (channel === 'email' ? c.email : fullPhone(c.phone)) && (kind === 'offer' || c.owes >= 1));
    if (!people.length) return no(400, 'nobody');
    if (!(await within(s.id, 'send', s.plan === 'pro' ? 2000 : 25, people.length))) return no(429, 'limit');
    const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN'), hi = b.lang === 'hi';
    const fill = (c) => (text || (hi ? 'नमस्ते {name}, {shop} में आपके खाते में {amount} बाकी हैं।' : 'Namaste {name}, {amount} is pending on your khata at {shop}.')).replace(/\{(name|shop|amount)\}/g, (_, k) => ({ name: c.name, shop: s.name, amount: money(c.owes) })[k]);
    const upi = str(s.data?.shop?.upi, 80), link = (c) => (kind === 'remind' && upi && /^https?:\/\//.test(b.site ?? '') ? payLink(b.site, { s: s.name, u: upi, a: Math.round(c.owes), n: c.name }) : undefined);
    const sent = channel === 'email'
      ? await sendEmails(people.map((c) => ({ to: c.email, subject: kind === 'offer' ? (hi ? `${s.name} की ओर से ऑफर` : `Offer from ${s.name}`) : (hi ? `${s.name}: ${money(c.owes)} बाकी` : `${s.name}: ${money(c.owes)} pending`), text: fill(c), link: link(c), label: hi ? `${money(c.owes)} यूपीआई से दें` : `Pay ${money(c.owes)} by UPI` })), s.name, s.email)
      : await sendWhatsApp(people.map((c) => ({ to: fullPhone(c.phone), values: kind === 'offer' ? [c.name, s.name, fill(c)] : [c.name, s.name, money(c.owes)] })), kind === 'offer' ? process.env.WHATSAPP_OFFER_TEMPLATE || 'shop_offer' : process.env.WHATSAPP_TEMPLATE || 'khata_reminder', b.lang);
    await sql`insert into messages (store_id, kind, channel, sent, failed) values (${s.id}, ${kind}, ${channel}, ${sent}, ${people.length - sent})`;
    return sent ? ok({ sent, failed: people.length - sent }) : no(502, 'provider');
  },
};
const payLink = (site, x) => `${new URL(site).origin}/#/pay/${Buffer.from(JSON.stringify(x)).toString('base64url')}`;

async function panel(demo) {
  const [stores, keys, messages] = await Promise.all([
    sql`select id, name, owner, email, phone, plan, to_char(paid_till, 'YYYY-MM-DD') till, active, (active and paid_till >= current_date) good, items, customers, sales30::float sales30, created_at, seen_at from stores where demo = ${demo} order by created_at desc limit 500`,
    demo ? [] : sql`select key, days, note, used_by, used_at from licenses order by created_at desc limit 50`,
    demo ? [] : sql`select m.store_id, m.kind, m.channel, m.sent, m.failed, m.at from messages m order by id desc limit 30`,
  ]);
  return ok({ demo, stores, keys, messages });
}
const boss = {
  'admin-list': () => panel(false),
  async 'admin-logout'(b, ctx) { await sql`delete from sessions where token = ${hash(ctx.cookie.ladi_admin)}`; return ok({}, jar('ladi_admin', '', ctx, 0)); },
  async 'admin-active'(b) { await sql`update stores set active = ${!!b.on} where id = ${String(b.id)} and not demo`; return panel(false); },
  async 'admin-extend'(b) { await sql`update stores set plan = 'pro', active = true, paid_till = greatest(paid_till, current_date) + 365 where id = ${String(b.id)} and not demo`; return panel(false); },
  async 'admin-key'(b) {
    const days = Math.round(Number(b.days));
    if (!(days > 0 && days <= 3650)) return no(400, 'details');
    await sql`insert into licenses (key, days, note) values (${`LADI-${code(4)}-${code(4)}-${code(4)}`}, ${days}, ${str(b.note, 80)})`;
    return panel(false);
  },
  async 'admin-reset'(b) {
    const pass = code(10), id = String(b.id);
    await sql`update stores set pass = ${await lock(pass)}, fails = 0, locked_until = null where id = ${id} and not demo`;
    await sql`delete from sessions where store_id = ${id}`;
    return ok({ pass });
  },
};

export async function handleStore(method, body, ctx) {
  if (method === 'GET') return ok({ ready: hasDb(), email: canEmail(), whatsapp: canWhatsApp() });
  if (method !== 'POST') return no(405, 'method');
  if (!hasDb()) return no(503, 'no-database');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), a = String(body?.do ?? '');
  try {
    if (has(open, a)) return await open[a](body, ctx);
    if (has(mine, a)) {
      const id = await storeId(ctx), s = id && await getStore(id);
      return s ? await mine[a](s, body, ctx) : no(401, 'login');
    }
    if (has(boss, a)) {
      const t = ctx.cookie.ladi_admin;
      const [r] = t ? await sql`select 1 from sessions where token = ${hash(t)} and admin and expires_at > now()` : [];
      return r ? await boss[a](body, ctx) : no(401, 'login');
    }
    return no(404, 'unknown');
  } catch (e) {
    console.error('[store]', a, e.message);
    return no(500, 'server');
  }
}
