export type Lang = 'en' | 'hi';
export type Unit = 'pc' | 'kg' | 'l';
export type Pay = 'cash' | 'upi' | 'khata';
export type Shelf = 'staple' | 'snack' | 'dairy' | 'drink' | 'wash' | 'other';
export type Shape =
  | 'pouch' | 'sack' | 'heap' | 'bottle' | 'jar' | 'box' | 'bar' | 'tin'
  | 'sachet' | 'tube' | 'roll' | 'egg' | 'loaf' | 'match' | 'cup' | 'pen';

export interface Batch { id: string; qty: number; exp?: string }
export interface Offer { price: number; until: string; /** set by the automatic expiry discount */ auto?: boolean }
/** pct or flat is set, not both. shelf empty means the whole bill. */
export interface Coupon { id: string; code: string; pct?: number; flat?: number; shelf?: Shelf; min?: number; until?: string }
export interface AutoOff { on: boolean; tiers: { days: number; pct: number }[]; /** may go below the owner's cost */ loss?: boolean }

export interface Product {
  id: string;
  en: string;
  hi: string;
  aka: string[];
  unit: Unit;
  /** kg or litres inside one pack, so "1 litre milk" becomes two 500 ml pouches */
  size?: { n: number; u: 'kg' | 'l' };
  price: number;
  cost: number;
  art: { shape: Shape; a: string; b: string };
  /** the owner's own photo of the item, as a small data URL */
  photo?: string;
  shelf: Shelf;
  /** goods are bought in multiples of this */
  lot: number;
  /** alert level used until there are enough sales to predict */
  min: number;
  /** days it stays good, only for goods that spoil fast */
  keep?: number;
  /** stock has been entered at least once; until then zero means unknown, not finished */
  counted?: boolean;
  batches: Batch[];
  offer?: Offer;
  codes?: string[];
}

export interface Customer {
  id: string; name: string; phone?: string; email?: string; promise?: string;
  /** does not want offers */
  mute?: boolean;
  /** remind automatically every this many days */
  auto?: number;
  /** day of the last reminder */
  last?: string;
}
export interface SaleLine { pid: string; qty: number; amt: number; cost: number; takes: { batch: string; qty: number; exp?: string }[] }
export interface Sale { id: string; t: number; lines: SaleLine[]; total: number; pay: Pay; cust?: string; off?: { code: string; amt: number } }
/** amt above zero: customer owes more. Below zero: customer paid. */
export interface Entry { id: string; cust: string; t: number; amt: number; sale?: string; mode?: 'cash' | 'upi' }
export interface DayClose { day: string; opening: number; out: number; expected: number; counted: number }

export interface Data {
  v: 1;
  lang: Lang;
  shop: { name: string; upi: string; sample: boolean; /** own reminder wording */ msg?: string; auto?: AutoOff };
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  entries: Entry[];
  closes: DayClose[];
  coupons?: Coupon[];
  /** job id to the day it may show again */
  torn: Record<string, string>;
  /** product id to quantity, for the next trip to the wholesaler */
  list: Record<string, number>;
}
