import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { IconArrowLeft, IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { QuestionView } from '../../question/QuestionView';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { createMock, saveHistory, score, setCurrent, type Session } from './session';
import { ConfirmDialog, FlagButton, QuestionGrid, RunnerLayout, SideBlock, StudyPhase, TimerBadge, useCountdown } from './Runner';
import { SECTION_ICONS } from './sectionIcons';
import { NotFoundPage } from '../../shell/pages';

type Phase = 'intro' | 'run';

export function MockPage() {
  const { target = '' } = useParams();
  const [params] = useSearchParams();
  if (!(target in TARGETS)) return <NotFoundPage />;
  return <Mock target={target as TargetKey} withJudgment={params.get('judgment') === '1'} />;
}

function Mock({ target, withJudgment }: { target: TargetKey; withJudgment: boolean }) {
  const navigate = useNavigate();
  const [session] = useState<Session>(() => createMock(target, withJudgment));
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [sec, setSec] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [qi, setQi] = useState(0);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [startAt, setStartAt] = useState(0);
  const [studied, setStudied] = useState<Set<number>>(new Set());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [notice, setNotice] = useState('');
  const finished = useRef(false);

  const run = session.sections[sec];
  const def = run.def;
  const q = run.questions[qi];
  const isLastSection = sec === session.sections.length - 1;

  // 作答中離開頁面要確認
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !finished.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (!finished.current) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const finishSection = useCallback((timedOut: boolean) => {
    run.seconds = Math.min(def.minutes * 60, (Date.now() - startAt) / 1000);
    run.timedOut = timedOut;
    setConfirmSubmit(false);
    setEndAt(null);
    if (isLastSection) {
      finished.current = true;
      session.finishedAt = Date.now();
      setCurrent(session);
      saveHistory(score(session));
      navigate('/tests/result', { replace: true });
      return;
    }
    setNotice(timedOut ? `「${def.name}」時間到，已自動交卷。` : '');
    setSec((s) => s + 1);
    setQi(0);
    setStudied(new Set());
    setPhase('intro');
    window.scrollTo(0, 0);
  }, [run, def, startAt, isLastSection, session, navigate]);

  const left = useCountdown(phase === 'run' ? endAt : null, useCallback(() => finishSection(true), [finishSection]));

  const start = () => {
    setStartAt(Date.now());
    setEndAt(Date.now() + def.minutes * 60 * 1000);
    setPhase('run');
    setNotice('');
    window.scrollTo(0, 0);
  };

  const choose = (i: number) => {
    run.answers[qi] = i;
    rerender();
    if (def.autoAdvance && qi < run.questions.length - 1) window.setTimeout(() => setQi((x) => x + 1), 120);
  };
  const go = (i: number) => { setQi(Math.max(0, Math.min(run.questions.length - 1, i))); setShowGrid(false); };
  const unanswered = useMemo(() => run.answers.filter((a) => a === null).length, [run.answers, qi, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- 分測驗說明 ----------
  if (phase === 'intro') {
    return (
      <div className="mx-auto max-w-3xl lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8 2xl:max-w-6xl 2xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-6">
          <div className="lg:hidden"><Steps session={session} current={sec} /></div>
          {notice && <div role="status" className="alert border-2 border-warning bg-warning/20">{notice}</div>}
          <div className="card-line p-6 md:p-8 2xl:p-10">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <img src={SECTION_ICONS[def.key]} alt="" className="size-20 shrink-0 lg:size-16 2xl:size-20" />
              <div>
                <p className="text-sm font-semibold text-muted">第 {sec + 1} 項，共 {session.sections.length} 項</p>
                <h1 className="font-serif text-2xl font-bold md:text-3xl lg:text-2xl 2xl:text-3xl">{def.name}</h1>
                <div className="mt-2 flex flex-wrap gap-4 text-sm font-medium">
                  <span className="inline-flex items-center gap-1.5"><IconListNumbers size={18} />{def.count} 題</span>
                  <span className="inline-flex items-center gap-1.5"><IconClock size={18} />{def.minutes} 分鐘</span>
                </div>
              </div>
            </div>
            <ul className="lead mt-6 list-disc space-y-1.5 pl-5">
              <li>{def.summary}</li>
              <li>按下開始後立即計時，時間到會自動交卷並進入下一項。</li>
              {def.autoAdvance && <li>選完答案會直接跳到下一題。題數很多，不必全部做完，以又快又準為目標。</li>}
              {def.noBack && <li>每題會先顯示要記的內容幾秒鐘，接著遮住再作答。作答後不能回頭修改。</li>}
              {!def.noBack && !def.autoAdvance && <li>可以標記沒把握的題目，交卷前再回頭檢查。</li>}
              <li>答錯不倒扣，沒把握也建議作答。</li>
            </ul>
            <button className="btn btn-primary btn-lg mt-8 w-full sm:w-auto" onClick={start}>
              <IconPlayerPlay size={20} />開始{def.name}
            </button>
          </div>
        </div>
        <aside className="hidden rounded-box border-2 border-line bg-base-100 p-5 lg:block">
          <p className="mb-3 text-xs font-semibold text-muted">這次模擬考</p>
          <Outline session={session} current={sec} />
        </aside>
        <LeaveDialog blocker={blocker} />
      </div>
    );
  }

  // ---------- 作答中 ----------
  const needStudy = !!q.study && !studied.has(qi);
  const answeredCount = run.questions.length - unanswered;
  const flagToggle = () => { run.flags[qi] = !run.flags[qi]; rerender(); };
  const nextBtn = qi < run.questions.length - 1 ? (
    <button className="btn btn-primary" disabled={def.noBack && run.answers[qi] === null} onClick={() => go(qi + 1)}>下一題<IconArrowRight size={18} /></button>
  ) : (
    <button className="btn btn-primary" onClick={() => setConfirmSubmit(true)}>{isLastSection ? '交卷看結果' : '交卷，下一項'}</button>
  );

  return (
    <RunnerLayout
      bar={
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{def.name}</p>
              <p className="text-sm text-muted tabular-nums">第 {qi + 1} 題／共 {run.questions.length} 題</p>
            </div>
            <div className="flex items-center gap-2">
              <TimerBadge seconds={left} label="剩餘" />
              <button className="btn btn-sm bg-base-100" onClick={() => setConfirmSubmit(true)}>交卷</button>
            </div>
          </div>
          <progress className="progress progress-primary mt-3 h-1.5 w-full" value={qi + 1} max={run.questions.length} aria-hidden />
        </>
      }
      side={
        <>
          <div>
            <p className="text-xs font-semibold text-muted">第 {sec + 1} 項，共 {session.sections.length} 項</p>
            <p className="font-serif text-lg font-bold">{def.name}</p>
          </div>
          <TimerBadge seconds={left} label="剩餘時間" />
          <SideBlock label={`已作答 ${answeredCount}／${run.questions.length} 題`}>
            <progress className="progress progress-primary h-1.5 w-full" value={answeredCount} max={run.questions.length} aria-hidden />
          </SideBlock>
          {!def.noBack && (
            <SideBlock label="題號">
              <QuestionGrid dense count={run.questions.length} current={qi} answered={run.answers.map((a) => a !== null)} flags={run.flags} onJump={go} />
            </SideBlock>
          )}
          <div className="mt-auto flex flex-col gap-2 border-t-2 border-line pt-4">
            {!def.noBack && !def.autoAdvance && <FlagButton on={run.flags[qi]} onToggle={flagToggle} />}
            <button className="btn btn-sm bg-base-100" onClick={() => setConfirmSubmit(true)}>{isLastSection ? '全部交卷' : '交出這一項'}</button>
          </div>
        </>
      }
    >
      <div className="card-line p-5 md:p-8 lg:p-7 2xl:p-9">
        {needStudy ? (
          <StudyPhase key={`${sec}-${qi}`} q={q} onDone={() => setStudied((s) => new Set(s).add(qi))} />
        ) : (
          <QuestionView key={`${sec}-${qi}`} q={q} selected={run.answers[qi]} onSelect={def.noBack && run.answers[qi] !== null ? undefined : choose} hideStudy />
        )}
      </div>

      {!needStudy && (
        <>
          <div className="mt-5 space-y-3">
            {!def.noBack && (
              <div className="flex justify-center gap-2 lg:hidden">
                {!def.autoAdvance && <FlagButton on={run.flags[qi]} onToggle={flagToggle} />}
                <button className="btn btn-sm bg-base-100" onClick={() => setShowGrid((v) => !v)} aria-expanded={showGrid}>題號總覽</button>
              </div>
            )}
            {/* 手機、平板兩欄並排；筆電以上左右分開，中間顯示題號 */}
            <div className="grid grid-cols-2 gap-3 lg:flex lg:items-center lg:justify-between [&>.btn]:lg:min-w-32">
              {def.noBack ? <span /> : (
                <button className="btn bg-base-100" disabled={qi === 0} onClick={() => go(qi - 1)}><IconArrowLeft size={18} />上一題</button>
              )}
              <span className="hidden text-sm text-muted tabular-nums lg:inline">第 {qi + 1} 題／共 {run.questions.length} 題</span>
              {nextBtn}
            </div>
          </div>
        </>
      )}
      {def.noBack && !needStudy && run.answers[qi] === null && <p className="mt-3 text-center text-sm text-muted">選好答案才能進入下一題。</p>}

      {showGrid && !def.noBack && (
        <div className="card-line mt-5 p-5 lg:hidden">
          <QuestionGrid count={run.questions.length} current={qi} answered={run.answers.map((a) => a !== null)} flags={run.flags} onJump={go} />
        </div>
      )}

      <ConfirmDialog
        open={confirmSubmit}
        title={isLastSection ? '交卷並看結果？' : `交出「${def.name}」？`}
        confirmText={isLastSection ? '交卷' : '交卷，進入下一項'}
        onConfirm={() => finishSection(false)}
        onCancel={() => setConfirmSubmit(false)}
      >
        {unanswered > 0 ? `還有 ${unanswered} 題沒作答。` : '所有題目都作答了。'}
        {run.flags.some(Boolean) && ` 有 ${run.flags.filter(Boolean).length} 題標記了沒把握。`}
        交卷後不能再修改這一項的答案。
      </ConfirmDialog>
      <LeaveDialog blocker={blocker} />
    </RunnerLayout>
  );
}

/** 筆電以上的側欄：整場模擬考的各項與時間 */
function Outline({ session, current }: { session: Session; current: number }) {
  return (
    <ol className="space-y-1">
      {session.sections.map((r, i) => (
        <li key={r.def.key} className={`flex items-center gap-3 rounded-field px-2 py-1.5 ${i === current ? 'bg-base-200 font-semibold' : i < current ? 'text-muted' : ''}`}>
          <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs tabular-nums ${i < current ? 'border-primary bg-primary text-white' : i === current ? 'border-ink bg-ink text-white' : 'border-line'}`}>{i + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm">{r.def.name}</span>
          <span className="text-xs text-muted tabular-nums">{r.def.minutes} 分</span>
        </li>
      ))}
    </ol>
  );
}

function Steps({ session, current }: { session: Session; current: number }) {
  return (
    <ol className="flex gap-1.5" aria-label="測驗進度">
      {session.sections.map((r, i) => (
        <li key={r.def.key} className="flex-1">
          <div className={`h-2 rounded-full ${i < current ? 'bg-primary' : i === current ? 'bg-ink' : 'bg-line'}`} />
          <p className={`mt-1.5 hidden text-xs sm:block ${i === current ? 'font-bold' : 'text-muted'}`}>{r.def.name}</p>
        </li>
      ))}
    </ol>
  );
}

function LeaveDialog({ blocker }: { blocker: ReturnType<typeof useBlocker> }) {
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="要離開模擬考嗎？"
      confirmText="離開"
      cancelText="繼續作答"
      danger
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    >
      離開後這次模擬考不會保留，下次要重新開始。
    </ConfirmDialog>
  );
}

