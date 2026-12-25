import { neon } from '@neondatabase/serverless';
let client = null;
export const hasDb = () => !!process.env.DATABASE_URL;
export const sql = (...a) => (client ??= neon(process.env.DATABASE_URL))(...a);
/** Counts one more use today and says whether it is still within the limit */
export async function within(who, kind, limit, n = 1) {
  const [r] = await sql`insert into usage (who, kind, n) values (${who}, ${kind}, ${n}) on conflict (who, kind, day) do update set n = usage.n + ${n} returning n`;
  return r.n <= limit;
}
/** AI costs money: a daily limit per store, and a smaller one per visitor without a store */
export const limitAI = (handler) => async (method, body, ctx) => {
  if (method === 'POST' && hasDb()) {
    const id = await storeId(ctx).catch(() => null);
    if (!(await within(id ?? ctx.ip, 'ai', id ? 200 : 40).catch(() => false))) return { status: 429, body: { error: 'limit' } };
  }
  return handler(method, body);
};
import { hash } from './http.js';
export async function storeId(ctx) {
  const t = ctx.cookie.ladi;
  if (!t) return null;
  const [r] = await sql`select store_id from sessions where token = ${hash(t)} and not admin and expires_at > now()`;
  return r?.store_id ?? null;
}
