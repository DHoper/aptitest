import { useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { IconArrowRight } from '@tabler/icons-react';
import { LEVEL_NAME, type Level } from '../../engine/core';
import { QuestionView } from '../../question/QuestionView';
import { NotFoundPage } from '../../shell/pages';
import { createPractice, mmss, saveHistory, score, setCurrent, type Session } from './session';
import { Crumbs } from '../../ui/layout';
import { RunnerLayout, SideBlock, StudyPhase, useNow } from './Runner';

export function PracticePage() {
  const { section = '', level = '' } = useParams();
  const lv = Number(level) as Level;
  if (![1, 2, 3].includes(lv)) return <NotFoundPage />;
  return <Practice key={`${section}-${lv}`} sectionKey={section} level={lv} />;
}

const isRightNow = (a: number | null, ans: number, revealed: boolean) => revealed && a === ans;

function Practice({ sectionKey, level }: { sectionKey: string; level: Level }) {
  const navigate = useNavigate();
  const [session] = useState<Session | null>(() => createPractice(sectionKey, level));
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [qi, setQi] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [studied, setStudied] = useState<Set<number>>(new Set());
  const [startAt] = useState(() => Date.now());
  const [qStart, setQStart] = useState(() => Date.now());
  const now = useNow();
  if (!session) return <NotFoundPage />;

  const run = session.sections[0];
  const def = run.def;
  const q = run.questions[qi];
  const pace = Math.round((def.minutes * 60) / def.count); // 正式測驗平均每題秒數
  const last = qi === run.questions.length - 1;
  const needStudy = !!q.study && !studied.has(qi);
  const selected = run.answers[qi];

  const finish = () => {
    run.seconds = (Date.now() - startAt) / 1000;
    session.finishedAt = Date.now();
    setCurrent(session);
    saveHistory(score(session));
    navigate('/tests/result', { replace: true });
  };
  const next = () => {
    if (last) return finish();
    setQi(qi + 1);
    setRevealed(false);
    setQStart(Date.now());
    window.scrollTo(0, 0);
  };
  const qSec = (now - qStart) / 1000;

  // 選了就直接對答案：答對自動進下一題，答錯停下來看解析
  const answer = (i: number) => { run.answers[qi] = i; setRevealed(true); rerender(); };
  const live = useRef({ next, answer, revealed, needStudy, n: q.options.length });
  live.current = { next, answer, revealed, needStudy, n: q.options.length };
  useEffect(() => {
    if (!isRightNow(run.answers[qi], q.answer, revealed)) return;
    const t = window.setTimeout(() => live.current.next(), def.autoAdvance ? 1200 : 2200);
    return () => window.clearTimeout(t);
  }, [revealed, qi]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = live.current;
      if (c.needStudy || e.metaKey || e.ctrlKey || e.altKey) return;
      if (c.revealed) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); c.next(); } return; }
      const k = e.key.toLowerCase();
      const idx = '1234567'.indexOf(k) >= 0 ? '1234567'.indexOf(k) : 'abcdefg'.indexOf(k);
      if (idx >= 0 && idx < c.n) c.answer(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const done = run.answers.slice(0, qi + (revealed ? 1 : 0));
  const correct = done.filter((a, i) => a === run.questions[i].answer).length;
  const title = `${def.name}練習・${LEVEL_NAME[level]}`;
  const slow = qSec > pace && !revealed;
  const isRight = revealed && selected === q.answer;
  // 答對後自動換題的等待時間：知覺速度題很短，其他題留時間看一眼解析
  const autoMs = def.autoAdvance ? 1200 : 2200;
  const actionBtn = revealed ? (
    <button className="btn btn-primary relative min-w-32 overflow-hidden" onClick={next}>
      {last ? '看練習結果' : '下一題'}<IconArrowRight size={18} />
      {isRight && <span className="auto-bar" style={{ animationDuration: `${autoMs}ms` }} aria-hidden />}
    </button>
  ) : (
    <span className="hidden text-sm text-muted lg:inline">可使用鍵盤 1–{q.options.length} 作答</span>
  );

  return (
    <>
    <Crumbs items={[{ label: '職能測驗', to: '/tests?tab=practice' }, { label: def.name, to: `/tests/${def.key}` }, { label: `練習・${LEVEL_NAME[level]}` }]} />
    <RunnerLayout
      bar={
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{title}</p>
              <p className="text-sm text-muted tabular-nums">第 {qi + 1} 題／共 {run.questions.length} 題</p>
            </div>
            <div className="text-right text-sm tabular-nums">
              <p><span className="text-muted">已用時間</span> <b>{mmss((now - startAt) / 1000)}</b></p>
              <p className={slow ? 'text-warning-content' : 'text-muted'}>本題 {Math.floor(qSec)} 秒・正式測驗約 {pace} 秒／題</p>
            </div>
          </div>
          <progress className="progress progress-primary mt-3 h-1.5 w-full" value={qi + (revealed ? 1 : 0)} max={run.questions.length} aria-hidden />
        </>
      }
      side={
        <>
          <div>
            <p className="text-xs font-semibold text-muted">練習模式・不限時</p>
            <p className="text-lg font-bold">{title}</p>
          </div>
          <SideBlock label={`第 ${qi + 1} 題／共 ${run.questions.length} 題`}>
            <progress className="progress progress-primary h-1.5 w-full" value={qi + (revealed ? 1 : 0)} max={run.questions.length} aria-hidden />
          </SideBlock>
          <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums">
            <div className="rounded-field bg-base-200 px-3 py-2">
              <dt className="text-xs text-muted">已用時間</dt>
              <dd className="text-lg font-bold">{mmss((now - startAt) / 1000)}</dd>
            </div>
            <div className={`rounded-field px-3 py-2 ${slow ? 'bg-warning/30' : 'bg-base-200'}`}>
              <dt className="text-xs text-muted">本題</dt>
              <dd className="text-lg font-bold">{Math.floor(qSec)} 秒</dd>
            </div>
          </dl>
          <p className="-mt-1 text-xs text-muted">正式測驗平均每題約 {pace} 秒。</p>
          <SideBlock label={`目前答對 ${correct}／${done.length} 題`}>
            <div className="flex flex-wrap gap-1.5">
              {run.questions.map((qq, i) => {
                const st = i < done.length ? (run.answers[i] === qq.answer ? 'bg-success border-success' : 'bg-error border-error') : i === qi ? 'border-ink' : 'border-line';
                return <span key={i} className={`size-3.5 rounded-full border-2 ${st}`} />;
              })}
            </div>
          </SideBlock>
          <div className="mt-auto border-t-2 border-line pt-4">
            <button className="btn btn-sm w-full bg-base-100" onClick={finish}>結束練習</button>
          </div>
        </>
      }
    >
      <div className="card-line p-5 md:p-8 lg:p-7 2xl:p-9">
        {needStudy ? (
          <StudyPhase key={qi} q={q} allowSkip onDone={() => { setStudied((s) => new Set(s).add(qi)); setQStart(Date.now()); }} />
        ) : (
          <QuestionView
            key={qi}
            q={q}
            selected={selected}
            onSelect={revealed ? undefined : answer}
            reveal={revealed}
            hideStudy
          />
        )}
      </div>

      {!needStudy && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 lg:justify-end lg:gap-5">
          <button className="btn btn-sm btn-ghost lg:hidden" onClick={finish}>結束練習</button>
          {revealed && (
            <p className={`order-last w-full text-center font-semibold lg:order-none lg:w-auto ${selected === q.answer ? 'text-success' : 'text-error'}`} role="status">
              {selected === q.answer ? '答對' : '答錯，請參考解析'}
            </p>
          )}
          {actionBtn}
        </div>
      )}
    </RunnerLayout>
    </>
  );
}
