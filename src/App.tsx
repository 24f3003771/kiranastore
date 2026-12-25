import { Component, useEffect, type ReactNode } from 'react';
import { ShopProvider, useRoute, useShop } from './ctx';
import { askMunim, useStore } from './store';
import { Icon, Logo } from './ui/Art';
import { connect } from './lib/cloud';
import { runAuto } from './lib/promo';
import { Admin } from './screens/Admin';
import { Blast, Offers } from './screens/Offers';
import { PayPage } from './screens/PayPage';
import { Scanner } from './ui/Scan';
import { Start } from './screens/Start';
import { Today } from './screens/Today';
import { BillSheet, Sell } from './screens/Sell';
import { Item, Receive, Stock, BuyList } from './screens/Stock';
import { Khata, Person } from './screens/Khata';
import { Munim } from './screens/Munim';
import { Sending, useAutoSend } from './screens/Remind';
import { Hisaab, Settings } from './screens/More';

export function App() {
  const { ready, data, load } = useStore();
  const { screen, arg } = useRoute();
  useEffect(() => { load().then(connect); }, [load]);
  useEffect(() => {
    if (!navigator.onLine) return;
    const get = (u: string) => fetch(u).then((r) => r.json()).catch(() => ({}));
    Promise.all([get('/api/agent'), get('/api/store')]).then(([a, s]) => useStore.setState({ server: { ai: a.ready === true, whatsapp: s.whatsapp === true, email: s.email === true, accounts: s.ready === true } }));
  }, []);
  if (screen === 'pay') return <PayPage code={arg ?? ''} />;
  if (screen === 'admin') return <Admin />;
  if (!ready) return null;
  if (!data) return <Start />;
  return <Guard><ShopProvider><Shell /></ShopProvider></Guard>;
}

/** If a screen breaks, the records are still safe: say so and offer a way back and a copy. */
class Guard extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() {
    if (!this.state.broke) return this.props.children;
    const d = useStore.getState().data;
    const hi = d?.lang === 'hi';
    return (
      <div className="start plainbg"><div className="start-in">
        <h1>{hi ? 'यह स्क्रीन नहीं खुली' : 'This screen did not open'}</h1>
        <p>{hi ? 'आपका हिसाब सुरक्षित है।' : 'Your records are safe.'}</p>
        <button className="btn" onClick={() => { location.hash = ''; location.reload(); }}>{hi ? 'दोबारा खोलें' : 'Open again'}</button>
        <a className="btn plain" download="ladi-backup.json" href={URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }))}>{hi ? 'बैकअप लें' : 'Save a backup'}</a>
      </div></div>
    );
  }
}

function Shell() {
  const { screen, arg } = useRoute();
  const { d, m, L } = useShop();
  const { scan, blast, sending, billOpen, toast, saveFailed } = useStore();
  useEffect(() => { if (screen !== 'munim') scrollTo(0, 0); }, [screen, arg]);
  useEffect(() => { const x = runAuto(d, m); if (x !== d) useStore.setState({ data: x }); }, [d, m]);
  useAutoSend();

  const page: Record<string, ReactNode> = {
    today: <Today />, sell: <Sell />, stock: arg ? <Item key={arg} id={arg} /> : <Stock />, receive: <Receive />, list: <BuyList />,
    khata: arg ? <Person key={arg} id={arg} /> : <Khata />, hisaab: <Hisaab />, settings: <Settings />, munim: <Munim />, offers: <Offers />,
  };
  const here = { receive: 'stock', list: 'stock', hisaab: 'today', settings: 'today', offers: 'today' }[screen] ?? screen;
  const tab = (id: 'today' | 'sell' | 'stock' | 'khata', name: string) => {
    const Ic = Icon[id];
    return <a href={'#/' + id} aria-current={here === id ? 'page' : undefined}><Ic />{name}</a>;
  };
  return (
    <div className={'app at-' + screen}>
      <main>
        {saveFailed && <p className="warn" role="alert">{L('Not being saved on this phone. Free some space or leave private browsing, then reload.', 'इस फ़ोन पर सेव नहीं हो रहा। जगह खाली करें या प्राइवेट ब्राउज़िंग बंद करें, फिर दोबारा खोलें।')}</p>}
        {page[screen] ?? <Today />}
      </main>
      <nav className="nav" aria-label={L('Main', 'मुख्य')}><Logo size={44} />
        {tab('today', L('Home', 'होम'))}
        {tab('sell', L('Billing', 'बिल'))}
        <button className="mic" aria-current={screen === 'munim' ? 'page' : undefined} onClick={() => askMunim(true)}><b><Icon.mic /></b>{L('Munim', 'मुनीम')}</button>
        {tab('stock', L('Stock', 'माल'))}
        {tab('khata', L('Khata', 'खाता'))}
      </nav>
      {billOpen && <BillSheet />}
      {sending.length > 0 && <Sending />}
      {blast && <Blast />}
      {scan && <Scanner />}
      {toast && <Toast key={toast.id} />}
    </div>
  );
}

function Toast() {
  const toast = useStore((s) => s.toast)!;
  const { L } = useShop();
  useEffect(() => {
    const t = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), toast.undo ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div className="toast" role="status"><span>{toast.text}</span>
      {toast.undo && <button onClick={toast.undo}>{L('Undo', 'वापस लें')}</button>}
    </div>
  );
}
