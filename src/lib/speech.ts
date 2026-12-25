import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
const Rec: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
export const canListen = !!Rec;
export type Trouble = 'denied' | 'network' | 'silent' | null;

/** Hindi listening also catches mixed Hindi and English, so it is the default even when the screen is in English. */
export const earLang = (): Lang => { try { return localStorage.getItem('ladi-ear') === 'en' ? 'en' : 'hi'; } catch { return 'hi'; } };
export const setEar = (l: Lang) => { try { localStorage.setItem('ladi-ear', l); } catch { /* private mode */ } };

/** keep: goes on listening after each sentence until it is stopped */
export function useSpeech(onFinal: (t: string) => void, opt: { keep?: boolean; pick?: (alts: string[]) => string } = {}) {
  const [on, setOn] = useState(false);
  const [live, setLive] = useState('');
  const [trouble, setTrouble] = useState<Trouble>(null);
  const rec = useRef<any>(null), want = useRef(false), quiet = useRef(0);
  const cb = useRef(onFinal), o = useRef(opt);
  cb.current = onFinal; o.current = opt;

  const run = useCallback(() => {
    if (!Rec || rec.current) return;
    const r = new Rec();
    r.lang = earLang() === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = true; r.continuous = false; r.maxAlternatives = 5;
    let alts: string[] = [], bad: Trouble = null, dropped = false;
    r.onresult = (e: any) => {
      const all = Array.from(e.results as any[]);
      if (all.length === 1) alts = Array.from(all[0] as any[], (x: any) => x.transcript);
      else alts = [all.map((x: any) => x[0].transcript).join(' ')];
      setLive(alts[0] ?? '');
    };
    r.onerror = (e: any) => {
      if (e.error === 'aborted') dropped = true;
      else bad = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'silent' : 'network';
    };
    r.onend = () => {
      rec.current = null;
      const text = (alts.length > 1 && o.current.pick ? o.current.pick(alts) : alts[0] ?? '').trim();
      if (!dropped && text) { quiet.current = 0; cb.current(text); }
      else quiet.current++;
      if (o.current.keep && want.current && !dropped && (!bad || bad === 'silent') && quiet.current < 6) { setLive(''); setTimeout(() => { if (want.current) run(); }, 200); return; }
      want.current = false; setOn(false);
      if (!dropped && !text) setTrouble(bad ?? 'silent');
    };
    rec.current = r;
    try { r.start(); } catch { rec.current = null; want.current = false; setOn(false); setTrouble('network'); }
  }, []);
  const start = useCallback(() => { want.current = true; quiet.current = 0; setLive(''); setTrouble(null); setOn(true); run(); }, [run]);
  const stop = useCallback(() => { want.current = false; if (rec.current) rec.current.stop(); else setOn(false); }, []);

  useEffect(() => () => { want.current = false; rec.current?.abort(); }, []);
  return { on, live, trouble, start, stop };
}

export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/₹\s?([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} ${lang === 'hi' ? 'रुपये' : 'rupees'}`));
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  speechSynthesis.speak(u);
}

let audio: AudioContext | null = null;
export function beep(good = true) {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = good ? 1250 : 320; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + (good ? 0.12 : 0.3));
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.32);
  } catch { /* sound is only a nicety */ }
  navigator.vibrate?.(good ? 40 : [60, 50, 60]);
}
