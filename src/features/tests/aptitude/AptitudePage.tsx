import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { IconAlertTriangle, IconCircleCheck, IconClock, IconListNumbers, IconPlayerPlay, IconRefresh } from '@tabler/icons-react';
import { Meta, MetaRow, ProgressBar } from '../../../ui/layout';
import { Page, Panel } from '../../../ui/page';
import { ConfirmDialog, FocusLayout, useNow } from '../Runner';
import { mmss } from '../session';
import aptitudeScene from '../../../assets/scenes/aptitude.webp';
import { DIMS, SCALE, SUGGESTED_MINUTES } from './bank';
import { AptitudeTabs } from './AptitudeTabs';
import { buildOrder, flagsOf, levelOf, loadAptitude, saveAptitude, score, type Answers, type AptitudeResult } from './scoring';

type Phase = 'intro' | 'run' | 'done';

export function AptitudePage() {
  const [phase, setPhase] = useState<Phase>(() => (loadAptitude() ? 'done' : 'intro'));
  const [result, setResult] = useState<AptitudeResult | null>(loadAptitude);
  const [runKey, setRunKey] = useState(0);
  const begin = () => { setRunKey((k) => k + 1); setPhase('run'); window.scrollTo(0, 0); };

  if (phase === 'run') {
    return <Run key={runKey} onExit={() => { setPhase(result ? 'done' : 'intro'); window.scrollTo(0, 0); }} onDone={(r) => { saveAptitude(r); setResult(r); setPhase('done'); window.scrollTo(0, 0); }} />;
  }
  const total = buildOrder(1).length;
  const cta = <button className="btn btn-primary" onClick={begin}>{result ? <><IconRefresh size={18} />重新作答</> : <><IconPlayerPlay size={18} />開始作答</>}</button>;
  return (
    <Page title="適性問卷" sub={`工作態度與個性傾向・${total} 題・約 ${SUGGESTED_MINUTES} 分鐘・不計分`} cta={cta}>
      <AptitudeTabs />
      {phase === 'done' && result ? <Report r={result} /> : <Intro total={total} onStart={begin} />}
    </Page>
  );
}

function Intro({ total, onStart }: { total: number; onStart: () => void }) {
  return (
    <Panel>
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <MetaRow className="text-muted">
            <Meta icon={IconListNumbers}>{total} 題</Meta>
            <Meta icon={IconClock}>約 {SUGGESTED_MINUTES} 分鐘</Meta>
          </MetaRow>
          <p className="lead mt-3">企業筆試中常見的項目，用於了解應徵者的工作態度與個性傾向。結果會整理成七個面向，並提醒作答方式是否會被判定為不可信。</p>
          <ul className="well mt-4 list-disc space-y-1 pl-9 text-[0.9375rem] leading-relaxed">
            <li>每題為一句敘述，依符合程度作答，沒有標準答案。</li>
            <li>作答後自動進入下一題，無法返回修改。</li>
            <li>建議在 {SUGGESTED_MINUTES} 分鐘內完成。</li>
          </ul>
          <button className="btn btn-primary btn-lg mt-6 hidden lg:inline-flex" onClick={onStart}><IconPlayerPlay size={20} />開始作答</button>
        </div>
        <img src={aptitudeScene} alt="" className="mx-auto hidden h-44 md:block" />
      </div>
    </Panel>
  );
}

function Run({ onDone, onExit }: { onDone: (r: AptitudeResult) => void; onExit: () => void }) {
  const [order] = useState(() => buildOrder(Math.floor(Math.random() * 2 ** 31)));
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [start] = useState(() => Date.now());
  const [leaving, setLeaving] = useState(false);
  const finished = useRef(false);
  const now = useNow();
  const item = order[i];

  const blocker = useBlocker(({ currentLocation, nextLocation }) => !finished.current && currentLocation.pathname !== nextLocation.pathname);

  const choose = (v: number) => {
    if (picked !== null) return;
    setPicked(v);
    const next = { ...answers, [item.id]: v };
    setAnswers(next);
    window.setTimeout(() => {
      if (i === order.length - 1) { finished.current = true; onDone(score(next, (Date.now() - start) / 1000)); return; }
      setI(i + 1);
      setPicked(null);
    }, 260);
  };
  const live = useRef(choose);
  live.current = choose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 5 && !e.metaKey && !e.ctrlKey) live.current(n); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const elapsed = (now - start) / 1000;
  const over = elapsed > SUGGESTED_MINUTES * 60;
  return (
    <FocusLayout
      onExit={() => setLeaving(true)}
      exitLabel="離開適性問卷"
      title="適性問卷"
      sub={`第 ${i + 1} 題／共 ${order.length} 題`}
      progress={i / order.length}
      right={<span className={`text-sm tabular-nums ${over ? 'font-semibold text-error' : 'text-muted'}`}>已用 {mmss(elapsed)}<span className="hidden sm:inline">（建議 {SUGGESTED_MINUTES} 分鐘）</span></span>}
    >
      <section key={item.id} className="panel enter p-5 md:p-8">
        <p className="text-sm font-semibold text-muted">請選擇符合程度</p>
        <p className="mt-3 min-h-[3.5em] text-xl leading-relaxed font-bold md:text-2xl">{item.text}</p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label="符合程度">
          {SCALE.map((label, k) => {
            const v = k + 1;
            return (
              <button key={label} role="radio" aria-checked={picked === v} className="opt likert" data-state={picked === v ? 'selected' : 'idle'} data-tone={v} onClick={() => choose(v)}>
                <span className="likert-dot" aria-hidden />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-5 hidden text-center text-sm text-muted lg:block">可使用鍵盤 1～5 作答</p>
      </section>
      <ConfirmDialog
        open={blocker.state === 'blocked' || leaving}
        title="要離開適性問卷嗎？"
        confirmText="離開"
        cancelText="繼續作答"
        danger
        onConfirm={() => { if (blocker.state === 'blocked') blocker.proceed?.(); else { finished.current = true; onExit(); } }}
        onCancel={() => { blocker.reset?.(); setLeaving(false); }}
      >
        離開後本次作答不會保留。
      </ConfirmDialog>
    </FocusLayout>
  );
}

function Report({ r }: { r: AptitudeResult }) {
  const flags = flagsOf(r);
  const warn = flags.filter((f) => f.tone === 'warn').length;
  return (
    <div className="grid gap-4 lg:gap-6">
      <Panel>
        <p className="text-sm font-semibold text-muted">
          上次作答・{new Date(r.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}・用時 {mmss(r.seconds)}
        </p>
        <p className="mt-1 text-2xl font-bold md:text-3xl">{warn ? `作答方式有 ${warn} 項需注意` : '作答方式無明顯問題'}</p>
        <p className="desc mt-2">適性問卷沒有對錯，企業依各面向的傾向與作答可信度進行評估。</p>
      </Panel>

      <Panel title="作答方式">
        <p className="desc -mt-1 mb-4 text-sm">企業的量表通常會檢查以下項目，作答被判定為不可信時，結果可能不被採用。</p>
        <ul className="grid gap-3 md:grid-cols-2">
          {flags.map((f) => (
            <li key={f.title} className={`flex gap-3 rounded-box border-2 p-4 ${f.tone === 'ok' ? 'border-success/40 bg-success/5' : 'border-warning bg-warning/15'}`}>
              {f.tone === 'ok'
                ? <IconCircleCheck size={22} className="mt-0.5 shrink-0 text-success" />
                : <IconAlertTriangle size={22} className="mt-0.5 shrink-0 text-warning-content" />}
              <div>
                <p className="font-semibold">{f.title}</p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/75">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="各面向的傾向">
        <p className="desc -mt-1 mb-4 text-sm">分數 0～100，由同意程度換算，高低沒有好壞之分，重點在於是否符合職務需求。</p>
        <div className="grid gap-3 md:grid-cols-2">
          {DIMS.map((d) => {
            const s = r.dims.find((x) => x.key === d.key)!.score;
            const lv = levelOf(s);
            return (
              <article key={d.key} className="rounded-field border-2 border-line p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-bold">{d.name}</h3>
                  <span className="text-sm font-semibold tabular-nums">
                    <span className={lv === 'high' ? 'text-success' : lv === 'mid' ? 'text-primary' : 'text-error'}>{lv === 'high' ? '明顯' : lv === 'mid' ? '中等' : '較弱'}</span>
                    <span className="ml-2 text-muted">{s}</span>
                  </span>
                </div>
                <p className="text-sm text-muted">{d.what}</p>
                <ProgressBar className="mt-3" value={s} max={100} tone={lv === 'high' ? 'success' : lv === 'mid' ? 'primary' : 'error'} />
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink/80">{d[lv]}</p>
                <p className="mt-2 text-sm text-muted">面試常見追問：{d.ask}</p>
              </article>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
