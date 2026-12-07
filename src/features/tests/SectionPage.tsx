import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconClock, IconListNumbers, IconRefresh } from '@tabler/icons-react';
import { LEVEL_NAME, Rng, type Level, type Question } from '../../engine/core';
import { buildSection, levelsFor, sectionOf } from '../../gen/sections';
import { SECTION_ICONS } from './sectionIcons';
import { QuestionView } from '../../question/QuestionView';
import { NotFoundPage } from '../../shell/pages';

/** 每一種題型各取一題當範例 */
function samples(key: string, seed: number): Question[] {
  const def = sectionOf(key)!;
  const qs = buildSection(def, new Rng(seed), levelsFor(def.practice, { 1: 1, 2: 1, 3: 1 }));
  const seen = new Map<string, Question>();
  for (const q of qs) {
    // 同一題型但畫法不同（例如九宮格與指針）也各放一題
    const k = `${q.type}:${q.id.split('-')[0]}`;
    if (!seen.has(k)) seen.set(k, q);
  }
  return [...seen.values()];
}

function Sample({ q, n }: { q: Question; n: number }) {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <article className="card-line p-5 md:p-8">
      <div className="mb-5 flex items-center gap-2">
        <span className="badge badge-neutral">範例 {n}</span>
        <span className="badge badge-ghost border-line">{q.type}</span>
      </div>
      <QuestionView q={q} selected={sel} onSelect={sel === null ? setSel : undefined} reveal={sel !== null} />
      {sel !== null && (
        <button className="btn btn-sm mt-4 bg-base-100" onClick={() => setSel(null)}>重新作答</button>
      )}
    </article>
  );
}

export function SectionPage() {
  const { section = '' } = useParams();
  const def = sectionOf(section);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const list = useMemo(() => (def ? samples(def.key, seed) : []), [def, seed]);
  if (!def) return <NotFoundPage />;

  return (
    <div className="space-y-8">
      <div className="breadcrumbs text-sm">
        <ul>
          <li><Link to="/tests">職能測驗</Link></li>
          <li>{def.name}</li>
        </ul>
      </div>

      <header className="card-line grid gap-6 p-5 md:p-8 lg:grid-cols-[1fr_20rem] lg:items-center">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
          <img src={SECTION_ICONS[def.key]} alt="" className="size-20 shrink-0 md:size-24" />
          <div>
          <h1 className="font-serif text-2xl font-bold md:text-3xl">{def.name}</h1>
          <p className="lead mt-3">{def.summary}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
            <span className="inline-flex items-center gap-1.5"><IconListNumbers size={18} />{def.count} 題</span>
            <span className="inline-flex items-center gap-1.5"><IconClock size={18} />{def.minutes} 分鐘</span>
            {def.types.map((t) => <span key={t} className="badge badge-ghost border-line">{t}</span>)}
          </div>
          {def.autoAdvance && <p className="mt-3 text-sm text-muted">選完答案會直接跳到下一題。</p>}
          {def.noBack && <p className="mt-3 text-sm text-muted">每一題會先顯示要記的內容，時間到就遮住，作答後不能回頭修改。</p>}
          </div>
        </div>
        <PracticeStart sectionKey={def.key} count={def.practice} />
      </header>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold md:text-2xl">題型範例</h2>
            <p className="mt-1 text-muted">每種題型各一題，選一個答案就會顯示解答與說明。想多看幾題，可以按「再出一組範例題」，會出同樣題型的其他題目。</p>
          </div>
          <button className="btn btn-sm bg-base-100" onClick={() => setSeed((s) => s + 1)}>
            <IconRefresh size={16} />再出一組範例題
          </button>
        </div>
        {list.map((q, i) => <Sample key={q.id} q={q} n={i + 1} />)}
      </section>
    </div>
  );
}

const LEVEL_DESC: Record<Level, string> = {
  1: '第一次接觸這類題目，先熟悉題型',
  2: '多數企業筆試的程度',
  3: '大型企業、科技業的較難題目',
};

function PracticeStart({ sectionKey, count }: { sectionKey: string; count: number }) {
  const [lv, setLv] = useState<Level>(2);
  const navigate = useNavigate();
  return (
    <form className="rounded-box border-2 border-line bg-base-200/60 p-4" onSubmit={(e) => { e.preventDefault(); navigate(`/tests/practice/${sectionKey}/${lv}`); }}>
      <fieldset>
        <legend className="mb-2 font-semibold">練習難度</legend>
        <div className="space-y-2">
          {([1, 2, 3] as Level[]).map((l) => (
            <label key={l} className={`flex cursor-pointer items-start gap-3 rounded-field border-2 bg-base-100 px-3 py-2 ${lv === l ? 'border-primary' : 'border-line'}`}>
              <input type="radio" name="level" className="radio radio-primary radio-sm mt-1" checked={lv === l} onChange={() => setLv(l)} />
              <span><b>{LEVEL_NAME[l]}</b><span className="block text-sm text-muted">{LEVEL_DESC[l]}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary mt-4 w-full">開始練習（{count} 題，不計時）</button>
    </form>
  );
}
