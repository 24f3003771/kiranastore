import { defineConfig, loadEnv, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
// @ts-ignore plain JS shared with the Vercel function
import { handle } from './server/read-bill.js';
// @ts-ignore
import { handleAgent } from './server/agent.js';
// @ts-ignore
import { handleStore } from './server/store.js';
// @ts-ignore
import { limitAI } from './server/db.js';
// @ts-ignore
import { context } from './server/http.js';

const routes = { '/api/read-bill': limitAI(handle), '/api/agent': limitAI(handleAgent), '/api/store': handleStore };

const api: Connect.NextHandleFunction = (req, res, next) => {
  const run = routes[(req.url ?? '').split('?')[0] as keyof typeof routes];
  if (!run) return next();
  let raw = '';
  let tooBig = false;
  req.on('data', (c) => {
    if (raw.length > 6_000_000) tooBig = true;
    else raw += c;
  });
  req.on('end', async () => {
    let body = null;
    try { body = !tooBig && raw ? JSON.parse(raw) : null; } catch { /* handled as a bad image */ }
    const out = await run(req.method, body, context(req));
    res.statusCode = out.status;
    if (out.cookie) res.setHeader('set-cookie', out.cookie);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(out.body));
  });
};

// Offline: a service worker that knows every built file.
const sw = (files: string[], version: string) => `const C='ladi-${version}';const F=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ladi-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/',{ignoreVary:true})));return}
e.respondWith(caches.match(e.request,{ignoreVary:true}).then(r=>r||fetch(e.request)))});`;

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [
      react(),
      {
        name: 'shop-api',
        configureServer: (s) => { s.middlewares.use(api); },
        generateBundle(_o, bundle) {
          const built = Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => '/' + f);
          const files = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', ...readdirSync('public/goods').map((f) => '/goods/' + f), ...built];
          this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw(files, String(Date.now())) });
        },
        configurePreviewServer: (s) => { s.middlewares.use(api); },
      },
    ],
  };
});
