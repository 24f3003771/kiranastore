// Sends a payment reminder through the shop's own WhatsApp Business number (Meta Cloud API).
// WhatsApp only lets a business start a chat with a template it has approved.
import { createHash, timingSafeEqual } from 'node:crypto';

const env = () => ({ token: process.env.WHATSAPP_TOKEN, from: process.env.WHATSAPP_PHONE_ID, pin: process.env.REMIND_PIN, template: process.env.WHATSAPP_TEMPLATE || 'khata_reminder' });
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
// WhatsApp refuses line breaks and long runs of spaces inside template values
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export async function handleRemind(method, body) {
  const e = env(), ready = !!(e.token && e.from && e.pin);
  if (method === 'GET') return { status: 200, body: { ready } };
  if (method !== 'POST') return { status: 405, body: { error: 'method' } };
  if (!ready) return { status: 503, body: { error: 'not-connected' } };
  if (!same(body?.pin ?? '', e.pin)) return { status: 401, body: { error: 'pin' } };
  const to = String(body?.to ?? ''), name = clean(body?.name, 60), shop = clean(body?.shop, 60), amount = Number(body?.amount);
  if (!/^\d{11,15}$/.test(to) || !name || !shop || !(amount >= 1 && amount < 1e7)) return { status: 400, body: { error: 'details' } };
  try {
    const r = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v23.0'}/${e.from}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${e.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to, type: 'template',
        template: {
          name: e.template, language: { code: body?.lang === 'hi' ? 'hi' : 'en' },
          components: [{ type: 'body', parameters: [name, shop, `₹${Math.round(amount).toLocaleString('en-IN')}`].map((text) => ({ type: 'text', text })) }],
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) throw new Error(`WhatsApp answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return { status: 200, body: { sent: true } };
  } catch (err) {
    console.error('[remind]', err.message);
    return { status: 502, body: { error: 'whatsapp' } };
  }
}
