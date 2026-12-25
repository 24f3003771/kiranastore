import { useState } from 'react';
import { useShop } from '../ctx';
import { r3 } from '../lib/util';
import { nameOf, qtyText, uid } from '../lib/util';
import { beep, canListen, earLang, setEar, useSpeech } from '../lib/speech';
import { bestGuess, hear } from '../lib/voice';
import { freshDate } from '../screens/Stock';
import { useStore } from '../store';
import type { Lang } from '../types';
import { Icon } from './Art';

export function Ear() {
  const [ear, set] = useState<Lang>(earLang);
  const { L } = useShop();
  return <span className="ear" role="group" aria-label={L('Language you speak', 'आप किस भाषा में बोलते हैं')}>{(['hi', 'en'] as Lang[]).map((l) => <button type="button" key={l} aria-pressed={ear === l} onClick={() => { setEar(l); set(l); }}>{l === 'hi' ? 'हिन्दी' : 'English'}</button>)}</span>;
}

/** Puts spoken goods straight on the bill, or ticks them off as they arrive */
export function applySpoken(text: string, mode: 'sell' | 'receive', L: (a: string, b: string) => string): string {
  const s = useStore.getState(), d = s.data!, h = hear(text, d), lang = d.lang;
  const names = (l: { pid: string; qty: number }[]) => l.map((x) => { const p = d.products.find((y) => y.id === x.pid)!; return `${nameOf(p, lang)} ${qtyText(x.qty, p.unit, lang)}`; }).join(', ');
  const odd = h.said.unknown.length ? L(` Not understood: ${h.said.unknown.join(', ')}.`, ` समझ नहीं आया: ${h.said.unknown.join(', ')}।`) : '';
  if (mode === 'receive') {
    if (h.do === 'add') { tickIn(h.said.lines); beep(); return L(`Ticked ${names(h.said.lines)}.`, `${names(h.said.lines)} मिल गया।`) + odd; }
    if (h.do === 'remove') { useStore.setState({ draft: s.draft.filter((x) => !h.said.lines.some((l) => l.pid === x.pid)) }); return L('Removed.', 'हटाया।'); }
  } else {
    if (h.do === 'add') {
      const cart = { ...s.cart };
      for (const l of h.said.lines) cart[l.pid] = r3((cart[l.pid] ?? 0) + l.qty);
      useStore.setState({ cart, ...(h.said.cust ? { cartCust: h.said.cust, cartName: null } : h.said.newName ? { cartName: h.said.newName, cartCust: null } : {}), ...(h.said.pay ? { billOpen: innerWidth < 900 } : {}) });
      beep(); return L(`Added ${names(h.said.lines)}.`, `${names(h.said.lines)} जोड़ा।`) + odd;
    }
    if (h.do === 'remove') { const cart = { ...s.cart }; for (const l of h.said.lines) delete cart[l.pid]; useStore.setState({ cart }); beep(); return L('Taken off the bill.', 'बिल से हटाया।'); }
    if (h.do === 'last') { const id = Object.keys(s.cart).at(-1); if (id) { s.setQty(id, 0); beep(); return L('Last item taken off.', 'आखिरी सामान हटाया।'); } }
    if (h.do === 'bill' && Object.keys(s.cart).length) {
      useStore.setState({ billOpen: innerWidth < 900, ...(h.said.cust ? { cartCust: h.said.cust, cartName: null } : h.said.newName ? { cartName: h.said.newName, cartCust: null } : {}) });
      return L('Here is the bill. Choose how they paid.', 'यह रहा बिल। पैसे कैसे मिले, चुनें।');
    }
  }
  if (h.do === 'stop') return 'stop';
  beep(false);
  return L(`Did not find goods in "${text}". Say it again.`, `"${text}" में सामान नहीं मिला। फिर बोलें।`);
}

/** Goods seen on arrival: ticks the line from the buying list, or adds a new ticked line */
export function tickIn(lines: { pid: string; qty: number; exp?: string }[], more = false) {
  useStore.setState((s) => {
    let draft = s.draft;
    for (const l of lines) {
      const at = draft.find((x) => x.pid === l.pid);
      if (at) draft = draft.map((x) => (x === at ? { ...x, ok: true, qty: more && at.ok ? r3(x.qty + l.qty) : l.qty } : x));
      else { const p = s.data!.products.find((x) => x.id === l.pid)!; draft = [...draft, { key: uid(), pid: l.pid, qty: l.qty, exp: l.exp ?? freshDate(p), ok: true }]; }
    }
    return { draft };
  });
}

export function VoiceBar({ mode, big }: { mode: 'sell' | 'receive'; big?: boolean }) {
  const { d, L } = useShop();
  const [last, setLast] = useState('');
  const sp = useSpeech((t) => { const r = applySpoken(t, mode, L); if (r === 'stop') { sp.stop(); setLast(''); } else setLast(r); }, { keep: true, pick: (a) => bestGuess(a, d) });
  if (!canListen) return null;
  const trouble = sp.trouble && { denied: L('The mic is blocked. Allow it in browser settings.', 'माइक बंद है। ब्राउज़र सेटिंग में चालू करें।'), network: L('Listening needs internet.', 'सुनने के लिए इंटरनेट चाहिए।'), silent: L('Heard nothing. Press the mic again.', 'कुछ सुनाई नहीं दिया। माइक फिर दबाएं।') }[sp.trouble];
  return <>
    <button type="button" className={(big ? '' : 'round ') + (sp.on ? 'on' : '')} onClick={sp.on ? sp.stop : sp.start} aria-label={big ? undefined : sp.on ? L('Stop listening', 'सुनना बंद करें') : L('Add by speaking', 'बोलकर जोड़ें')}><Icon.mic />{big && (sp.on ? L('Listening. Press to stop', 'सुन रहे हैं। रोकने के लिए दबाएं') : L('Speak what came', 'जो आया, बोलते जाएं'))}</button>
    {(sp.on || trouble) && <div className="hearing" role="status"><p><b>{sp.live || trouble || L('Listening. Speak in Hindi or English.', 'सुन रहे हैं। हिन्दी या English में बोलें।')}</b>{last && <small>{last}</small>}</p><Ear /></div>}
  </>;
}
