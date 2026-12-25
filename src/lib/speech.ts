import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
const Rec: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
export const canListen = !!Rec;
export type Trouble = 'denied' | 'network' | 'silent' | null;

export function useSpeech(lang: Lang, onFinal: (t: string) => void) {
  const [on, setOn] = useState(false);
  const [live, setLive] = useState('');
  const [trouble, setTrouble] = useState<Trouble>(null);
  const rec = useRef<any>(null);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  const stop = useCallback(() => rec.current?.stop(), []);
  const start = useCallback(() => {
    if (!Rec || rec.current) return;
    const r = new Rec();
    r.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    let text = '', bad: Trouble = null, dropped = false;
    r.onresult = (e: any) => { text = Array.from(e.results as any[], (x) => x[0].transcript).join(' '); setLive(text); };
    r.onerror = (e: any) => {
      if (e.error === 'aborted') dropped = true;
      else bad = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'silent' : 'network';
    };
    r.onend = () => {
      rec.current = null;
      setOn(false);
      if (dropped) return;
      if (text.trim()) cb.current(text.trim());
      else setTrouble(bad ?? 'silent');
    };
    rec.current = r;
    setLive(''); setTrouble(null); setOn(true);
    try { r.start(); } catch { rec.current = null; setOn(false); setTrouble('network'); }
  }, [lang]);

  useEffect(() => () => rec.current?.abort(), []);
  return { on, live, trouble, start, stop };
}

export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/₹\s?([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} ${lang === 'hi' ? 'रुपये' : 'rupees'}`));
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  speechSynthesis.speak(u);
}
