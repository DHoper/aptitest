import { useMemo, useState } from 'react';
import { IconArrowDown, IconArrowUp, IconCheck, IconCircleCheckFilled, IconCircleXFilled, IconLink } from '@tabler/icons-react';
import {
  clock, closingOf, latestFinish, newCheck, newOrder, newStock, runOrder,
  type CheckField, type CheckRow, type Job,
} from './gen';

/** 每個任務畫面：作答、交卷後在同一個畫面標出對錯與參考答案 */
export interface TaskProps { seed: number; done: boolean; onSubmit: (score: number) => void }

const pct = (a: number, b: number) => Math.round((Math.max(0, a) / b) * 100);
const SubmitBar = ({ onClick, disabled, hint }: { onClick: () => void; disabled?: boolean; hint?: string }) => (
  <div className="flex flex-wrap items-center justify-end gap-3">
    {hint && <span className="text-sm text-muted">{hint}</span>}
    <button type="button" className="btn btn-primary" onClick={onClick} disabled={disabled}><IconCheck size={18} />交卷</button>
  </div>
);

/* ---------------------------------------------------------------------
 * 1. 資料核對
 * ------------------------------------------------------------------- */
const FIELDS: { key: CheckField; label: string; cls: string }[] = [
  { key: 'code', label: '料號', cls: 'w-[5.25rem]' },
  { key: 'name', label: '品名', cls: 'wrap' },
  { key: 'qty', label: '數量', cls: 'w-[3.25rem] text-right' },
  { key: 'price', label: '單價', cls: 'w-[3.75rem] text-right' },
];
const cellText = (r: CheckRow, f: CheckField) => (f === 'price' ? r.price.toLocaleString() : String(r[f]));

export function CheckTaskView({ seed, done, onSubmit }: TaskProps) {
  const t = useMemo(() => newCheck(seed), [seed]);
  const [marks, setMarks] = useState<Set<string>>(new Set());
  const key = (row: number, f: CheckField) => `${row}:${f}`;
  const truth = new Set(t.diffs.map((d) => key(d.row, d.field)));
  const toggle = (k: string) => { if (done) return; const n = new Set(marks); if (n.has(k)) n.delete(k); else n.add(k); setMarks(n); };
  const hits = [...marks].filter((k) => truth.has(k)).length;
  const wrong = marks.size - hits;

  return (
    <div className="grid gap-4">
      <div className="panel p-4 md:p-5">
        <p className="text-sm font-semibold text-muted">公司的採購單</p>
        <table className="sheet mt-2">
          <thead><tr>{FIELDS.map((f) => <th key={f.key} className={f.cls}>{f.label}</th>)}</tr></thead>
          <tbody>{t.po.map((r, i) => <tr key={i}>{FIELDS.map((f) => <td key={f.key} className={f.cls}>{cellText(r, f.key)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="panel p-4 md:p-5">
        <p className="text-sm font-semibold text-muted">廠商送來的出貨明細{!done && <span className="font-normal">：點選和採購單不一樣的格子，再點一次取消</span>}</p>
        <table className="sheet mt-2">
          <thead><tr>{FIELDS.map((f) => <th key={f.key} className={f.cls}>{f.label}</th>)}</tr></thead>
          <tbody>
            {t.ship.map((r, i) => (
              <tr key={i}>
                {FIELDS.map((f) => {
                  const k = key(i, f.key);
                  const on = marks.has(k);
                  const state = !done ? (on ? 'mark' : '') : truth.has(k) ? (on ? 'hit' : 'miss') : on ? 'wrong' : '';
                  return (
                    <td key={f.key} className={`${f.cls} p-0`}>
                      <button type="button" className={`cell-btn ${state}`} onClick={() => toggle(k)} disabled={done} aria-pressed={on}>
                        {cellText(r, f.key)}
                        {done && truth.has(k) && <span className="block text-[0.6875rem] font-normal text-muted">應為 {cellText(t.po[i], f.key)}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {done && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="cell-key hit">找到 {hits} 處</span>
            <span className="cell-key miss">漏掉 {truth.size - hits} 處</span>
            <span className="cell-key wrong">誤判 {wrong} 處</span>
          </div>
        )}
      </div>
      {done ? (
        <p className="well text-[0.9375rem] leading-relaxed">
          這份明細共有 {truth.size} 處不一致。料號與數字最常見的錯是<strong>相鄰兩位數字對調</strong>（例如 2041 寫成 2014），核對時一格一格、逐位比，不要只看整體像不像。誤判一處會抵掉一處找到的分數。
        </p>
      ) : (
        <SubmitBar onClick={() => onSubmit(pct(hits - wrong, truth.size))} hint={`已標出 ${marks.size} 格`} />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
 * 2. 工作排序
 * ------------------------------------------------------------------- */
export function OrderTaskView({ seed, done, onSubmit }: TaskProps) {
  const t = useMemo(() => newOrder(seed), [seed]);
  const [ord, setOrd] = useState<number[]>(() => t.jobs.map((j) => j.id));
  const job = (id: number) => t.jobs.find((j) => j.id === id)!;
  const move = (i: number, d: number) => { const n = [...ord]; [n[i], n[i + d]] = [n[i + d], n[i]]; setOrd(n); };
  const run = runOrder(t.jobs, ord, t.start);
  const ok = run.filter((x) => x.ok).length;

  return (
    <div className="grid gap-4">
      <div className="panel overflow-hidden">
        <p className="border-b-2 border-line px-4 py-3 text-sm text-muted md:px-5">{done ? '你的排法' : '用箭頭調整順序，由上往下就是你要做的先後。'}</p>
        <ol className="rows">
          {ord.map((id, i) => {
            const j = job(id);
            const r = run[i];
            return (
              <li key={id} className={`flex items-center gap-3 px-4 py-3 md:px-5 ${done ? (r.ok ? 'bg-success/5' : 'bg-error/5') : ''}`}>
                <span className="w-5 shrink-0 text-center font-bold text-muted tabular-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{j.name}</p>
                  <p className="mt-0.5 text-sm text-muted">需要 {j.minutes} 分鐘・{clock(j.due)} 前要完成</p>
                  {j.after !== undefined && <p className="mt-0.5 flex items-center gap-1 text-sm text-primary"><IconLink size={14} />要等「{job(j.after).name}」做完</p>}
                  {done && (
                    <p className={`mt-1 text-sm font-semibold ${r.ok ? 'text-success' : 'text-error'}`}>
                      {clock(r.end - j.minutes)}～{clock(r.end)}{r.blocked ? '・前一件還沒做' : r.late ? `・晚了 ${r.end - j.due} 分鐘` : '・趕得上'}
                    </p>
                  )}
                </div>
                {!done && (
                  <div className="flex shrink-0 flex-col gap-1">
                    <button type="button" className="btn btn-xs btn-square bg-base-100" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`把「${j.name}」往前移`}><IconArrowUp size={16} /></button>
                    <button type="button" className="btn btn-xs btn-square bg-base-100" onClick={() => move(i, 1)} disabled={i === ord.length - 1} aria-label={`把「${j.name}」往後移`}><IconArrowDown size={16} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {done ? <OrderAnswer jobs={t.jobs} order={t.order} start={t.start} /> : <SubmitBar onClick={() => onSubmit(pct(ok, ord.length))} />}
    </div>
  );
}

function OrderAnswer({ jobs, order, start }: { jobs: Job[]; order: number[]; start: number }) {
  const job = (id: number) => jobs.find((j) => j.id === id)!;
  const run = runOrder(jobs, order, start);
  return (
    <div className="panel p-4 md:p-5">
      <p className="font-bold">唯一每件都趕得上的順序</p>
      <p className="mt-1 text-sm text-muted">做法：算出每件工作「最晚什麼時候一定要做完」，由早到晚排。前置工作除了自己的截止時間，還要留時間給等它的那件工作。</p>
      <ol className="mt-3 space-y-2.5">
        {order.map((id, i) => {
          const j = job(id);
          const next = jobs.find((x) => x.after === id);
          const latest = latestFinish(jobs, id);
          return (
            <li key={id} className="flex gap-2.5 text-[0.9375rem] leading-relaxed">
              <span className="w-5 shrink-0 text-center font-bold text-primary tabular-nums">{i + 1}</span>
              <div>
                <span className="font-semibold">{j.name}</span>
                <span className="text-muted">（{clock(run[i].end - j.minutes)}～{clock(run[i].end)}）</span>
                <p className="text-sm text-muted">
                  {next && latest < j.due
                    ? `最晚 ${clock(latest)} 要做完：「${next.name}」${clock(next.due)} 截止、要 ${next.minutes} 分鐘，所以比它自己的截止時間 ${clock(j.due)} 更趕。`
                    : `最晚 ${clock(latest)} 要做完。`}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------------
 * 3. 報表計算
 * ------------------------------------------------------------------- */
export function StockTaskView({ seed, done, onSubmit }: TaskProps) {
  const t = useMemo(() => newStock(seed), [seed]);
  const [closing, setClosing] = useState('');
  const [low, setLow] = useState<Set<number>>(new Set());
  const [total, setTotal] = useState('');
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/[,，\s]/g, '')));
  const r1 = num(closing) === t.closing;
  const r2 = low.size === t.low.length && t.low.every((i) => low.has(i));
  const r3 = num(total) === t.totalOut;
  const asked = t.rows[t.ask];
  const toggle = (i: number) => { if (done) return; const n = new Set(low); if (n.has(i)) n.delete(i); else n.add(i); setLow(n); };
  const Mark = ({ ok }: { ok: boolean }) => (ok ? <IconCircleCheckFilled size={20} className="shrink-0 text-success" /> : <IconCircleXFilled size={20} className="shrink-0 text-error" />);

  return (
    <div className="grid gap-4">
      <div className="panel p-4 md:p-5">
        <p className="text-sm font-semibold text-muted">本月庫存表</p>
        <table className="sheet mt-2">
          <thead><tr><th className="wrap">品項</th><th className="w-[3rem] text-right">期初</th><th className="w-[3rem] text-right">進貨</th><th className="w-[3rem] text-right">出貨</th><th className="w-[4.5rem] text-right">安全存量</th></tr></thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={i}>
                <td className="wrap">{r.name}</td><td className="text-right">{r.open}</td><td className="text-right">{r.inn}</td><td className="text-right">{r.out}</td><td className="text-right">{r.safe}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-muted">期末庫存＝期初＋進貨－出貨。期末庫存低於安全存量就要補貨。</p>
      </div>

      <div className="panel grid gap-5 p-4 md:p-5">
        <div>
          <p className="flex items-start gap-2 font-semibold">{done && <Mark ok={r1} />}1.「{asked.name}」的期末庫存是多少？</p>
          <input className="input mt-2 w-32 tabular-nums" inputMode="numeric" value={closing} onChange={(e) => setClosing(e.target.value)} disabled={done} aria-label="期末庫存" />
          {done && <p className="mt-1.5 text-sm text-muted">{asked.open}＋{asked.inn}－{asked.out}＝<strong className="text-ink">{t.closing}</strong></p>}
        </div>
        <div>
          <p className="flex items-start gap-2 font-semibold">{done && <Mark ok={r2} />}2. 哪些品項要補貨？（可複選）</p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {t.rows.map((r, i) => (
              <label key={i} className={`flex items-center gap-2.5 rounded-field px-2 py-1.5 ${done ? (t.low.includes(i) ? 'bg-success/10' : low.has(i) ? 'bg-error/10' : '') : 'cursor-pointer hover:bg-base-200'}`}>
                <input type="checkbox" className="peer sr-only" checked={low.has(i)} onChange={() => toggle(i)} disabled={done} />
                <span className="tick" aria-hidden><IconCheck size={15} stroke={3.2} /></span>
                <span className="text-[0.9375rem]">{r.name}</span>
                {done && <span className="ml-auto text-sm text-muted tabular-nums">期末 {closingOf(r)}／安全 {r.safe}</span>}
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="flex items-start gap-2 font-semibold">{done && <Mark ok={r3} />}3. 本月全部品項的出貨數量合計是多少？</p>
          <input className="input mt-2 w-32 tabular-nums" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} disabled={done} aria-label="出貨合計" />
          {done && <p className="mt-1.5 text-sm text-muted">{t.rows.map((r) => r.out).join('＋')}＝<strong className="text-ink">{t.totalOut}</strong></p>}
        </div>
      </div>
      {!done && <SubmitBar onClick={() => onSubmit(pct([r1, r2, r3].filter(Boolean).length, 3))} />}
    </div>
  );
}
