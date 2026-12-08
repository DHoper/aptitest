import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { IconArrowLeft, IconClock, IconListNumbers, IconPlayerPlay, IconRefresh } from '@tabler/icons-react';
import { createLocalStore } from '../../../core/storage';
import { Meta, MetaRow } from '../../../ui/layout';
import { Page, Panel } from '../../../ui/page';
import { Rng } from '../../../engine/core';
import { ConfirmDialog, FocusLayout } from '../Runner';
import scene from '../../../assets/scenes/personality.webp';
import { AXES, PERSONALITY_ITEMS, SUGGESTED_MINUTES, TYPES, type Axis, type Item } from './bank';
import { AptitudeTabs } from '../aptitude/AptitudeTabs';

/* 人物插圖：src/assets/personality/<類型>.webp */
const ART = import.meta.glob('../../../assets/personality/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export const artOf = (type: string) => ART[`../../../assets/personality/${type.toLowerCase()}.webp`];

const store = createLocalStore('tests');
interface Result { at: number; type: string; pct: Record<Axis, number> }
const load = () => store.get<Result | null>('personality', null);

/** 每題選 a 記 1、選 b 記 0；四個向度各自算出偏向 a 的比例 */
function score(ans: Record<number, 'a' | 'b'>): Result {
  const pct = {} as Record<Axis, number>;
  let type = '';
  for (const ax of AXES) {
    const items = PERSONALITY_ITEMS.filter((i) => i.axis === ax.key);
    const a = items.filter((i) => ans[i.id] === 'a').length;
    pct[ax.key] = Math.round((a / items.length) * 100);
    type += a * 2 > items.length ? ax.a : ax.b;
  }
  return { at: Date.now(), type, pct };
}

/** 題目順序：四個向度輪流出現，同一向度不會連續；每題兩個敘述的左右位置隨機 */
function buildOrder(seed: number): (Item & { flip: boolean })[] {
  const rng = new Rng(seed);
  const by = AXES.map((ax) => rng.shuffle(PERSONALITY_ITEMS.filter((i) => i.axis === ax.key)));
  const out: (Item & { flip: boolean })[] = [];
  for (let k = 0; k < by[0].length; k++) for (const i of rng.shuffle([0, 1, 2, 3])) if (by[i][k]) out.push({ ...by[i][k], flip: rng.next() < 0.5 });
  // 相鄰兩輪交界處可能同向度，調開
  for (let k = 1; k < out.length; k++) if (out[k].axis === out[k - 1].axis && k + 1 < out.length) [out[k], out[k + 1]] = [out[k + 1], out[k]];
  return out;
}

export function PersonalityPage() {
  const [result, setResult] = useState<Result | null>(load);
  const [running, setRunning] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const begin = () => { setRunKey((k) => k + 1); setRunning(true); window.scrollTo(0, 0); };
  if (running) return <Run key={runKey} onExit={() => setRunning(false)} onDone={(r) => { store.set('personality', r); setResult(r); setRunning(false); window.scrollTo(0, 0); }} />;
  const cta = <button className="btn btn-primary" onClick={begin}>{result ? <><IconRefresh size={18} />重新作答</> : <><IconPlayerPlay size={18} />開始作答</>}</button>;
  return (
    <Page title="適性問卷" sub={`人格類型（十六型）・${PERSONALITY_ITEMS.length} 題・約 ${SUGGESTED_MINUTES} 分鐘・不計分`} cta={cta}>
      <AptitudeTabs />
      {result ? <Report r={result} /> : <Intro onStart={begin} />}
    </Page>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div className="grid gap-4 lg:gap-6">
      <Panel>
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            <MetaRow className="text-muted">
              <Meta icon={IconListNumbers}>{PERSONALITY_ITEMS.length} 題</Meta>
              <Meta icon={IconClock}>約 {SUGGESTED_MINUTES} 分鐘</Meta>
            </MetaRow>
            <p className="lead mt-3">有些公司會請應徵者做 MBTI 這類十六型人格測驗，作為了解個性與團隊搭配的參考。這份問卷用同樣的四個向度，幫你先認識自己的傾向，並整理出面試時可以怎麼說。</p>
            <ul className="well mt-4 list-disc space-y-1 pl-9 text-[0.9375rem] leading-relaxed">
              <li>每題有兩句敘述，選比較像你的那一句；兩句都有點像時，選比較常發生的。</li>
              <li>照平常工作時的自然反應作答，不要選「應該」怎麼做。</li>
              <li>可以回上一題修改，也可以用鍵盤 1、2 作答。</li>
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-muted">這是本站自編的練習問卷，不是官方的 MBTI 測驗，也沒有經過標準化。人格類型只描述傾向，沒有好壞，企業通常也只拿來參考，不會單憑結果決定錄取。</p>
            <button className="btn btn-primary btn-lg mt-6 hidden lg:inline-flex" onClick={onStart}><IconPlayerPlay size={20} />開始作答</button>
          </div>
          <img src={scene} alt="" className="mx-auto hidden w-72 md:block" />
        </div>
      </Panel>
      <Gallery />
    </div>
  );
}

function Run({ onDone, onExit }: { onDone: (r: Result) => void; onExit: () => void }) {
  const [order] = useState(() => buildOrder(Math.floor(Math.random() * 2 ** 31)));
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Record<number, 'a' | 'b'>>({});
  const [leaving, setLeaving] = useState(false);
  const finished = useRef(false);
  const item = order[i];
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !finished.current && currentLocation.pathname !== nextLocation.pathname);
  const sides: ('a' | 'b')[] = item.flip ? ['b', 'a'] : ['a', 'b'];

  const choose = (side: 'a' | 'b') => {
    const next = { ...ans, [item.id]: side };
    setAns(next);
    window.setTimeout(() => {
      if (i === order.length - 1) { finished.current = true; onDone(score(next)); return; }
      setI((x) => x + 1);
    }, 220);
  };
  const live = useRef(choose);
  live.current = choose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey) return; if (e.key === '1') live.current(sides[0]); if (e.key === '2') live.current(sides[1]); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <FocusLayout onExit={() => setLeaving(true)} exitLabel="離開人格類型問卷" title="人格類型" sub={`第 ${i + 1} 題／共 ${order.length} 題`} progress={i / order.length}
      right={i > 0 ? <button type="button" className="btn btn-sm bg-base-100" onClick={() => setI(i - 1)}><IconArrowLeft size={16} />上一題</button> : undefined}>
      <section key={item.id} className="panel enter p-5 md:p-8">
        <p className="text-sm font-semibold text-muted">哪一句比較像你？</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="選擇比較像你的敘述">
          {sides.map((side, k) => (
            <button key={side} type="button" role="radio" aria-checked={ans[item.id] === side} className="opt !items-start min-h-28 p-5 text-left text-lg leading-relaxed font-semibold" data-layout="list"
              data-state={ans[item.id] === side ? 'selected' : 'idle'} onClick={() => choose(side)}>
              <span className="opt-letter mt-[0.12rem]">{k + 1}</span>
              <span>{side === 'a' ? item.a : item.b}</span>
            </button>
          ))}
        </div>
        <p className="mt-5 hidden text-center text-sm text-muted lg:block">可使用鍵盤 1、2 作答</p>
      </section>
      <ConfirmDialog open={blocker.state === 'blocked' || leaving} title="要離開問卷嗎？" confirmText="離開" cancelText="繼續作答" danger
        onConfirm={() => { if (blocker.state === 'blocked') blocker.proceed?.(); else { finished.current = true; onExit(); } }}
        onCancel={() => { blocker.reset?.(); setLeaving(false); }}>
        離開後本次作答不會保留。
      </ConfirmDialog>
    </FocusLayout>
  );
}

function Report({ r }: { r: Result }) {
  const t = TYPES[r.type];
  return (
    <div className="grid gap-4 lg:gap-6">
      <Panel>
        <div className="grid items-center gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
          <img src={artOf(r.type)} alt="" className="mx-auto h-56 w-full object-contain" />
          <div>
            <p className="text-sm font-semibold text-muted">上次作答・{new Date(r.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 font-bold"><span className="text-4xl tracking-wider text-primary">{r.type}</span><span className="text-2xl">{t.name}</span></p>
            <p className="lead mt-2">{t.style}</p>
            {AXES.some((ax) => Math.abs(r.pct[ax.key] - 50) < 10) && (
              <p className="mt-2 text-sm text-muted">有向度兩邊差不多（見下方標示），你的類型在這些向度上可能隨情境改變，鄰近的類型說明也值得參考。</p>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="well"><p className="text-sm font-semibold text-muted">工作上的優勢</p><ul className="mt-1 list-disc pl-5 text-[0.9375rem] leading-relaxed">{t.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>
              <div className="well"><p className="text-sm font-semibold text-muted">要留意的地方</p><p className="mt-1 text-[0.9375rem] leading-relaxed">{t.watch}</p></div>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="四個向度的傾向">
        <p className="desc -mt-1 mb-4 text-sm">比例越接近 50%，代表兩邊都有，情況不同時可能有不同表現。</p>
        <div className="grid gap-5 md:grid-cols-2">
          {AXES.map((ax) => {
            const p = r.pct[ax.key];
            const isA = p * 2 > 100;
            // 11 題裡 6:5 或 5:6（55%／45%）代表兩邊差不多
            const close = Math.abs(p - 50) < 10;
            return (
              <article key={ax.key}>
                <div className="flex items-baseline justify-between text-sm font-semibold">
                  <span className={isA ? 'text-primary' : 'text-muted'}>{ax.aName} {ax.a}・{p}%</span>
                  <span className={!isA ? 'text-primary' : 'text-muted'}>{100 - p}%・{ax.bName} {ax.b}</span>
                </div>
                <div className="mt-1.5 flex h-3 overflow-hidden rounded-full border-2 border-ink">
                  <span className="h-full bg-primary" style={{ width: `${p}%` }} />
                  <span className="h-full bg-warning" style={{ width: `${100 - p}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted">{ax.what}{close && <span className="ml-1 font-semibold text-warning-content">・兩邊差不多，這個字母參考就好</span>}</p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed">{isA ? ax.aText : ax.bText}</p>
              </article>
            );
          })}
        </div>
      </Panel>

      <Panel title="求職參考">
        <dl className="grid gap-4 md:grid-cols-2">
          <div><dt className="text-sm font-semibold text-muted">比較能發揮的工作</dt><dd className="mt-1 text-[0.9375rem] leading-relaxed">{t.fit}</dd></div>
          <div><dt className="text-sm font-semibold text-muted">面試時可以這樣準備</dt><dd className="mt-1 text-[0.9375rem] leading-relaxed">{t.interview}</dd></div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-muted">人格類型不代表能力，也不限定你只能做哪些工作。面試時被問到 MBTI，重點是用實際經驗說明你的做事方式，而不是只報出四個字母。</p>
      </Panel>

      <Gallery current={r.type} />
    </div>
  );
}

/** 十六種類型一覽 */
function Gallery({ current }: { current?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = open ?? current ?? null;
  return (
    <Panel title="十六種類型">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {Object.entries(TYPES).map(([code, t]) => (
          <button key={code} type="button" onClick={() => setOpen(code === open ? null : code)}
            className={`flex flex-col items-center rounded-field border-2 p-2 text-center transition-colors ${code === shown ? 'border-primary bg-primary/5' : 'border-line hover:border-ink'}`}>
            <img src={artOf(code)} alt="" className="h-24 w-full object-contain" loading="lazy" />
            <span className="mt-1 text-sm font-bold tracking-wide">{code}</span>
            <span className="text-xs text-muted">{t.name}</span>
          </button>
        ))}
      </div>
      {shown && shown !== current && (
        <div className="well mt-4">
          <p className="font-bold">{shown}・{TYPES[shown].name}</p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed">{TYPES[shown].style}</p>
          <p className="mt-1 text-sm text-muted">比較能發揮的工作：{TYPES[shown].fit}</p>
        </div>
      )}
    </Panel>
  );
}
