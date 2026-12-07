import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { IconArrowLeft, IconArrowRight, IconClock, IconLayoutGrid, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { QuestionView } from '../../question/QuestionView';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { createMock, saveHistory, score, setCurrent, type Session } from './session';
import { ConfirmDialog, FlagButton, FocusLayout, QuestionGrid, Sheet, SideBlock, StudyPhase, TimerBadge, useCountdown } from './Runner';
import { SECTION_ICONS } from './sectionIcons';
import { NotFoundPage } from '../../shell/pages';
import { Meta, MetaRow, ProgressBar } from '../../ui/layout';

type Phase = 'intro' | 'run';

export function MockPage() {
  const { target = '' } = useParams();
  const [params] = useSearchParams();
  if (!(target in TARGETS)) return <NotFoundPage />;
  return <Mock target={target as TargetKey} exam={params.get('exam') ?? undefined} only={params.get('only')?.split(',').filter(Boolean)} />;
}

function Mock({ target, exam, only }: { target: TargetKey; exam?: string; only?: string[] }) {
  const navigate = useNavigate();
  const [session] = useState<Session>(() => createMock(target, exam, only));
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
  const go = (i: number) => { setQi(Math.max(0, Math.min(run.questions.length - 1, i))); setShowGrid(false); window.scrollTo(0, 0); };
  const unanswered = run.answers.filter((a) => a === null).length;

  const exit = () => navigate('/tests/mock');
  const examName = session.label;

  // ---------- 分測驗說明 ----------
  if (phase === 'intro') {
    return (
      <FocusLayout
        onExit={exit}
        exitLabel="離開模擬考"
        title={examName}
        sub={`第 ${sec + 1} 項，共 ${session.sections.length} 項`}
        progress={sec / session.sections.length}
        side={<><p className="text-sm font-semibold text-muted">考試項目</p><Outline session={session} current={sec} /></>}
        bottom={
          <>
            <p className="hidden flex-1 text-sm text-muted sm:block">準備好後開始，計時立即開始。</p>
            <button className="btn btn-primary btn-lg flex-1 sm:flex-none sm:min-w-56" onClick={start}>
              <IconPlayerPlay size={20} />開始{def.name}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="lg:hidden"><Steps session={session} current={sec} /></div>
          {notice && <div role="status" className="alert border-2 border-warning bg-warning/20">{notice}</div>}
          <section className="panel enter p-5 md:p-7">
            <div className="flex items-center gap-4">
              <img src={SECTION_ICONS[def.key]} alt="" className="size-16 shrink-0 md:size-20" />
              <div className="min-w-0">
                <h1 className="text-2xl font-bold md:text-3xl">{def.name}</h1>
                <MetaRow className="mt-1.5 text-muted">
                  <Meta icon={IconListNumbers}>{def.count} 題</Meta>
                  <Meta icon={IconClock}>{def.minutes} 分鐘</Meta>
                </MetaRow>
              </div>
            </div>
            <p className="lead mt-5">{def.summary}</p>
            <ul className="well mt-4 list-disc space-y-1 pl-9 text-[0.9375rem] leading-relaxed">
              <li>開始後立即計時，時間到自動交卷並進入下一項。</li>
              {def.autoAdvance && <li>選擇答案後自動進入下一題。不需全部作答完畢，以正確與速度為主。</li>}
              {def.noBack && <li>每題先顯示記憶內容，時間到後遮蓋再作答。作答後無法返回。</li>}
              {!def.noBack && !def.autoAdvance && <li>可標記不確定的題目，交卷前返回檢查。</li>}
              <li>答錯不倒扣。</li>
            </ul>
          </section>
        </div>
        <LeaveDialog blocker={blocker} />
      </FocusLayout>
    );
  }

  // ---------- 作答中 ----------
  const needStudy = !!q.study && !studied.has(qi);
  const answeredCount = run.questions.length - unanswered;
  const flagToggle = () => { run.flags[qi] = !run.flags[qi]; rerender(); };
  const isLastQ = qi === run.questions.length - 1;
  const grid = <QuestionGrid dense count={run.questions.length} current={qi} answered={run.answers.map((a) => a !== null)} flags={run.flags} onJump={go} />;

  return (
    <FocusLayout
      onExit={exit}
      exitLabel="離開模擬考"
      title={`${def.name}・第 ${sec + 1}／${session.sections.length} 項`}
      sub={`第 ${qi + 1} 題／共 ${run.questions.length} 題・已作答 ${answeredCount} 題`}
      progress={answeredCount / run.questions.length}
      right={
        <>
          <TimerBadge seconds={left} label="剩餘" />
          <button className="btn btn-sm bg-base-100 lg:hidden" onClick={() => setConfirmSubmit(true)}>交卷</button>
        </>
      }
      side={
        <>
          <SideBlock label={`已作答 ${answeredCount}／${run.questions.length} 題`}>
            <ProgressBar value={answeredCount} max={run.questions.length} />
          </SideBlock>
          {!def.noBack && <SideBlock label="題號（點選跳題）">{grid}</SideBlock>}
          {run.flags.some(Boolean) && <p className="text-sm text-muted">已標記 {run.flags.filter(Boolean).length} 題</p>}
          <button className="btn w-full bg-base-100" onClick={() => setConfirmSubmit(true)}>{isLastSection ? '全部交卷' : '交出這一項'}</button>
        </>
      }
      bottom={needStudy ? undefined : (
        <>
          {!def.noBack && (
            <button className="btn bg-base-100" disabled={qi === 0} onClick={() => go(qi - 1)} aria-label="上一題"><IconArrowLeft size={18} /><span className="hidden sm:inline">上一題</span></button>
          )}
          {!def.noBack && !def.autoAdvance && <FlagButton on={run.flags[qi]} onToggle={flagToggle} />}
          {!def.noBack && (
            <button className="btn bg-base-100 lg:hidden" onClick={() => setShowGrid(true)} aria-haspopup="dialog"><IconLayoutGrid size={18} /><span className="hidden sm:inline">題號</span></button>
          )}
          <span className="flex-1 text-center text-sm text-muted">{def.noBack && run.answers[qi] === null ? '請先作答' : ''}</span>
          {isLastQ ? (
            <button className="btn btn-primary min-w-28" onClick={() => setConfirmSubmit(true)}>{isLastSection ? '交卷' : '交卷，下一項'}</button>
          ) : (
            <button className="btn btn-primary min-w-28" disabled={def.noBack && run.answers[qi] === null} onClick={() => go(qi + 1)}>下一題<IconArrowRight size={18} /></button>
          )}
        </>
      )}
    >
      <section className="panel p-5 md:p-7">
        {needStudy ? (
          <StudyPhase key={`${sec}-${qi}`} q={q} onDone={() => setStudied((s) => new Set(s).add(qi))} />
        ) : (
          <QuestionView key={`${sec}-${qi}`} q={q} selected={run.answers[qi]} onSelect={def.noBack && run.answers[qi] !== null ? undefined : choose} hideStudy />
        )}
      </section>

      <Sheet open={showGrid} title="題號" onClose={() => setShowGrid(false)}>
        {grid}
        <p className="mt-3 text-sm text-muted">藍色為已作答，旗子為已標記。</p>
        <button className="btn mt-4 w-full bg-base-100" onClick={() => { setShowGrid(false); setConfirmSubmit(true); }}>{isLastSection ? '全部交卷' : '交出這一項'}</button>
      </Sheet>

      <ConfirmDialog
        open={confirmSubmit}
        title={isLastSection ? '交卷並看結果？' : `交出「${def.name}」？`}
        confirmText={isLastSection ? '交卷' : '交卷，進入下一項'}
        onConfirm={() => finishSection(false)}
        onCancel={() => setConfirmSubmit(false)}
      >
        {unanswered > 0 ? `尚有 ${unanswered} 題未作答。` : '所有題目均已作答。'}
        {run.flags.some(Boolean) && ` ${run.flags.filter(Boolean).length} 題已標記。`}
        交卷後無法修改本項答案。
      </ConfirmDialog>
      <LeaveDialog blocker={blocker} />
    </FocusLayout>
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
      離開後本次模擬考不會保留。
    </ConfirmDialog>
  );
}

