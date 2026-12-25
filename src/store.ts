import { create } from 'zustand';
import { del, get as idbGet, set as idbSet } from 'idb-keyval';
import type { Data, Lang, Unit } from './types';
import type { Incoming } from './lib/shop';
import type { Account } from './lib/cloud';
import type { Act } from './lib/agent';
import { uid } from './lib/util';

const KEY = 'ladi-shop';

export interface Unmatched { key: string; name: string; qty: number; unit: Unit; cost: number; exp: string }
export interface Msg { id: string; mine?: boolean; text: string; acts?: Act[]; done?: number[]; go?: string }
interface Toast { id: string; text: string; undo?: () => void }

interface State {
  ready: boolean;
  data: Data | null;
  cart: Record<string, number>;
  cartCust: string | null;
  cartName: string | null;
  note: string | null;
  billOpen: boolean;
  /** start listening as soon as the munim opens */
  listen: boolean;
  chat: Msg[];
  /** who is waiting for a reminder to be sent */
  sending: string[];
  /** what the server has been connected to */
  server: { ai: boolean; whatsapp: boolean; email: boolean; accounts: boolean };
  account: Account | null;
  sync: 'off' | 'saved' | 'saving' | 'offline' | 'licence' | 'error';
  /** barcode camera, and what a scan does */
  scan: 'sell' | 'receive' | null;
  /** an offer being sent to customers one by one */
  blast: { ids: string[]; text: string } | null;
  coupon: string | null;
  /** want: from the buying list, ticked off when it is seen */
  draft: (Incoming & { key: string; want?: number; ok?: boolean })[];
  unmatched: Unmatched[];
  toast: Toast | null;
  saveFailed: boolean;
  load(): Promise<void>;
  start(d: Data): void;
  wipe(): Promise<void>;
  /** change the shop's records; with a message it can be undone */
  act(fn: (d: Data) => Data, text?: string, after?: Partial<State>): void;
  say(text: string): void;
  setLang(l: Lang): void;
  setQty(pid: string, qty: number): void;
  clearCart(): void;
}

const noCart = { cart: {}, cartCust: null, cartName: null, note: null, billOpen: false, coupon: null };

export const useStore = create<State>()((set, get) => ({
  ready: false, data: null, ...noCart, listen: false, chat: [], sending: [], server: { ai: false, whatsapp: false, email: false, accounts: false }, account: null, sync: 'off', scan: null, blast: null, draft: [], unmatched: [], toast: null, saveFailed: false,

  async load() {
    try {
      const d = await idbGet<Data>(KEY);
      set({ data: d?.v === 1 ? d : null, ready: true });
    } catch {
      set({ ready: true, saveFailed: true });
    }
  },
  start(d) {
    set({ data: d, ...noCart, draft: [], unmatched: [], toast: null, chat: [], sending: [] });
    navigator.storage?.persist?.().catch(() => {});
  },
  async wipe() {
    set({ data: null, ...noCart, draft: [], unmatched: [], toast: null, chat: [], sending: [] });
    await del(KEY).catch(() => {});
  },
  act(fn, text, after) {
    const before = get();
    if (!before.data) return;
    const data = fn(before.data);
    if (data === before.data) return;
    const back: Partial<State> = { data: before.data };
    if (after) for (const k of Object.keys(after) as (keyof State)[]) if (k !== 'billOpen') (back as Record<string, unknown>)[k] = before[k];
    set({
      data, ...after,
      toast: text ? { id: uid(), text, undo: () => set({ ...back, toast: null }) } : null,
    });
  },
  say: (text) => set({ toast: { id: uid(), text } }),
  setLang: (lang) => set((s) => (s.data ? { data: { ...s.data, lang } } : {})),
  setQty: (pid, qty) => set((s) => {
    const cart = { ...s.cart };
    if (qty > 0) cart[pid] = Math.round(qty * 1000) / 1000;
    else delete cart[pid];
    return Object.keys(cart).length ? { cart } : { ...noCart };
  }),
  clearCart: () => set({ ...noCart }),
}));
export { noCart };

// Save after every change.
useStore.subscribe((s, p) => {
  if (s.data && s.data !== p.data) {
    idbSet(KEY, s.data).then(
      () => { if (useStore.getState().saveFailed) useStore.setState({ saveFailed: false }); },
      () => useStore.setState({ saveFailed: true }),
    );
  }
});

/* ---------- screens live in the address bar so the phone's back button works ---------- */
export const go = (to: string) => { location.hash = '/' + to; };
export const askMunim = (listen: boolean) => { useStore.setState({ listen }); go('munim'); };
export const back = (to: string) => (history.length > 1 ? history.back() : go(to));
