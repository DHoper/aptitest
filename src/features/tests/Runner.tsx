import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconFlag, IconFlagFilled } from '@tabler/icons-react';
import type { Question } from '../../engine/core';
import { mmss } from './session';

/** 每秒更新一次的現在時間 */
export function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

/** 倒數計時：時間到時呼叫一次 onExpire */
export function useCountdown(endAt: number | null, onExpire: () => void) {
  const now = useNow(endAt !== null);
  const fired = useRef(false);
  const left = endAt === null ? 0 : Math.max(0, (endAt - now) / 1000);
  useEffect(() => { fired.current = false; }, [endAt]);
  useEffect(() => {
    if (endAt !== null && left <= 0 && !fired.current) { fired.current = true; onExpire(); }
  }, [endAt, left, onExpire]);
  return left;
}

export function TimerBadge({ seconds, label, warnBelow = 60 }: { seconds: number; label: string; warnBelow?: number }) {
  const warn = seconds <= warnBelow;
  return (
    <div className={`flex items-center gap-2 rounded-field border-2 px-3 py-1.5 font-semibold tabular-nums ${warn ? 'timer-warn border-error bg-error/10 text-error' : 'border-ink bg-base-100'}`} role="timer" aria-live={warn ? 'polite' : 'off'}>
      <span className="text-xs font-medium opacity-70">{label}</span>
      <span className="text-lg leading-none">{mmss(seconds)}</span>
    </div>
  );
}

/** 確認對話框（不用瀏覽器內建的 confirm） */
export function ConfirmDialog({ open, title, children, confirmText, cancelText = '取消', danger, onConfirm, onCancel }: {
  open: boolean; title: string; children?: ReactNode; confirmText: string; cancelText?: string; danger?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <div className="modal-box border-2 border-ink">
        <h3 className="text-xl font-bold">{title}</h3>
        {children && <div className="lead mt-3">{children}</div>}
        <div className="modal-action">
          <button className="btn bg-base-100" onClick={onCancel}>{cancelText}</button>
          <button className={`btn ${danger ? 'btn-error' : 'btn-primary'}`} onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </dialog>
  );
}

/** 記憶題：先顯示要記的內容，倒數結束後遮住 */
export function StudyPhase({ q, onDone, allowSkip }: { q: Question; onDone: () => void; allowSkip?: boolean }) {
  const [endAt] = useState(() => Date.now() + (q.study?.seconds ?? 5) * 1000);
  const left = useCountdown(endAt, onDone);
  const total = q.study?.seconds ?? 5;
  return (
    <div className="space-y-5 text-center">
      <p className="text-lg font-semibold">{q.study?.hint}</p>
      <div className="flex min-h-48 items-center justify-center rounded-box border-2 border-ink bg-base-100 p-6">{q.study?.node}</div>
      <div className="mx-auto max-w-sm">
        <progress className="progress progress-primary h-3 w-full" value={left} max={total} aria-label="剩餘時間" />
        <p className="mt-2 text-sm text-muted">{Math.ceil(left)} 秒後會遮住，接著作答</p>
      </div>
      {allowSkip && <button className="btn bg-base-100" onClick={onDone}>我記好了</button>}
    </div>
  );
}

/**
 * 作答畫面版型
 * 手機、平板：上方固定一條狀態列（bar），題目在下面。
 * 筆電以上：左邊題目，右邊固定側欄（side），狀態列隱藏。
 */
export function RunnerLayout({ bar, side, children }: { bar: ReactNode; side: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8 2xl:grid-cols-[minmax(0,1fr)_19rem] 2xl:gap-10">
      <div className="sticky top-[4.75rem] z-20 -mx-4 -mt-2 mb-5 border-b-2 border-line bg-base-200/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 lg:hidden">{bar}</div>
      <div className="min-w-0">{children}</div>
      <aside className="sticky top-24 hidden flex-col gap-4 rounded-box border-2 border-line bg-base-100 p-5 lg:flex">{side}</aside>
    </div>
  );
}

/** 側欄裡的一段：小標題加內容 */
export function SideBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">{label}</p>
      {children}
    </div>
  );
}

/** 題號總覽：已作答、標記、目前題目。dense 用在側欄或題數很多時 */
export function QuestionGrid({ count, current, answered, flags, onJump, disabled, dense }: {
  count: number; current: number; answered: boolean[]; flags: boolean[]; onJump: (i: number) => void; disabled?: boolean; dense?: boolean;
}) {
  const cols = dense ? (count > 30 ? 'grid-cols-10' : 'grid-cols-5') : 'grid-cols-8 sm:grid-cols-10';
  const cell = dense ? (count > 30 ? 'h-6 rounded-md text-[0.6875rem]' : 'h-8 rounded-lg text-[0.8125rem]') : 'h-9 rounded-lg text-sm';
  return (
    <div className={`grid ${dense ? 'gap-1' : 'gap-1.5'} ${cols}`} role="list" aria-label="題號">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          role="listitem"
          disabled={disabled}
          onClick={() => onJump(i)}
          aria-label={`第 ${i + 1} 題${answered[i] ? '，已作答' : ''}${flags[i] ? '，已標記' : ''}`}
          aria-current={i === current}
          className={`relative border-2 font-semibold tabular-nums transition-colors ${cell} ${
            i === current ? 'border-ink bg-ink text-white' : answered[i] ? 'border-primary bg-primary/15' : 'border-line bg-base-100'
          }`}
        >
          {i + 1}
          {flags[i] && <IconFlagFilled size={11} className="absolute -top-1 -right-1 text-accent" />}
        </button>
      ))}
    </div>
  );
}

export function FlagButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className={`btn btn-sm ${on ? 'btn-accent' : 'bg-base-100'}`} onClick={onToggle} aria-pressed={on}>
      {on ? <IconFlagFilled size={16} /> : <IconFlag size={16} />}
      {on ? '已標記' : '標記這題'}
    </button>
  );
}
