// One small adapter for Vercel functions and the local dev server.
import { createHash } from 'node:crypto';
export const hash = (s) => createHash('sha256').update(String(s)).digest('hex');
export const context = (req) => ({
  cookie: Object.fromEntries((req.headers.cookie ?? '').split(/;\s*/).filter(Boolean).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; })),
  ip: hash('ip' + String(req.headers['x-real-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0]).slice(0, 24),
  secure: !!process.env.VERCEL,
});
export const vercel = (handler) => async (req, res) => {
  const out = await handler(req.method, req.body, context(req));
  if (out.cookie) res.setHeader('set-cookie', out.cookie);
  res.setHeader('cache-control', 'no-store');
  res.status(out.status).json(out.body);
};
