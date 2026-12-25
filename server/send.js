// Email through Resend, WhatsApp through Meta's Cloud API. Each works only when its key is set.
export const canEmail = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export const canWhatsApp = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// WhatsApp refuses line breaks and long runs of spaces inside template values
const flat = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** @param {{to:string,subject:string,text:string,link?:string,label?:string}[]} list */
export async function sendEmails(list, shop, replyTo) {
  let sent = 0;
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100).map((m) => ({
      from: `${shop.replace(/[<>"\r\n,;:@]/g, ' ').trim()} <${process.env.EMAIL_FROM}>`, to: [m.to], subject: flat(m.subject, 150), text: m.text + (m.link ? `\n\n${m.link}` : ''),
      ...(replyTo ? { reply_to: replyTo, headers: { 'List-Unsubscribe': `<mailto:${replyTo}?subject=Stop%20offers>` } } : {}),
      html: `<div style="font:16px/1.5 Arial,sans-serif;color:#14261d;max-width:520px"><div style="background:#12372a;color:#fff;padding:16px 20px;font-size:20px;font-weight:bold">${esc(shop)}</div><div style="padding:20px">${esc(m.text).replace(/\n/g, '<br>')}${m.link ? `<p><a href="${esc(m.link)}" style="display:inline-block;background:#ffc220;color:#14261d;padding:14px 22px;border-radius:10px;font-weight:bold;text-decoration:none">${esc(m.label ?? 'Open')}</a></p>` : ''}</div></div>`,
    }));
    const r = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(part), signal: AbortSignal.timeout(25_000) }).catch((e) => ({ ok: false, status: e.message, text: async () => '' }));
    if (r.ok) sent += part.length;
    else { console.error('[email]', r.status, (await r.text()).slice(0, 200)); break; }
  }
  return sent;
}

/** WhatsApp only lets a business start a chat with a template Meta has approved. */
export async function sendWhatsApp(list, template, lang) {
  let sent = 0;
  for (let i = 0; i < list.length; i += 10) {
    const ok = await Promise.all(list.slice(i, i + 10).map(async ({ to, values }) => {
      try {
        const r = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v23.0'}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
          method: 'POST', headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'content-type': 'application/json' },
          body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: template, language: { code: lang === 'hi' ? 'hi' : 'en' }, components: [{ type: 'body', parameters: values.map((v) => ({ type: 'text', text: flat(v, 600) })) }] } }),
          signal: AbortSignal.timeout(20_000),
        });
        if (!r.ok) console.error('[whatsapp]', r.status, (await r.text()).slice(0, 200));
        return r.ok;
      } catch (e) { console.error('[whatsapp]', e.message); return false; }
    }));
    sent += ok.filter(Boolean).length;
    if (!ok.some(Boolean)) break;
  }
  return sent;
}
