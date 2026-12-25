import { useEffect, useState } from 'react';
import { api } from '../lib/cloud';
import { rs } from '../lib/util';
import { Logo } from '../ui/Art';
import { problem } from './Account';

interface Row { id: string; name: string; owner: string; email: string | null; phone: string | null; plan: string; till: string; active: boolean; good: boolean; items: number; customers: number; sales30: number; seen_at: string | null }
interface Panel { demo: boolean; stores: Row[]; keys: { key: string; days: number; note: string; used_by: string | null }[]; messages: { store_id: string; kind: string; channel: string; sent: number; failed: number; at: string }[] }
const en = (a: string) => a;
const ago = (t: string | null) => { if (!t) return 'never'; const m = Math.round((Date.now() - +new Date(t)) / 60000); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/** The software owner's panel: every store, its licence, and licence keys */
export function Admin() {
  const [p, setP] = useState<Panel | null>(null), [pass, setPass] = useState(''), [bad, setBad] = useState(''), [q, setQ] = useState(''), [note, setNote] = useState(''), [days, setDays] = useState(365), [forWhom, setFor] = useState('');
  const run = async (what: string, body = {}) => { setBad(''); try { const r = await api(what, body); if (r.stores) setP(r); return r; } catch (e) { setBad(problem(e, en)); return null; } };
  useEffect(() => { api('admin-list').then(setP).catch(() => {}); }, []);
  if (!p) return (
    <div className="start"><header className="brand"><Logo /><strong>Ladi control panel</strong></header><div className="start-in">
      <h1>Stores and licences</h1>
      <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await run('admin-login', { pass })) { setPass(''); run('admin-list'); } }}>
        <label className="field"><span>Panel password</span><span className="box"><input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></span></label>
        {bad && <p className="note" role="alert">{bad}</p>}
        <button className="btn" disabled={!pass}>Open panel</button></form>
      <button className="btn plain" onClick={() => run('admin-demo')}>See it with demo stores</button><a className="link wide" href="#/">Back to the shop</a></div></div>
  );
  const list = p.stores.filter((s) => `${s.id} ${s.name} ${s.owner} ${s.email ?? ''} ${s.phone ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const sum = (k: 'items' | 'customers' | 'sales30') => p.stores.reduce((a, s) => a + s[k], 0);
  return (
    <div className="admin">
      <header className="store"><div className="sign"><Logo size={44} /><div><strong>Ladi control panel</strong><span>{p.demo ? 'Demo stores. Nothing here is real, and buttons are off.' : 'All stores'}</span></div><button className="btn yellow" onClick={async () => { if (!p.demo) await api('admin-logout').catch(() => {}); setP(null); }}>{p.demo ? 'Close demo' : 'Sign out'}</button></div>
        <dl><div><dt>Stores</dt><dd>{p.stores.length}</dd></div><div><dt>Licence running</dt><dd>{p.stores.filter((s) => s.good).length}</dd></div><div><dt>Their customers</dt><dd>{sum('customers').toLocaleString('en-IN')}</dd></div><div><dt>Sales, 30 days</dt><dd>{rs(sum('sales30'))}</dd></div></dl></header>
      <div className="admin-in">
        {bad && <p className="note" role="alert">{bad}</p>}{note && <p className="note" role="status">{note}</p>}
        <label className="search"><span className="sr">Search stores</span><input type="search" placeholder="Search store, owner, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="tablebox"><table><thead><tr><th scope="col">Store</th><th scope="col">Owner</th><th scope="col">Licence</th><th scope="col">Items</th><th scope="col">Customers</th><th scope="col">Sales, 30 days</th><th scope="col">Last seen</th><th scope="col">Actions</th></tr></thead>
          <tbody>{list.map((s) => <tr key={s.id}><th scope="row">{s.name}<small>{s.id}</small></th><td>{s.owner}<small>{[s.email, s.phone].filter(Boolean).join(', ')}</small></td>
            <td><b className={s.good ? 'leaf' : 'red'}>{!s.active ? 'Stopped' : !s.good ? 'Ended' : s.plan === 'pro' ? 'Paid' : 'Trial'}</b><small>until {s.till}</small></td><td>{s.items}</td><td>{s.customers}</td><td>{rs(s.sales30)}</td><td>{ago(s.seen_at)}</td>
            <td className="do"><button disabled={p.demo} onClick={() => run('admin-extend', { id: s.id })}>Add 1 year</button><button disabled={p.demo} onClick={() => run('admin-active', { id: s.id, on: !s.active })}>{s.active ? 'Stop' : 'Start'}</button><button disabled={p.demo} onClick={async () => { if (confirm(`Give ${s.name} a new password? The old one stops working.`)) { const r = await run('admin-reset', { id: s.id }); if (r) setNote(`New password for ${s.id}: ${r.pass}. It is shown only once.`); } }}>New password</button></td></tr>)}</tbody></table></div>
        {!list.length && <p className="none">No stores found.</p>}
        {!p.demo && <><h2>Licence keys</h2>
          <form className="inline keysform" onSubmit={(e) => { e.preventDefault(); run('admin-key', { days, note: forWhom }); setFor(''); }}><label className="field"><span>For whom</span><span className="box"><input value={forWhom} onChange={(e) => setFor(e.target.value)} /></span></label><label className="field"><span>Length</span><span className="box"><select value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={30}>1 month</option><option value={180}>6 months</option><option value={365}>1 year</option></select></span></label><button className="btn">Make a key</button></form>
          <ul className="rows">{p.keys.map((k) => <li key={k.key}><code>{k.key}</code><span className="grow">{k.days} days{k.note ? `, ${k.note}` : ''}</span><span>{k.used_by ? `Used by ${k.used_by}` : 'Not used'}</span></li>)}</ul>
          <h2>Messages sent</h2>
          {p.messages.length ? <ul className="rows">{p.messages.map((m, i) => <li key={i}><span className="grow">{m.store_id}: {m.kind === 'offer' ? 'offer' : 'payment reminder'} by {m.channel === 'email' ? 'email' : 'WhatsApp'}</span><span>{m.sent} sent{m.failed ? `, ${m.failed} failed` : ''}, {ago(m.at)}</span></li>)}</ul> : <p className="ok">None yet.</p>}</>}
      </div>
    </div>
  );
}
