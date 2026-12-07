import { useReducer, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { IconArrowRight, IconCheck } from '@tabler/icons-react';
import { LEVEL_NAME, type Level } from '../../engine/core';
import { QuestionView } from '../../question/QuestionView';
import { NotFoundPage } from '../../shell/pages';
import { createPractice, mmss, saveHistory, score, setCurrent, type Session } from './session';
import { RunnerLayout, SideBlock, StudyPhase, useNow } from './Runner';

export function PracticePage() {
  const { section = '', level = '' } = useParams();
  const lv = Number(level) as Level;
  if (![1, 2, 3].includes(lv)) return <NotFoundPage />;
  return <Practice key={`${section}-${lv}`} sectionKey={section} level={lv} />;
}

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

  const done = run.answers.slice(0, qi + (revealed ? 1 : 0));
  const correct = done.filter((a, i) => a === run.questions[i].answer).length;
  const title = `${def.name}練習・${LEVEL_NAME[level]}`;
  const slow = qSec > pace && !revealed;
  const actionBtn = !revealed ? (
    <button className="btn btn-primary min-w-32" disabled={selected === null} onClick={() => setRevealed(true)}>
      <IconCheck size={18} />確認答案
    </button>
  ) : (
    <button className="btn btn-primary min-w-32" onClick={next}>
      {last ? '看練習結果' : '下一題'}<IconArrowRight size={18} />
    </button>
  );

  return (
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
              <p className={slow ? 'text-warning-content' : 'text-muted'}>這題 {Math.floor(qSec)} 秒・正式考試約 {pace} 秒一題</p>
            </div>
          </div>
          <progress className="progress progress-primary mt-3 h-1.5 w-full" value={qi + (revealed ? 1 : 0)} max={run.questions.length} aria-hidden />
        </>
      }
      side={
        <>
          <div>
            <p className="text-xs font-semibold text-muted">練習・不計時</p>
            <p className="font-serif text-lg font-bold">{title}</p>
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
              <dt className="text-xs text-muted">這一題</dt>
              <dd className="text-lg font-bold">{Math.floor(qSec)} 秒</dd>
            </div>
          </dl>
          <p className="-mt-1 text-xs text-muted">正式考試平均約 {pace} 秒一題。</p>
          <SideBlock label={`目前答對 ${correct}／${done.length} 題`}>
            <div className="flex flex-wrap gap-1.5">
              {run.questions.map((qq, i) => {
                const st = i < done.length ? (run.answers[i] === qq.answer ? 'bg-success border-success' : 'bg-error border-error') : i === qi ? 'border-ink' : 'border-line';
                return <span key={i} className={`size-3.5 rounded-full border-2 ${st}`} />;
              })}
            </div>
          </SideBlock>
          <div className="mt-auto border-t-2 border-line pt-4">
            <button className="btn btn-sm w-full bg-base-100" onClick={finish}>結束練習，看結果</button>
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
            onSelect={revealed ? undefined : (i) => { run.answers[qi] = i; rerender(); }}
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
              {selected === q.answer ? '答對了' : '這題答錯了，看一下上面的解析'}
            </p>
          )}
          {actionBtn}
        </div>
      )}
    </RunnerLayout>
  );
}
