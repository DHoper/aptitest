import { useEffect, useRef } from 'react';
import { IconCircleCheckFilled, IconCircleXFilled } from '@tabler/icons-react';
import type { Question } from '../engine/core';
import { LETTERS } from '../engine/core';

type OptState = 'idle' | 'selected' | 'correct' | 'wrong';

/**
 * 顯示一道題目。作答畫面、結果檢討、題型範例都用這個元件。
 * reveal = true 時標出正確答案（以及選錯的選項）。
 */
export function QuestionView({ q, selected, onSelect, reveal, hideStudy, still }: {
  q: Question;
  selected?: number | null;
  onSelect?: (i: number) => void;
  reveal?: boolean;
  /** 檢討頁一次列出很多題，不播放動畫 */
  still?: boolean;
  /** 記憶題作答時，題幹（要記的內容）已經遮住 */
  hideStudy?: boolean;
}) {
  // 顯示解析時，如果解析在畫面外就捲到看得見的位置（逐題解析頁一次列很多題，不捲動）
  const revealRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (reveal && !still) revealRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [reveal, still]);
  const stateOf = (i: number): OptState => {
    if (reveal) {
      if (i === q.answer) return 'correct';
      if (i === selected) return 'wrong';
      return 'idle';
    }
    return i === selected ? 'selected' : 'idle';
  };
  const n = q.options.length;
  // 解析框標題：作答後顯示答對或答錯（檢討頁已有標籤，不重複顯示）
  const verdict = reveal && !still ? (selected === q.answer ? 'right' : 'wrong') : null;
  const cols =
    q.layout === 'list' ? 'grid-cols-1' :
    q.layout === 'row' ? (n <= 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4') :
    n === 5 ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className={`space-y-6 ${still ? 'qv-still' : 'enter'}`}>
      <p className="text-[1.0625rem] leading-relaxed font-semibold md:text-lg">{emphasize(q.prompt)}</p>
      {q.note && <p className="text-sm text-muted">{q.note}</p>}
      {q.study && !hideStudy && (
        <div className="rounded-box border-2 border-dashed border-line p-5">
          <p className="mb-3 text-sm text-muted">作答前會先顯示 {q.study.seconds} 秒：{q.study.hint}</p>
          <div className="flex justify-center">{q.study.node}</div>
        </div>
      )}
      {q.stem && <div className="q-stem flex justify-center overflow-x-auto">{q.stem}</div>}
      <div className={`grid gap-3 ${cols}`} role="radiogroup" aria-label="選項">
        {q.options.map((o, i) => (
          <button
            key={q.optionKeys[i]}
            type="button"
            role="radio"
            aria-checked={selected === i}
            className="opt"
            data-layout={q.layout}
            data-state={stateOf(i)}
            disabled={!onSelect}
            onClick={() => onSelect?.(i)}
          >
            <span className="opt-letter">{LETTERS[i]}</span>
            <span className="flex min-w-0 justify-center">{o}</span>
          </button>
        ))}
      </div>
      {reveal && (
        <div ref={revealRef} className={`q-reveal rounded-box border-2 p-4 leading-relaxed ${verdict === 'wrong' ? 'border-error/40 bg-[#fdf3f3]' : 'border-success/40 bg-[#eefaf4]'} ${still ? '' : 'enter'}`}>
          {verdict && (
            <p className={`mb-1.5 flex items-center gap-1.5 font-bold ${verdict === 'right' ? 'text-success' : 'text-error'}`}>
              {verdict === 'right' ? <IconCircleCheckFilled size={20} /> : <IconCircleXFilled size={20} />}
              {verdict === 'right' ? '答對' : selected == null ? '未作答' : `答錯，你選的是 ${LETTERS[selected ?? 0]}`}
            </p>
          )}
          <span className="font-bold">答案 {LETTERS[q.answer]}。</span>
          {q.explain}
        </div>
      )}
    </div>
  );
}

/** 題目裡容易看漏的關鍵字加上顏色：「最不適當」用紅色，「最適當」用藍色 */
function emphasize(text: string) {
  return text.split(/(最不適當|最適當|不正確|最不像|最不符合)/).map((part, i) =>
    i % 2 === 0 ? part : (
      <mark key={i} className={`rounded px-1 py-0.5 ${/不/.test(part) ? 'bg-error/15 text-error' : 'bg-primary/12 text-primary'}`}>{part}</mark>
    ),
  );
}
