import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconClock, IconListNumbers, IconRefresh } from '@tabler/icons-react';
import { LEVEL_NAME, Rng, type Level, type Question } from '../../engine/core';
import { buildSection, levelsFor } from '../../gen/sections';
import { sectionOf } from './catalog';
import { SECTION_ICONS } from './sectionIcons';
import { QuestionView } from '../../question/QuestionView';
import { NotFoundPage } from '../../shell/pages';
import { ChoiceCard, Crumbs, FieldLabel, Meta, MetaRow, SectionHead, Segmented, SplitCard } from '../../ui/layout';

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
    <article className="card-line p-5 md:p-7">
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
  const [pick, setPick] = useState('0');
  if (!def) return <NotFoundPage />;

  return (
    <div>
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: '職能測驗', to: '/tests?tab=practice' }, { label: def.name }]} />

      <div className="space-y-10">
      <SplitCard
        panelWidth="22rem"
        main={
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <img src={SECTION_ICONS[def.key]} alt="" className="size-16 shrink-0 md:size-20" />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold md:text-3xl">{def.name}</h1>
              <p className="lead mt-2">{def.summary}</p>
              <MetaRow className="mt-4">
                <Meta icon={IconListNumbers}>正式測驗 {def.count} 題</Meta>
                <Meta icon={IconClock}>{def.minutes} 分鐘</Meta>
              </MetaRow>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {def.types.map((t) => <span key={t} className="badge badge-ghost border-line">{t}</span>)}
              </div>
              {def.autoAdvance && <p className="desc mt-4 text-sm">選擇答案後自動進入下一題。</p>}
              {def.noBack && <p className="desc mt-4 text-sm">每題先顯示記憶內容，時間到後遮蓋，作答後無法返回。</p>}
            </div>
          </div>
        }
        panel={<PracticeStart sectionKey={def.key} count={def.practice} />}
      />

      <section className="space-y-5">
        <SectionHead
          title="題型範例"
          desc="每種題型一題，作答後顯示答案與解析。"
          action={<button className="btn btn-sm bg-base-100" onClick={() => { setSeed((s) => s + 1); }}><IconRefresh size={16} />換一組範例</button>}
        />
        {list.length > 1 && (
          <Segmented label="題型範例" value={String(Math.min(Number(pick), list.length - 1))} onChange={setPick}
            items={list.map((q, i) => ({ key: String(i), label: list.filter((x) => x.type === q.type).length > 1 ? `${q.type} ${list.slice(0, i + 1).filter((x) => x.type === q.type).length}` : q.type }))} />
        )}
        {list[Math.min(Number(pick), list.length - 1)] && (() => { const i = Math.min(Number(pick), list.length - 1); const q = list[i]; return <div key={q.id} className="enter"><Sample q={q} n={i + 1} /></div>; })()}
      </section>
      </div>
    </div>
  );
}

const LEVEL_DESC: Record<Level, string> = {
  1: '入門程度，適合初次練習',
  2: '多數企業的筆試程度',
  3: '競爭較激烈職缺的程度',
};

function PracticeStart({ sectionKey, count }: { sectionKey: string; count: number }) {
  const [lv, setLv] = useState<Level>(2);
  const navigate = useNavigate();
  return (
    <form className="flex h-full flex-col gap-6" onSubmit={(e) => { e.preventDefault(); navigate(`/tests/practice/${sectionKey}/${lv}`); }}>
      <fieldset>
        <FieldLabel>練習難度</FieldLabel>
        <div className="grid gap-2">
          {([1, 2, 3] as Level[]).map((l) => (
            <ChoiceCard key={l} name="level" checked={lv === l} onChange={() => setLv(l)} title={LEVEL_NAME[l]} desc={LEVEL_DESC[l]} />
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary btn-lg mt-auto w-full">開始練習・{count} 題</button>
    </form>
  );
}
