import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconAlertTriangle, IconCheck, IconCircleCheckFilled, IconCircleXFilled, IconPlayerPlay, IconRefresh, IconX } from '@tabler/icons-react';
import { useFocusMode } from '../../shell/AppShell';
import { NotFoundPage } from '../../shell/pages';
import { ConfirmDialog, TimerBadge, useCountdown } from '../tests/Runner';
import { answered, grade, paperOf, type ItemResult, type Paper } from './papers';
import { Sheet, display, type Fmt } from './sheet/engine';
import { Spreadsheet, type Mark } from './sheet/Spreadsheet';
import { saveScore } from './store';
import { useDesktop } from './useDesktop';
import { DesktopOnly } from './DesktopOnly';
import { Page } from '../../ui/page';

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** 一份實作試題 #/worksim/<試題> */
export function WorkExam() {
  const { paper } = useParams();
  const p = paperOf(paper);
  const desktop = useDesktop();
  if (!p) return <NotFoundPage />;
  if (!desktop) return <Page title={p.title} back={{ to: '/worksim', label: '工作實作' }}><DesktopOnly /></Page>;
  return <Exam key={p.id} p={p} />;
}

type Phase = 'intro' | 'run' | 'done';

function Exam({ p }: { p: Paper }) {
  useFocusMode();
  const navigate = useNavigate();
  const [seed, setSeed] = useState(newSeed);
  const built = useMemo(() => p.build(seed), [p, seed]);
  const sheet = useRef<Sheet>(new Sheet(built.cols, built.rows, built.cells));
  const [rev, setRev] = useState(0);
  const [fmt, setFmt] = useState<Record<string, Fmt>>(() => ({ ...built.fmt }));
  const [phase, setPhase] = useState<Phase>('intro');
  const [endAt, setEndAt] = useState<number | null>(null);
  const [results, setResults] = useState<ItemResult[] | null>(null);
  const [ask, setAsk] = useState<'submit' | 'exit' | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [used, setUsed] = useState(0);

  const submit = useCallback(() => {
    const r = grade(built, sheet.current, fmt);
    setResults(r);
    setUsed(Math.round((Date.now() - startedAt) / 1000));
    setPhase('done');
    setEndAt(null);
    setAsk(null);
    saveScore(p.id, r.reduce((s, x) => s + x.score, 0));
  }, [built, fmt, p.id, startedAt]);
  const left = useCountdown(phase === 'run' ? endAt : null, submit);

  const start = () => { setPhase('run'); setStartedAt(Date.now()); setEndAt(Date.now() + p.minutes * 60_000); };
  const again = () => {
    const s = newSeed();
    const b = p.build(s);
    sheet.current = new Sheet(b.cols, b.rows, b.cells);
    setFmt({ ...b.fmt });
    setSeed(s); setRev((x) => x + 1); setResults(null); setPhase('intro');
  };
  const exit = () => (phase === 'run' ? setAsk('exit') : navigate('/worksim'));

  const total = results?.reduce((s, x) => s + x.score, 0) ?? 0;
  const marks = useMemo(() => {
    if (!results) return undefined;
    const m: Record<string, Mark> = {};
    for (const r of results) if (!r.item.kind || r.item.kind === 'formula') for (const c of r.cells) m[c.a] = c.ok ? 'ok' : 'bad';
    return m;
  }, [results]);

  return (
    <div className="flex h-dvh flex-col bg-base-200">
      <header className="flex items-center gap-3 border-b-2 border-line bg-base-100 px-4 py-2.5">
        <button type="button" className="btn btn-ghost btn-square btn-sm" onClick={exit} aria-label="離開試題" title="離開試題"><IconX size={22} /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-snug"><span className="mr-2 text-sm text-muted tabular-nums">{p.code}</span>{p.title}</p>
          <p className="text-sm text-muted">Excel 實作測驗・{p.minutes} 分鐘・100 分</p>
        </div>
        {phase === 'run' && <TimerBadge seconds={left} label="剩餘" warnBelow={120} />}
        {phase === 'run' && <button type="button" className="btn btn-primary" onClick={() => setAsk('submit')}><IconCheck size={18} />交卷</button>}
        {phase === 'done' && <button type="button" className="btn btn-primary" onClick={again}><IconRefresh size={18} />換一份新資料再考</button>}
      </header>

      {phase === 'intro' ? (
        <main className="flex-1 overflow-auto p-6">
          <div className="panel mx-auto max-w-3xl p-6 md:p-8">
            <p className="text-sm font-semibold text-muted tabular-nums">{p.code}</p>
            <h1 className="mt-1 text-2xl font-bold">{p.title}</h1>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="well"><dt className="text-xs text-muted">作答時間</dt><dd className="text-xl font-bold tabular-nums">{p.minutes} 分鐘</dd></div>
              <div className="well"><dt className="text-xs text-muted">題數</dt><dd className="text-xl font-bold tabular-nums">{built.items.length} 題</dd></div>
              <div className="well"><dt className="text-xs text-muted">滿分</dt><dd className="text-xl font-bold tabular-nums">100 分</dd></div>
            </dl>
            <h2 className="mt-6 font-bold">試題說明</h2>
            <p className="mt-1 leading-relaxed">{p.intro}</p>
            <h2 className="mt-5 font-bold">注意事項</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
              <li>計算題只在淡黃色的作答區作答，每一格都要用公式；直接輸入數值不給分。</li>
              {built.items.some((it) => it.kind === 'format' || it.kind === 'sort') && <li>格式題與排序題不用公式：用上方工具列的「數值格式」「自訂排序」，或按右鍵選「儲存格格式…」「排序…」。排序時要選取整個表格，只排一欄會讓資料錯位。</li>}
              <li>題目指定的函數一定要用到；需要往下複製的公式，請注意絕對參照（$）。</li>
              <li>按下「開始作答」後開始計時，時間到自動交卷。</li>
            </ul>
            <h2 className="mt-5 font-bold">操作方式（和 Excel 相同）</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
              <li>點選作答格，直接輸入 <code>=SUM(B3:E3)</code> 這類公式，按 Enter 確定；也可以按公式列左邊的 <b>fx</b> 選函數。</li>
              <li>輸入公式時，用滑鼠點選或拖曳儲存格，會自動填入參照；游標停在參照上按 <b>F4</b> 加上 $（絕對參照）。</li>
              <li>複製公式：拖曳選取框右下角的藍色小方塊，或選取範圍後按 <b>Ctrl+D</b>（向下填滿）；Ctrl+C／Ctrl+V 也可以。</li>
              <li>按<b>右鍵</b>有剪下、複製、貼上、填滿、清除；<b>Ctrl+Z</b> 復原；連點兩下或 F2 修改已輸入的公式。</li>
            </ul>
            <div className="mt-6 flex justify-end">
              <button type="button" className="btn btn-primary btn-lg" onClick={start}><IconPlayerPlay size={20} />開始作答</button>
            </div>
          </div>
        </main>
      ) : (
        <main className="grid min-h-0 flex-1 grid-cols-[24rem_minmax(0,1fr)] gap-4 p-4">
          <aside className="panel thin-scroll min-h-0 overflow-auto">
            {phase === 'done' && results ? (
              <div className="border-b-2 border-line p-5">
                <p className="text-sm text-muted">得分</p>
                <p className="score-pill text-5xl">{total}<span className="text-lg text-muted">／100</span></p>
                <p className="mt-1 text-sm text-muted">用時 {Math.floor(used / 60)} 分 {used % 60} 秒・綠色是正確、紅色是錯誤的儲存格</p>
              </div>
            ) : (
              <div className="border-b-2 border-line p-5">
                <p className="text-[0.9375rem] leading-relaxed">{p.intro}</p>
              </div>
            )}
            <ol>
              {(results ?? built.items.map((item) => ({ item, score: -1, cells: [], notes: [] }) as ItemResult)).map((r) => (
                <li key={r.item.no} className="border-b-2 border-line p-5 last:border-b-0">
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-primary tabular-nums">{r.item.no}.</span>
                    <p className="min-w-0 flex-1 text-[0.9375rem] leading-relaxed">{r.item.text}</p>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${r.score < 0 ? 'text-muted' : r.score === r.item.points ? 'text-success' : 'text-error'}`}>
                      {r.score < 0 ? `${r.item.points} 分` : `${r.score}／${r.item.points}`}
                    </span>
                  </div>
                  {phase === 'run' && answered(r.item, sheet.current, fmt) && <p className="mt-1 flex items-center gap-1 pl-5 text-xs text-success"><IconCheck size={14} />已作答</p>}
                  {phase === 'done' && (
                    <div className="mt-2 pl-5">
                      {r.notes.map((n) => <p key={n} className="flex items-start gap-1.5 text-sm text-error"><IconAlertTriangle size={16} className="mt-0.5 shrink-0" />{n}</p>)}
                      <ResultDetail r={r} />
                      {r.item.tip && <p className="mt-2 rounded-field border-2 border-line bg-base-200 px-3 py-2 text-sm leading-relaxed"><span className="font-semibold">實務提示：</span>{r.item.tip}</p>}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {phase === 'done' && <div className="p-5 pt-0"><Link to="/worksim" className="btn btn-sm bg-base-100">回試題列表</Link></div>}
          </aside>
          <section className="min-h-0">
            <Spreadsheet
              key={seed}
              sheet={sheet.current}
              rev={rev}
              onChange={() => setRev((x) => x + 1)}
              widths={built.widths}
              locked={built.locked}
              answer={built.answer}
              fmt={fmt}
              onFormat={(cells, f) => setFmt((m) => { const n = { ...m }; for (const a of cells) n[a] = f; return n; })}
              bold={built.bold}
              marks={marks}
              readOnly={phase === 'done'}
            />
          </section>
        </main>
      )}

      <ConfirmDialog open={ask === 'submit'} title="確定要交卷嗎？" confirmText="交卷" onConfirm={submit} onCancel={() => setAsk(null)}>
        {(() => { const n = built.items.filter((it) => it.kind !== 'sort' && !answered(it, sheet.current, fmt)).length; return n ? `還有 ${n} 題沒有完成。交卷後就不能再修改。` : '交卷後就不能再修改。'; })()}
      </ConfirmDialog>
      <ConfirmDialog open={ask === 'exit'} title="要離開這份試題嗎？" confirmText="離開" danger onConfirm={() => navigate('/worksim')} onCancel={() => setAsk(null)}>
        離開後這次的作答不會保留，也不會計分。
      </ConfirmDialog>
    </div>
  );
}

/** 交卷後每一題：你的公式和參考公式 */
function ResultDetail({ r }: { r: ItemResult }) {
  if (r.item.kind === 'sort') return null;
  if (r.item.kind === 'format') {
    const bad = r.cells.find((c) => !c.ok);
    const ok = r.cells.length - r.cells.filter((c) => !c.ok).length;
    return (
      <div className="mt-1.5 space-y-1 text-sm">
        <p className="text-muted">{ok}／{r.cells.length} 格正確</p>
        {bad && <p><span className="text-muted">{bad.a} 你的格式：</span>{bad.raw}<span className="text-muted">，應為：</span>{bad.ref}</p>}
      </div>
    );
  }
  const first = r.cells.find((c) => !c.ok) ?? r.cells[0];
  const ok = r.cells.filter((c) => c.ok).length;
  return (
    <div className="mt-1.5 space-y-1 text-sm">
      {r.cells.length > 1 && <p className="text-muted">{ok}／{r.cells.length} 格正確</p>}
      <p className="flex items-start gap-1.5">
        {first.ok ? <IconCircleCheckFilled size={16} className="mt-0.5 shrink-0 text-success" /> : <IconCircleXFilled size={16} className="mt-0.5 shrink-0 text-error" />}
        <span className="min-w-0"><span className="text-muted">{first.a} 你的：</span><code className="break-all">{first.raw || '（空白）'}</code>{first.raw && !first.ok && <span className="text-muted">（得 {display(first.got)}，應為 {display(first.want)}）</span>}</span>
      </p>
      <p className="pl-[1.375rem]"><span className="text-muted">{first.a} 參考：</span><code className="break-all">{first.ref}</code></p>
    </div>
  );
}
