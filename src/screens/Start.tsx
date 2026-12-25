import { useState } from 'react';
import { aisle, shelves, starter } from '../lib/catalog';
import { empty, sampleShop } from '../lib/sample';
import { nameOf } from '../lib/util';
import { go, useStore } from '../store';
import type { Lang } from '../types';
import { Icon, Logo, Pic } from '../ui/Art';

export function Start() {
  const start = useStore((s) => s.start);
  const [lang, setLang] = useState<Lang>(() => (navigator.language.startsWith('hi') ? 'hi' : 'en'));
  const [step, setStep] = useState<'hello' | 'name' | 'goods'>('hello');
  const [name, setName] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set());
  const L = (en: string, hi: string) => (lang === 'hi' ? hi : en);

  if (step === 'hello') return (
    <div className="start" lang={lang}>
      <header className="brand"><Logo /><strong>Ladi</strong></header>
      <div className="window" aria-hidden="true">{['salt', 'lays', 'maggi', 'parle', 'cola', 'tea', 'surf'].map((id) => <Pic key={id} p={starter.find((p) => p.id === id)!} size={132} />)}</div>
      <div className="start-in">
        <h1>{L('Run your kirana like a big store', 'अपनी किराना चलाएं बड़े स्टोर की तरह')}</h1>
        <p>{L('Billing, stock, expiry dates and khata in one place. Tap or speak.', 'बिल, माल, तारीख और खाता एक ही जगह। दबाएं या बोलें।')}</p>
        <div className="langs" role="group" aria-label="Language / भाषा">
          <button aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>हिन्दी</button>
          <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        </div>
        <button className="btn" onClick={() => setStep('name')}>{L('Start my shop', 'मेरी दुकान शुरू करें')}</button>
        <button className="btn plain" onClick={() => { start(sampleShop(lang, Date.now())); go('today'); }}>{L('Look around a sample shop', 'नमूना दुकान देखें')}</button>
        <p className="hint">{L('Free. No account. Works without internet.', 'मुफ़्त। कोई अकाउंट नहीं। बिना इंटरनेट भी चलता है।')}</p>
      </div>
    </div>
  );

  if (step === 'name') return (
    <form className="start plainbg" lang={lang} onSubmit={(e) => { e.preventDefault(); setStep('goods'); }}>
      <div className="start-in">
        <h1>{L('What is your shop called?', 'दुकान का नाम क्या है?')}</h1>
        <label className="field"><span>{L('Shop name', 'दुकान का नाम')}</span><span className="box"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></span></label>
        <button className="btn">{L('Next', 'आगे')}</button>
        <button type="button" className="btn plain" onClick={() => setStep('hello')}>{L('Back', 'पीछे')}</button>
      </div>
    </form>
  );

  const flip = (id: string) => setOff((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const count = starter.length - off.size;
  return (
    <div className="start plainbg goods" lang={lang}>
      <h1>{L('Tap what you do not sell', 'जो नहीं बेचते, उसे दबाएं')}</h1>
      <p>{L('You can add more and change prices later.', 'बाद में और सामान जोड़ सकते हैं, दाम बदल सकते हैं।')}</p>
      {shelves.map((s) => (
        <section key={s.id}><h2>{nameOf(s, lang)}</h2><div className="grid pickgrid">
          {starter.filter((p) => p.shelf === s.id).map((p) => (
            <button key={p.id} className="card" aria-pressed={!off.has(p.id)} onClick={() => flip(p.id)}><span className="shot" style={{ background: aisle[p.shelf] }}><Pic p={p} size={78} /></span><h3>{nameOf(p, lang)}</h3><span className="check"><Icon.tick /></span></button>
          ))}
        </div></section>
      ))}
      <div className="dock"><button className="btn" disabled={!count} onClick={() => {
        start({ ...empty(lang), shop: { name: name.trim() || L('My shop', 'मेरी दुकान'), upi: '', sample: false }, products: starter.filter((p) => !off.has(p.id)) });
        go('receive');
      }}>{L(`Open shop with ${count} items`, `${count} सामान के साथ दुकान खोलें`)}</button></div>
    </div>
  );
}
