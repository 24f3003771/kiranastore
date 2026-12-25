import { useStore } from '../store';
import type { Data, Product } from '../types';
import { balances } from './predict';
import { r3 } from './util';

export interface Account { id: string; name: string; owner: string; email: string; plan: 'trial' | 'pro'; till: string; active: boolean; good: boolean }
export class ApiError extends Error { constructor(public code: string, public body: Record<string, any> = {}) { super(code); } } // eslint-disable-line @typescript-eslint/no-explicit-any

export async function api(what: string, body: object = {}): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch('/api/store', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: what, ...body }) }).catch(() => { throw new ApiError('offline'); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status === 413 ? 'big' : j.error ?? 'server', j);
  return j;
}

const K = 'ladi-account';
interface Saved { store: Account; rev: number; dirty: boolean }
const read = (): Saved | null => { try { return JSON.parse(localStorage.getItem(K) ?? 'null'); } catch { return null; } };
const write = (x: Saved | null) => { try { if (x) localStorage.setItem(K, JSON.stringify(x)); else localStorage.removeItem(K); } catch { /* private mode */ } };
const patch = (x: Partial<Saved>) => { const o = read(); if (o) write({ ...o, ...x }); };

/** Joins two copies of the same shop. Sales made on the other phone are added here and their goods taken off the stock. */
export function merge(here: Data, there: Data): Data {
  const join = <T extends { id: string }>(a: T[] = [], b: T[] = []) => { const has = new Set(a.map((x) => x.id)); return [...a, ...b.filter((x) => !has.has(x.id))]; };
  const mine = new Set(here.sales.map((s) => s.id)), extra = there.sales.filter((s) => !mine.has(s.id));
  const gone = new Map<string, number>();
  for (const s of extra) for (const l of s.lines) for (const t of l.takes) gone.set(l.pid + t.batch, (gone.get(l.pid + t.batch) ?? 0) + t.qty);
  const cut = (p: Product): Product => ({ ...p, batches: p.batches.map((b) => ({ ...b, qty: r3(b.qty - (gone.get(p.id + b.id) ?? 0)) })).filter((b) => b.qty > 0) });
  return {
    ...here, products: join(gone.size ? here.products.map(cut) : here.products, there.products), customers: join(here.customers, there.customers), coupons: join(here.coupons, there.coupons),
    sales: join(here.sales, there.sales).sort((a, b) => a.t - b.t), entries: join(here.entries, there.entries).sort((a, b) => a.t - b.t),
    closes: [...here.closes, ...there.closes.filter((c) => !here.closes.some((x) => x.day === c.day))].sort((a, b) => a.day.localeCompare(b.day)),
  };
}

let timer = 0, busy = false, quiet = false;
const show = (sync: 'off' | 'saved' | 'saving' | 'offline' | 'licence' | 'error') => useStore.setState({ sync });

export async function push(): Promise<boolean> {
  const a = read(), d = useStore.getState().data;
  if (!a || !d || d.shop.sample || busy) return false;
  busy = true; show('saving');
  try {
    const owes = Object.fromEntries([...balances(d)].map(([id, b]) => [id, b.amount]));
    const r = await api('push', { data: d, rev: a.rev, owes });
    patch({ rev: r.rev, dirty: useStore.getState().data !== d });
    show('saved');
    if (useStore.getState().data !== d) later();
    return true;
  } catch (e) {
    const x = e as ApiError;
    if (x.code === 'newer' && x.body.data) { patch({ rev: x.body.rev }); useStore.setState({ data: merge(useStore.getState().data!, x.body.data) }); later(200); }
    else if (x.code === 'login') { write(null); useStore.setState({ account: null, sync: 'off' }); }
    else show(x.code === 'offline' ? 'offline' : x.code === 'licence' ? 'licence' : 'error');
    return false;
  } finally { busy = false; }
}
const later = (ms = 2000) => { clearTimeout(timer); timer = window.setTimeout(push, ms); };

export function keep(r: { store: Account; rev?: number }) {
  write({ store: r.store, rev: r.rev ?? 0, dirty: false });
  useStore.setState({ account: r.store, sync: 'saved' });
}
/** Take over a signed-in store's records on this phone */
export function adopt(r: { store: Account; data?: Data | null; rev?: number }) {
  if (r.data) { quiet = true; useStore.getState().start(r.data); quiet = false; }
  keep(r);
}
export async function signOut() {
  const a = read();
  if (a?.dirty && !(await push())) return false;
  await api('logout').catch(() => {});
  write(null); useStore.setState({ account: null, sync: 'off' });
  await useStore.getState().wipe();
  return true;
}

/** Runs once: keeps the online copy up to date from now on */
export async function connect() {
  const a = read();
  if (a) useStore.setState({ account: a.store, sync: a.dirty ? 'saving' : 'saved' });
  useStore.subscribe((s, p) => { if (s.data && s.data !== p.data && !quiet && !s.data.shop.sample && read()) { patch({ dirty: true }); later(); } });
  const look = async () => {
    const o = read();
    if (!o || !navigator.onLine) return;
    try {
      const r = await api('me');
      patch({ store: r.store }); useStore.setState({ account: r.store });
      const now = read()!;
      if (now.dirty) return void push();
      if (r.rev > now.rev) { const f = await api('pull'); if (f.data && !read()?.dirty) { quiet = true; useStore.setState({ data: f.data }); quiet = false; patch({ rev: f.rev }); } }
      show(r.store.good ? 'saved' : 'licence');
    } catch (e) { if ((e as ApiError).code === 'login') { write(null); useStore.setState({ account: null, sync: 'off' }); } }
  };
  addEventListener('online', look);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  await look();
}
