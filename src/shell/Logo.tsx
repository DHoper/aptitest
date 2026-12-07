import { BLUE, INK, YELLOW } from '../engine/draw';
import { SITE } from '../config/site';

/** 網站標誌：公事包（職涯）加上勾選（準備好了），線條與配色和題目圖形一致 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <path d="M14.5 11.5V8.2a2.7 2.7 0 0 1 2.7-2.7h5.6a2.7 2.7 0 0 1 2.7 2.7v3.3" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <rect x={3.5} y={11.5} width={31} height={23} rx={5} fill={BLUE} stroke={INK} strokeWidth={2.4} />
      <path d="M3.5 20.5h31" stroke={INK} strokeWidth={2.2} />
      <rect x={16} y={18} width={6} height={5} rx={1.4} fill="#fff" stroke={INK} strokeWidth={2} />
      <circle cx={30} cy={30} r={8} fill={YELLOW} stroke={INK} strokeWidth={2.4} />
      <path d="M26.4 30.2l2.5 2.5 4.6-5.2" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-serif text-lg font-bold tracking-wide">{SITE.name}</span>
    </span>
  );
}
