import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker } from 'react-router';
import { IconAlertTriangle, IconCircleCheck, IconClock, IconListNumbers, IconPlayerPlay, IconRefresh } from '@tabler/icons-react';
import { Crumbs, Meta, MetaRow, ProgressBar, SectionHead } from '../../../ui/layout';
import { ConfirmDialog, useNow } from '../Runner';
import { mmss } from '../session';
import { APTITUDE_ICON } from '../sectionIcons';
import { DIMS, SCALE, SUGGESTED_MINUTES } from './bank';
import { buildOrder, flagsOf, levelOf, loadAptitude, saveAptitude, score, type Answers, type AptitudeResult } from './scoring';

type Phase = 'intro' | 'run' | 'done';

export function AptitudePage() {
  const [phase, setPhase] = useState<Phase>(() => (loadAptitude() ? 'done' : 'intro'));
  const [result, setResult] = useState<AptitudeResult | null>(loadAptitude);
  const [runKey, setRunKey] = useState(0);
  const crumbs = [{ label: '職能測驗', to: '/tests' }, { label: '適性問卷' }];

  if (phase === 'run') {
    return (
      <>
        <Crumbs items={crumbs} />
        <Run key={runKey} onDone={(r) => { saveAptitude(r); setResult(r); setPhase('done'); window.scrollTo(0, 0); }} />
      </>
    );
  }
  if (phase === 'done' && result) {
    return (
      <>
        <Crumbs items={crumbs} />
        <Report r={result} onAgain={() => { setRunKey((k) => k + 1); setPhase('run'); window.scrollTo(0, 0); }} />
      </>
    );
  }
  return (
    <>
      <Crumbs items={crumbs} />
      <Intro onStart={() => { setRunKey((k) => k + 1); setPhase('run'); window.scrollTo(0, 0); }} />
    </>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  const total = buildOrder(1).length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="card-line p-6 md:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <img src={APTITUDE_ICON} alt="" className="size-16 shrink-0" />
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">適性問卷</h1>
            <MetaRow className="mt-2">
              <Meta icon={IconListNumbers}>{total} 題</Meta>
              <Meta icon={IconClock}>建議 {SUGGESTED_MINUTES} 分鐘內完成</Meta>
            </MetaRow>
          </div>
        </div>
        <p className="lead mt-6">
          又叫人格測驗或性向測驗。台積電、美光、長榮等企業在筆試時幾乎都會考，用來了解你的工作態度和個性，例如抗壓性、團隊合作、責任感。
        </p>
        <ul className="lead mt-4 list-disc space-y-1.5 pl-5">
          <li>每一題是一句描述，選出它和你符合的程度。<b>沒有標準答案</b>。</li>
          <li>和正式測驗一樣，<b>選了就進下一題，不能回頭修改</b>。</li>
          <li>有些題目意思相同、只是換個說法，用來檢查你前後是否一致。</li>
          <li>結果會告訴你在各個面向的傾向，以及作答方式有沒有會被企業扣分的地方。</li>
        </ul>
        <p className="desc mt-4 text-sm">這份問卷是本站自行設計的練習版，沒有經過標準化，結果只供練習和自我了解，不代表任何企業的評分。</p>
        <button className="btn btn-primary btn-lg mt-7 w-full sm:w-auto" onClick={onStart}>
          <IconPlayerPlay size={20} />開始作答
        </button>
      </div>
    </div>
  );
}

function Run({ onDone }: { onDone: (r: AptitudeResult) => void }) {
  const [order] = useState(() => buildOrder(Math.floor(Math.random() * 2 ** 31)));
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [start] = useState(() => Date.now());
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
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3 text-sm tabular-nums">
        <span className="font-semibold">第 {i + 1} 題／共 {order.length} 題</span>
        <span className={over ? 'font-semibold text-error' : 'text-muted'}>已用 {mmss(elapsed)}（建議 {SUGGESTED_MINUTES} 分鐘）</span>
      </div>
      <ProgressBar value={i} max={order.length} />
      <div key={item.id} className="card-line enter mt-5 p-6 md:p-8">
        <p className="text-sm font-semibold text-muted">這句話和你符合的程度？</p>
        <p className="mt-3 min-h-[3.5em] text-xl leading-relaxed font-bold md:text-2xl">{item.text}</p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label="符合程度">
          {SCALE.map((label, k) => {
            const v = k + 1;
            return (
              <button
                key={label}
                role="radio"
                aria-checked={picked === v}
                className="opt likert"
                data-state={picked === v ? 'selected' : 'idle'}
                data-tone={v}
                onClick={() => choose(v)}
              >
                <span className="likert-dot" aria-hidden />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-5 hidden text-center text-sm text-muted lg:block">也可以按鍵盤 1～5 作答。選了就會進下一題，不能回頭。</p>
      </div>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="要離開適性問卷嗎？"
        confirmText="離開"
        cancelText="繼續作答"
        danger
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      >
        離開後這次作答不會保留，下次要從頭開始。
      </ConfirmDialog>
    </div>
  );
}

function Report({ r, onAgain }: { r: AptitudeResult; onAgain: () => void }) {
  const flags = flagsOf(r);
  const warn = flags.filter((f) => f.tone === 'warn').length;
  return (
    <div className="space-y-10">
      <header className="card-line grid gap-6 p-5 md:grid-cols-[1fr_auto] md:items-center md:p-7">
        <div>
          <p className="text-sm font-semibold text-muted">
            適性問卷・{new Date(r.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}・用時 {mmss(r.seconds)}
          </p>
          <h1 className="mt-1 text-2xl font-bold md:text-3xl">{warn ? `作答方式有 ${warn} 個地方要注意` : '作答方式沒有明顯問題'}</h1>
          <p className="lead mt-2">適性問卷沒有對錯。企業看的是你的傾向適不適合這份工作，以及你的作答是否可信。</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" onClick={onAgain}><IconRefresh size={18} />重新作答</button>
          <Link to="/tests" className="btn bg-base-100">回職能測驗</Link>
        </div>
      </header>

      <section>
        <SectionHead title="作答方式" desc="企業的量表通常會檢查這幾項。被判定為不可信時，分數再好也可能不被採用。" />
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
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
      </section>

      <section>
        <SectionHead title="各面向的傾向" desc="分數是你同意程度的換算，0 到 100。沒有「越高越好」的標準，重點是和應徵的工作合不合。" />
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {DIMS.map((d) => {
            const s = r.dims.find((x) => x.key === d.key)!.score;
            const lv = levelOf(s);
            return (
              <article key={d.key} className="card-line p-5">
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
                <p className="mt-2 text-sm text-muted">面試可能會問：{d.ask}</p>
              </article>
            );
          })}
        </div>
        <p className="desc mt-5 text-sm">這份問卷是本站自行設計的練習版，沒有經過標準化，結果只供練習和自我了解。</p>
      </section>
    </div>
  );
}
