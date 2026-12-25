import { useState } from 'react';
import { ApiError, adopt, api, keep, push, signOut, type Account } from '../lib/cloud';
import { dateText, fromKey } from '../lib/util';
import { useStore } from '../store';
import type { Data, Lang } from '../types';

type Say = (en: string, hi: string) => string;
export const problem = (e: unknown, L: Say) => {
  const m: Record<string, [string, string]> = {
    wrong: ['Store ID or password is wrong.', 'स्टोर आईडी या पासवर्ड गलत है।'], taken: ['A store with this email already exists. Sign in instead.', 'इस ईमेल से दुकान पहले से है। लॉगिन करें।'],
    details: ['Write the shop name and a correct email.', 'दुकान का नाम और सही ईमेल लिखें।'], short: ['The password needs at least 8 characters.', 'पासवर्ड कम से कम 8 अक्षर का हो।'],
    locked: ['Too many wrong tries. Wait 15 minutes.', 'कई बार गलत हुआ। 15 मिनट रुकें।'], limit: ['Daily limit reached. Try again tomorrow.', 'आज की सीमा पूरी हुई। कल फिर करें।'],
    key: ['This licence key is wrong or already used.', 'यह लाइसेंस की गलत है या लग चुकी है।'], licence: ['The licence has ended. Enter a new key in Settings.', 'लाइसेंस खत्म हो गया। सेटिंग में नई की डालें।'],
    offline: ['No internet. Try again when it is back.', 'इंटरनेट नहीं है। आने पर फिर करें।'], nobody: ['None of them can be reached this way. Add numbers or emails first.', 'इनमें से किसी को ऐसे नहीं भेज सकते। पहले नंबर या ईमेल जोड़ें।'],
    provider: ['The message service refused it. Check its setup.', 'संदेश सेवा ने मना किया। उसकी सेटिंग देखें।'], 'not-set': ['Set ADMIN_PASSWORD on the server first.', 'पहले सर्वर पर ADMIN_PASSWORD लगाएं।'],
  };
  const x = m[(e as ApiError).code]; return x ? L(...x) : L('That did not work. Try again.', 'नहीं हुआ। फिर कोशिश करें।');
};
const Field = ({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="field"><span>{label}</span><span className="box"><input {...p} /></span></label>;

export function SignUp({ L, lang, name = '', onDone, onLogin }: { L: Say; lang: Lang; name?: string; onDone: (s: Account) => void; onLogin?: () => void }) {
  const [x, set] = useState({ name, owner: '', email: '', phone: '', pass: '' });
  const [bad, setBad] = useState(''), [busy, setBusy] = useState(false);
  const on = (k: keyof typeof x) => ({ value: x[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ ...x, [k]: e.target.value }) });
  return (
    <form className="stack" lang={lang} onSubmit={async (e) => { e.preventDefault(); setBusy(true); setBad(''); try { const r = await api('signup', x); keep(r); onDone(r.store); } catch (y) { setBad(problem(y, L)); } setBusy(false); }}>
      <Field label={L('Shop name', 'दुकान का नाम')} name="shop" required {...on('name')} />
      <Field label={L('Your name', 'आपका नाम')} name="name" autoComplete="name" {...on('owner')} />
      <Field label={L('Email', 'ईमेल')} name="email" type="email" autoComplete="email" required {...on('email')} />
      <Field label={L('Phone', 'फ़ोन')} name="phone" type="tel" autoComplete="tel" {...on('phone')} />
      <Field label={L('Password, 8 or more characters', 'पासवर्ड, 8 या ज़्यादा अक्षर')} name="new-password" type="password" autoComplete="new-password" minLength={8} required {...on('pass')} />
      {bad && <p className="note" role="alert">{bad}</p>}
      <button className="btn" disabled={busy}>{busy ? L('Creating', 'बन रही है') : L('Create store', 'दुकान बनाएं')}</button>
      <p className="hint">{L('Stock, sales, and your customers\' names, numbers and balances are saved online in this store\'s account. 30 days free.', 'माल, बिक्री और ग्राहकों के नाम, नंबर और बाकी इस दुकान के खाते में ऑनलाइन सेव होते हैं। 30 दिन मुफ़्त।')}</p>
      {onLogin && <button type="button" className="link wide" onClick={onLogin}>{L('I already have a store', 'मेरी दुकान पहले से है')}</button>}
    </form>
  );
}

export function LogIn({ L, lang, onEmpty, onDone }: { L: Say; lang: Lang; onEmpty: (s: Account) => void; onDone: () => void }) {
  const [id, setId] = useState(''), [pass, setPass] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false);
  return (
    <form className="stack" lang={lang} onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setBad('');
      try { const r = (await api('login', { id, pass })) as { store: Account; data: Data | null; rev: number }; adopt(r); if (r.data) onDone(); else onEmpty(r.store); } catch (y) { setBad(problem(y, L)); }
      setBusy(false);
    }}>
      <Field label={L('Store ID or email', 'स्टोर आईडी या ईमेल')} name="username" autoComplete="username" required value={id} onChange={(e) => setId(e.target.value)} />
      <Field label={L('Password', 'पासवर्ड')} name="password" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} />
      {bad && <p className="note" role="alert">{bad}</p>}
      <button className="btn" disabled={busy}>{busy ? L('Signing in', 'खुल रही है') : L('Sign in', 'लॉगिन करें')}</button>
    </form>
  );
}

/** In Settings: the store's account, licence and online copy */
export function StoreCard({ L, d }: { L: Say; d: Data }) {
  const { account: a, sync, server, say } = useStore();
  const [key, setKey] = useState(''), [make, setMake] = useState(false);
  if (d.shop.sample || (!a && !server.accounts)) return null;
  if (!a) return <><h2>{L('Save this shop online', 'यह दुकान ऑनलाइन सेव करें')}</h2>
    {make ? <SignUp L={L} lang={d.lang} name={d.shop.name} onDone={(s) => { push(); say(L(`Store created. Your Store ID is ${s.id}.`, `दुकान बन गई। स्टोर आईडी ${s.id} है।`)); }} />
      : <><p>{L('Create a Store ID and password. If the phone is lost, sign in on another one and everything is there.', 'स्टोर आईडी और पासवर्ड बनाएं। फ़ोन खो जाए तो दूसरे फ़ोन पर लॉगिन करें, सब मिल जाएगा।')}</p><button className="btn" onClick={() => setMake(true)}>{L('Create a Store ID', 'स्टोर आईडी बनाएं')}</button></>}</>;
  const text = { off: '', saved: L('Saved online', 'ऑनलाइन सेव है'), saving: L('Saving online', 'ऑनलाइन सेव हो रहा है'), offline: L('No internet. Will save when it is back.', 'इंटरनेट नहीं है। आने पर सेव होगा।'), licence: L('Licence ended. New changes stay on this phone only.', 'लाइसेंस खत्म। नया हिसाब सिर्फ़ इसी फ़ोन में है।'), error: L('Could not save online. It will try again after the next change.', 'ऑनलाइन सेव नहीं हुआ। अगले बदलाव पर फिर कोशिश होगी।') }[sync];
  return <><h2>{L('Store account', 'दुकान का खाता')}</h2>
    <div className="licence"><p><small>{L('Store ID', 'स्टोर आईडी')}</small><b>{a.id}</b></p><p><small>{a.plan === 'pro' ? L('Licence until', 'लाइसेंस कब तक') : L('Free trial until', 'मुफ़्त ट्रायल कब तक')}</small><b className={a.good ? '' : 'red'}>{a.active ? dateText(fromKey(a.till), d.lang) : L('Stopped', 'बंद')}</b></p><p role="status">{text}</p></div>
    <form className="inline" onSubmit={async (e) => { e.preventDefault(); try { const r = await api('licence', { key }); useStore.setState({ account: r.store }); setKey(''); say(L('Licence added', 'लाइसेंस लग गया')); push(); } catch (y) { say(problem(y, L)); } }}>
      <Field label={L('Licence key', 'लाइसेंस की')} value={key} placeholder="LADI-XXXX-XXXX-XXXX" onChange={(e) => setKey(e.target.value)} /><button className="btn" disabled={key.trim().length < 10}>{L('Use key', 'लगाएं')}</button></form>
    <button className="btn plain" onClick={async () => { if (!(await signOut())) say(L('Not signed out, because the last changes are not saved online yet. Check the internet.', 'लॉगआउट नहीं हुआ, आखिरी बदलाव अभी ऑनलाइन सेव नहीं हैं। इंटरनेट देखें।')); }}>{L('Sign out on this phone', 'इस फ़ोन से लॉगआउट')}</button></>;
}
