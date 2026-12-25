import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { learn, type Model } from './lib/predict';
import { useStore } from './store';
import type { Data, Lang } from './types';

interface Ctx { d: Data; m: Model; now: number; lang: Lang; L: (en: string, hi: string) => string }
const C = createContext<Ctx | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const d = useStore((s) => s.data)!;
  const [tick, setTick] = useState(Date.now);
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') setTick(Date.now()); };
    const t = setInterval(on, 60_000);
    document.addEventListener('visibilitychange', on);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', on); };
  }, []);
  const m = useMemo(() => learn(d.sales, tick), [d.sales, tick]);
  const v = useMemo<Ctx>(() => ({ d, m, now: tick, lang: d.lang, L: (en, hi) => (d.lang === 'hi' ? hi : en) }), [d, m, tick]);
  useEffect(() => { document.documentElement.lang = d.lang; }, [d.lang]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
export const useShop = () => useContext(C)!;

const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export function useRoute() {
  const h = useSyncExternalStore(sub, () => location.hash);
  const [screen = 'today', arg = ''] = h.replace(/^#\/?/, '').split('/');
  return { screen: screen || 'today', arg };
}
