import { useId, type ReactNode } from 'react';
import type { Product } from '../types';
import { starter } from '../lib/catalog';

// Real product photos. An item the owner adds without a photo gets a drawn pack.

const SIZE = /\s([\d.]+\s?(?:kg|g|ml|l))$/i;
const dark = (hex: string) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 < 150;
};
const on = (hex: string) => (dark(hex) ? '#fff' : '#1d2a22');

const stocked = new Set(starter.map((p) => p.id));
export const stockPhoto = (id: string) => (stocked.has(id) ? `/goods/${id}.webp` : null);

export function Pic({ p, size = 60 }: { p: Pick<Product, 'id' | 'en' | 'art' | 'photo'>; size?: number }) {
  const src = p.photo ?? stockPhoto(p.id);
  if (src) return <img className={'pic' + (src.startsWith('data:') ? ' own' : '')} src={src} alt="" width={size} height={size} decoding="async" />;
  const m = SIZE.exec(p.en);
  return <Pack art={p.art} label={p.en.replace(SIZE, '')} note={m?.[1]} size={size} />;
}

export function Pack({ art, label = '', note, size = 60 }: { art: Product['art']; label?: string; note?: string; size?: number }) {
  const id = useId();
  return (
    <svg className="pic" viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id + 's'}><stop offset="0" stopColor="#000" stopOpacity=".3" /><stop offset=".14" stopColor="#000" stopOpacity=".04" /><stop offset=".27" stopColor="#fff" stopOpacity=".5" /><stop offset=".4" stopColor="#fff" stopOpacity=".04" /><stop offset=".75" stopColor="#000" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".34" /></linearGradient>
        <linearGradient id={id + 'v'} x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".4" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" /></linearGradient>
        <radialGradient id={id + 'g'}><stop offset="0" stopOpacity=".34" /><stop offset="1" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="112" rx="46" ry="6" fill={`url(#${id}g)`} />
      <Shape {...art} label={label} note={note} sh={`url(#${id}s)`} v={`url(#${id}v)`} id={id} />
    </svg>
  );
}

/** Name printed on the pack, on one or two lines, sized to fit */
function Name({ t, x, y, w, max = 17, fill, one }: { t: string; x: number; y: number; w: number; max?: number; fill: string; one?: boolean }) {
  const words = t.split(' ');
  const two = !one && words.length > 1 && t.length > 7;
  const cut = Math.ceil(words.length / 2);
  const lines = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [t];
  const fs = Math.min(max, w / (Math.max(...lines.map((l) => l.length)) * 0.56));
  return <text x={x} y={y + fs * 0.34 - ((lines.length - 1) * fs * 0.98) / 2} textAnchor="middle" fontSize={fs} fontWeight="800" fill={fill}>
    {lines.map((l, i) => <tspan key={i} x={x} dy={i ? fs * 0.98 : 0}>{l}</tspan>)}</text>;
}

function Shape({ shape, a, b, label, note, sh, v, id }: { shape: Product['art']['shape']; a: string; b: string; label: string; note?: string; sh: string; v: string; id: string }): ReactNode {
  const body = (d: string, fill = a) => <><path d={d} fill={fill} /><path d={d} fill={sh} /></>;
  const small = (x: number, y: number, fill: string) => note && <text x={x} y={y} textAnchor="middle" fontSize="7.500" fontWeight="700" fill={fill}>{note}</text>;
  const clip = (d: string, kids: ReactNode) => <><clipPath id={id + 'c'}><path d={d} /></clipPath><g clipPath={`url(#${id}c)`}>{kids}</g></>;
  switch (shape) {
    case 'sack':
    case 'pouch': {
      const d = 'M27 9h66q-1 6 1 14 3 34 0 66-2 14-1 21H27q1-7-1-21-3-32 0-66 2-8 1-14z';
      return <>{clip(d, <>
        <path d={d} fill={a} />
        <path d="M20 40q40-13 80 0v34q-40 13-80 0z" fill={b} /><path d="M20 40q40-13 80 0M20 74q40 13 80 0" fill="none" stroke="#fff" strokeWidth="1.500" opacity=".8" />
        <Name t={label} x={60} y={56} w={60} fill={on(b)} max={19} />
        {small(60, 98, on(a))}
        <path d={d} fill={sh} /><path d="M20 9h80v9H20zM20 101h80v10H20z" fill="#000" opacity=".12" />
        <path d="M27 12h66M27 15h66M27 104h66M27 107h66" stroke="#fff" strokeWidth=".8" opacity=".5" />
      </>)}</>;
    }
    case 'heap': {
      const pile = 'M20 58q8-34 40-36 32 2 40 36-40 16-80 0z';
      const grains = Array.from({ length: 90 }, (_, i) => { const x = 18 + ((i * 37.7) % 84), y = 21 + ((i * 23.3) % 44); return <ellipse key={i} cx={x} cy={y} rx="2.300" ry="1.400" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} fill={i % 3 ? '#fff' : '#000'} opacity={i % 3 ? 0.5 : 0.17} />; });
      return <>
        <path d={pile} fill={a} />{clip(pile, <>{grains}<path d={pile} fill={v} /></>)}
        {body('M14 56q46 17 92 0l-5 50q-41 11-82 0z', '#cfae7c')}
        <path d="M26 62l-3 46M38 65l-2 44M82 65l2 44M94 62l3 46" stroke="#7d5c30" strokeWidth=".8" opacity=".4" />
        {body('M11 51q49 19 98 0l-1 10q-48 18-96 0z', '#b88f56')}
        <rect x="31" y="72" width="58" height="27" rx="2" fill="#fff" /><rect x="31" y="72" width="58" height="5" rx="2" fill={b} />
        <Name t={label} x={60} y={88} w={52} max={15} one fill="#1d2a22" />
      </>;
    }
    case 'bottle': {
      const d = 'M52 22h16v9q16 7 16 22v53q0 5-5 5H41q-5 0-5-5V53q0-15 16-22z';
      return <>{body('M50 7h20v15H50z', b)}<path d="M54 8v13M58 8v13M62 8v13M66 8v13" stroke="#000" opacity=".2" />
        {clip(d, <><path d={d} fill={a} /><path d="M30 57h60v34H30z" fill="#fff" /><path d="M30 57h60v5H30zM30 86h60v5H30z" fill={b} /><Name t={label} x={60} y={74} w={42} fill="#1d2a22" max={13} /><path d={d} fill={sh} /></>)}
        <path d="M44 48q1-8 8-12" stroke="#fff" strokeWidth="2.500" fill="none" opacity=".65" strokeLinecap="round" />{small(60, 101, on(a))}</>;
    }
    case 'jar': {
      const d = 'M30 31h60q6 6 6 14v56q0 10-10 10H34q-10 0-10-10V45q0-8 6-14z';
      return <>{clip(d, <><path d={d} fill={a} /><path d="M20 52h80v36H20z" fill="#fff" /><path d="M20 52h80v5H20z" fill={b} /><Name t={label} x={60} y={71} w={58} fill={b === '#ffffff' ? '#1d2a22' : b} max={20} />{small(60, 85, '#44524a')}<path d={d} fill={sh} /></>)}{body('M27 12h66v19H27z', b)}<path d="M27 17h66M27 26h66" stroke="#000" opacity=".18" /></>;
    }
    case 'tin': return <>{body('M24 22v80q36 13 72 0V22z')}<ellipse cx="60" cy="22" rx="36" ry="9" fill="#d5dade" stroke="#9aa4a9" /><path d="M24 48q36 11 72 0v32q-36 12-72 0z" fill={b} /><Name t={label} x={60} y={69} w={58} fill={on(b)} />
      <path d="M24 22v80q36 13 72 0V22z" fill={sh} opacity=".6" /></>;
    case 'box': return <>
      <path d="M26 20h56v91H26z" fill={a} /><path d="M82 20l14-9v91l-14 9z" fill={a} /><path d="M82 20l14-9v91l-14 9z" opacity=".32" /><path d="M26 20l14-9h56l-14 9z" fill={a} /><path d="M26 20l14-9h56l-14 9z" fill="#fff" opacity=".45" />
      <path d="M26 42h56v32H26z" fill={b} /><path d="M82 42l14-9v32l-14 9z" fill={b} /><path d="M82 42l14-9v32l-14 9z" opacity=".25" />
      <Name t={label} x={54} y={58} w={50} fill={on(b)} />{small(54, 98, on(a))}<path d="M26 20h56v91H26z" fill={v} opacity=".6" /></>;
    case 'bar': return <>
      <path d="M8 52h84v54H8z" fill={a} /><path d="M92 52l18-14v54l-18 14z" fill={a} /><path d="M92 52l18-14v54l-18 14z" opacity=".34" /><path d="M8 52l18-14h84L92 52z" fill={a} /><path d="M8 52l18-14h84L92 52z" fill="#fff" opacity=".45" />
      <ellipse cx="50" cy="79" rx="37" ry="18" fill={b} /><Name t={label} x={50} y={79} w={60} fill={on(b)} /><path d="M8 52h84v54H8z" fill={v} opacity=".6" /></>;
    case 'sachet': {
      const d = 'M31 10h58v101H31z';
      return <>{clip(d, <><path d={d} fill={a} /><path d="M31 74q29-22 58-5v42H31z" fill={b} /><Name t={label} x={60} y={43} w={50} fill={on(a)} max={16} />{small(60, 96, on(b))}<path d={d} fill={sh} /></>)}
        <path d="M31 10h58v8H31zM31 103h58v8H31z" fill="#000" opacity=".14" /><path d="M31 18h58M31 103h58" stroke="#fff" strokeDasharray="2 2" opacity=".7" /></>;
    }
    case 'tube': return <g transform="rotate(-14 60 66)">
      {body('M97 53h14v25H97z', '#f1f4f5')}
      <path d="M8 44q46 0 90 8v28q-44 8-90 8z" fill={a} /><path d="M8 66q46 6 90-6v20q-44 8-90 8z" fill={b} opacity=".9" /><Name t={label} x={50} y={58} w={74} one fill={on(a)} max={16} />
      <path d="M8 44q46 0 90 8v28q-44 8-90 8z" fill={v} /><path d="M8 44h7v44H8z" fill="#000" opacity=".18" /></g>;
    case 'pen': return <g transform="rotate(-42 60 64)">{body('M22 58h70v13H22z')}{body('M66 56h36v17H66z', a)}<path d="M22 58L8 64.500 22 71z" fill="#c9ced1" /><path d="M12 62.500L6 64.500l6 2z" fill="#1d2a22" /><path d="M72 53h30v4H72z" fill="#d6dbde" /><path d="M22 60h70v3H22z" fill="#fff" opacity=".55" /></g>;
    case 'roll': {
      const d = 'M6 46l7-2h94l7 2-2 7 2 7-2 7 2 7-2 7 2 7-2 7 2 7-7 2H13l-7-2 2-7-2-7 2-7-2-7 2-7-2-7 2-7z';
      return <>{clip(d, <><path d={d} fill={a} /><path d="M0 88h120v20H0z" fill={b} /><path d="M0 44h16v62H0zM104 44h16v62h-16z" fill="#000" opacity=".13" />
        <circle cx="88" cy="72" r="15" fill="#d99a4c" stroke="#b67630" strokeWidth="2" /><circle cx="88" cy="72" r="11" fill="none" stroke="#b67630" strokeDasharray="1.500 2.500" /><path d="M83 69h10M83 75h10" stroke="#9c5f20" strokeWidth="1.800" strokeDasharray="1.500 2.500" />
        <Name t={label} x={45} y={69} w={54} fill={dark(a) ? '#fff' : b} max={19} /><path d={d} fill={v} /></>)}</>;
    }
    case 'egg': return <>{[[36, 62], [60, 58], [84, 62]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="14" ry="19" fill={a} /><ellipse cx={x} cy={y} rx="14" ry="19" fill={sh} opacity=".55" /></g>)}
      {body('M12 70q8 7 16 0 8-7 16 0 8 7 16 0 8-7 16 0 8 7 16 0 8-7 16 0l-7 38H19z', '#b9b3a7')}<path d="M30 78l4 28M60 78v28M90 78l-4 28" stroke="#000" opacity=".18" strokeWidth="2" /></>;
    case 'loaf': {
      const d = 'M14 110V56q-8-24 16-27h60q24 3 16 27v54z';
      return <>{clip(d, <><path d={d} fill="#e2a95e" /><path d="M10 25h100v18H10z" fill="#a9662a" opacity=".55" /><path d="M10 58h100v40H10z" fill={b} /><path d="M10 58h100v4H10zM10 94h100v4H10z" fill="#fff" opacity=".85" /><Name t={label} x={60} y={78} w={74} fill={on(b)} max={25} /><path d={d} fill={sh} /><path d="M34 30v80M86 30v80" stroke="#fff" opacity=".22" strokeWidth="3" /></>)}</>;
    }
    case 'match': return <>
      <path d="M40 50h62v18H40z" fill="#e8d3a6" />{[48, 58, 68, 78, 88].map((x) => <g key={x}><path d={`M${x} 52V32`} stroke="#d9b87b" strokeWidth="3.500" /><ellipse cx={x} cy="30" rx="3.400" ry="5" fill="#7d1f16" /></g>)}
      <path d="M12 60h80v48H12z" fill={a} /><path d="M92 60l16-12v48l-16 12z" fill="#4a2a1c" /><path d="M12 60l16-12h80L92 60z" fill={a} /><path d="M12 60l16-12h80L92 60z" fill="#fff" opacity=".25" /><rect x="20" y="68" width="64" height="32" fill={b} /><Name t={label} x={52} y={84} w={56} fill="#1d2a22" /><path d="M12 60h80v48H12z" fill={v} opacity=".6" /></>;
    case 'cup': {
      const d = 'M22 44h76l-10 67H32z';
      return <>{clip(d, <><path d={d} fill={a} /><path d="M10 58h100v32H10z" fill={b} /><Name t={label.replace(' cup', '')} x={60} y={74} w={52} fill={on(b)} max={22} /><path d={d} fill={sh} /></>)}{body('M17 32h86v12H17z', '#dfe5e8')}<ellipse cx="60" cy="32" rx="43" ry="6" fill="#f7f9fa" stroke="#c5ced2" /></>;
    }
  }
}

const I = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinejoin="round" strokeLinecap="round">{children}</svg>
);
export const Icon = {
  today: () => <I><path d="M3 11l9-7.500 9 7.500M5.500 9.500V20.500h13V9.500M10 20.500v-6h4v6" /></I>,
  sell: () => <I><path d="M5 3h14v18l-2.300-1.600L14.300 21 12 19.400 9.700 21l-2.400-1.600L5 21zM8.500 8h7M8.500 12h7" /></I>,
  stock: () => <I><path d="M3 3v18M21 3v18M3 11h18M3 20h18M7 11V6h4v5M14 11V7.500h3V11M6.500 20v-5H11v5M14 20v-4h4v4" /></I>,
  khata: () => <I><path d="M5 3h14v18H5zM8.500 3v18M12 8h4M12 12h4" /></I>,
  mic: () => <I><path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7" /></I>,
  gear: () => <I><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5" /></I>,
  back: () => <I><path d="M15 4l-8 8 8 8" /></I>,
  scan: () => <I><path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 8v8M10.500 8v8M13.500 8v8M17 8v8" /></I>,
  tag: () => <I><path d="M3 12V4h8l10 10-8 7z" /><path d="M7.500 8.500h.01" /></I>,
  phone: () => <I><path d="M6 3h4l1.500 5-2.500 1.700a12 12 0 0 0 5.300 5.300L16 12.500l5 1.500v4a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z" /></I>,
  send: () => <I><path d="M4 12l16-8-5 17-3.500-7zM11.500 14L20 4" /></I>,
  bell: () => <I><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21.500h4" /></I>,
  bag: () => <I><path d="M5 8h14l1 13H4zM8.500 10V7a3.500 3.500 0 0 1 7 0v3" /></I>,
  tick: () => <I><path d="M4 12.500l5.500 5.500L20 6.500" /></I>,
  close: () => <I><path d="M5 5l14 14M19 5L5 19" /></I>,
  search: () => <I><path d="M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.500 15.500L21 21" /></I>,
  camera: () => <I><path d="M3 7h4l2-3h6l2 3h4v13H3zM12 9.500a3.800 3.800 0 1 1 0 7.600 3.800 3.800 0 0 1 0-7.600z" /></I>,
};

export const Logo = ({ size = 40 }: { size?: number }) => (
  <svg className="logo" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true"><rect width="48" height="48" rx="9" fill="#FFC220" /><path d="M17 20v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#12372A" strokeWidth="3.500" strokeLinecap="round" /><path d="M10 18h28l2 22H8z" fill="#12372A" /><path d="M17 26q7 9 14 0" fill="none" stroke="#FFC220" strokeWidth="3.500" strokeLinecap="round" /></svg>
);
