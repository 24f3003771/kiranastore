import { useEffect, useRef, useState } from 'react';
import { useShop } from '../ctx';
import { byCode } from '../lib/promo';
import { beep } from '../lib/speech';
import { nameOf, r3 } from '../lib/util';
import { ItemForm, shrink } from '../screens/Stock';
import { go, useStore } from '../store';
import type { Product } from '../types';
import { Icon } from './Art';
import { Sheet } from './kit';
import { tickIn } from './Voice';

/** Name and photo of an unknown pack, from the open product databases */
export async function lookUp(code: string): Promise<Partial<Product>> {
  for (const [site, shelf] of [['openfoodfacts', undefined], ['openbeautyfacts', 'wash'], ['openproductsfacts', 'other']] as const) {
    try {
      const r = await fetch(`https://world.${site}.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,image_front_url`, { signal: AbortSignal.timeout(6000) });
      const p = (await r.json()).product;
      if (!p?.product_name) continue;
      const brand = String(p.brands ?? '').split(',')[0].trim(), n = String(p.product_name).trim();
      const en = [n.toLowerCase().includes(brand.toLowerCase()) ? '' : brand, n, p.quantity].filter(Boolean).join(' ').slice(0, 60);
      let photo: string | undefined;
      if (p.image_front_url) try { photo = await shrink(await (await fetch(p.image_front_url, { signal: AbortSignal.timeout(6000) })).blob(), 320, true); } catch { /* no photo, the name is enough */ }
      return { en, photo, shelf, codes: [code] };
    } catch { /* offline or not found: try the next one */ }
  }
  return { codes: [code] };
}

/** Camera that calls back once for each code it sees. Also takes typed codes and USB scanners. */
export function CodeReader({ onCode }: { onCode: (code: string) => void }) {
  const { L } = useShop();
  const video = useRef<HTMLVideoElement>(null), cb = useRef(onCode), seen = useRef({ code: '', t: 0 });
  const [typed, setTyped] = useState('');
  const [bad, setBad] = useState(false);
  cb.current = onCode;
  useEffect(() => {
    let off = false, ctl: { stop(): void } | null = null;
    (async () => {
      try {
        const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
        const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128]]]);
        const c = await new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 }).decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1280 } } }, video.current!, (r) => {
          const code = r?.getText(), t = Date.now();
          if (!code || (code === seen.current.code && t - seen.current.t < 2500)) return;
          seen.current = { code, t }; cb.current(code);
        });
        if (off) c.stop(); else ctl = c;
      } catch { if (!off) setBad(true); }
    })();
    return () => { off = true; ctl?.stop(); };
  }, []);
  return <>
    {bad ? <p className="note" role="alert">{L('The camera did not open. Allow it in browser settings, or type the number under the barcode.', 'कैमरा नहीं खुला। ब्राउज़र सेटिंग में चालू करें, या बारकोड के नीचे का नंबर लिखें।')}</p>
      : <div className="viewer"><video ref={video} muted playsInline /></div>}
    <form className="inline" onSubmit={(e) => { e.preventDefault(); const c = typed.replace(/\s/g, ''); if (c.length >= 4) { onCode(c); setTyped(''); } }}>
      <label className="field"><span>{L('Barcode number', 'बारकोड नंबर')}</span><span className="box"><input name="code" inputMode="numeric" autoComplete="off" autoFocus={matchMedia('(pointer: fine)').matches} value={typed} onChange={(e) => setTyped(e.target.value)} /></span></label><button className="btn" disabled={typed.trim().length < 4}>{L('Add', 'जोड़ें')}</button>
    </form>
  </>;
}

export function Scanner() {
  const { lang, L } = useShop();
  const { scan, cart } = useStore();
  const [note, setNote] = useState('');
  const [fresh, setFresh] = useState<Partial<Product> | null>(null);
  const busy = useRef(false);
  const close = () => useStore.setState({ scan: null });
  const put = (p: Product) => {
    beep();
    if (scan === 'receive') { tickIn([{ pid: p.id, qty: 1 }], true); const n = useStore.getState().draft.find((x) => x.pid === p.id)!.qty; setNote(L(`${p.en}: ${n} counted`, `${p.hi}: ${n} गिने`)); }
    else { const n = r3((useStore.getState().cart[p.id] ?? 0) + 1); useStore.getState().setQty(p.id, n); setNote(L(`${nameOf(p, lang)}: ${n} on the bill`, `${nameOf(p, lang)}: बिल में ${n}`)); }
  };
  const code = async (c: string) => {
    if (busy.current) return;
    const p = byCode(useStore.getState().data!, c);
    if (p) return put(p);
    busy.current = true; beep(false); setNote(L('New barcode. Looking for its name.', 'नया बारकोड। नाम ढूंढ रहे हैं।'));
    setFresh(await lookUp(c)); setNote(''); busy.current = false;
  };
  if (fresh) return <ItemForm start={fresh} onClose={() => setFresh(null)} onSaved={(id) => { setFresh(null); put(useStore.getState().data!.products.find((x) => x.id === id)!); }} />;
  const n = scan === 'receive' ? useStore.getState().draft.filter((x) => x.ok).length : Object.keys(cart).length;
  return (
    <Sheet title={scan === 'receive' ? L('Scan what came', 'आया माल स्कैन करें') : L('Scan to bill', 'स्कैन करके बिल बनाएं')} onClose={close}>
      <CodeReader onCode={code} />
      <p className="scanned" role="status">{note ? <><Icon.tick />{note}</> : L('Hold the barcode in front of the camera. Keep going, one after another.', 'बारकोड कैमरे के सामने रखें। एक के बाद एक करते जाएं।')}</p>
      <button className="btn" onClick={() => { close(); if (scan === 'receive') go('receive'); else { go('sell'); if (n && innerWidth < 900) useStore.setState({ billOpen: true }); } }}>{n ? L(`Done, ${n} ${n === 1 ? 'item' : 'items'}`, `हो गया, ${n} सामान`) : L('Close', 'बंद करें')}</button>
    </Sheet>
  );
}
