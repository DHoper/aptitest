import { BLUE, INK, YELLOW } from '../engine/draw';
import { SITE } from '../config/site';

/** 網站標誌：用和題目相同的線條幾何畫成 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x={3} y={3} width={34} height={34} rx={9} fill="#fff" stroke={INK} strokeWidth={2.2} />
      <circle cx={15} cy={16} r={6.5} fill={BLUE} stroke={INK} strokeWidth={2} />
      <polygon points="27,10 33,21 21,21" fill={YELLOW} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <rect x={10} y={25} width={21} height={5} rx={2.5} fill={INK} />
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
