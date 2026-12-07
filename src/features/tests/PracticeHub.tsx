import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconChevronLeft, IconChevronRight, IconClock, IconListNumbers, IconPlayerPlay, IconRefresh } from '@tabler/icons-react';
import { LEVEL_NAME, Rng, type Level, type Question } from '../../engine/core';
import { buildSection, levelsFor } from '../../gen/sections';
import { prefs } from '../../core/prefs';
import { QuestionView } from '../../question/QuestionView';
import { NotFoundPage } from '../../shell/pages';
import { Page, Panel } from '../../ui/page';
import { Meta, MetaRow, Segmented } from '../../ui/layout';
import { ALL_SECTIONS, GROUPS, groupOf, sectionOf } from './catalog';
import { SECTION_ICONS } from './sectionIcons';

const LEVEL_DESC: Record<Level, string> = {
  1: '入門程度，適合初次練習',
  2: '多數企業的筆試程度',
  3: '競爭較激烈職缺的程度',
};

/** 每一種題型各取一題當範例 */
function samples(key: string, seed: number): Question[] {
  const def = sectionOf(key)!;
  const qs = buildSection(def, new Rng(seed), levelsFor(def.practice, { 1: 1, 2: 1, 3: 1 }));
  const seen = new Map<string, Question>();
  for (const q of qs) {
    const k = `${q.type}:${q.id.split('-')[0]}`;
    if (!seen.has(k)) seen.set(k, q);
  }
  return [...seen.values()];
}

/**
 * 分項練習。
 *   桌機：左邊依能力分類的項目清單，右邊是選中項目的說明、難度與題型範例。
 *   手機：#/tests/practice 是清單，點進項目（#/tests/practice/<項目>）才看說明。
 */
export function PracticeHub() {
  const { section } = useParams();
  const navigate = useNavigate();
  const remembered = prefs.get('section', ALL_SECTIONS[0].key);
  const key = section ?? (sectionOf(remembered) ? remembered : ALL_SECTIONS[0].key);
  const def = sectionOf(key);
  const [lv, setLvState] = useState<Level>(() => { const v = prefs.get<number>('level', 2); return v === 1 || v === 3 ? v : 2; });
  const setLv = (l: Level) => { setLvState(l); prefs.set('level', l); };
  if (section && !def) return <NotFoundPage />;
  if (!def) return null;

  const start = `/tests/practice/${def.key}/${def.fixedLevel ?? lv}`;
  const cta = <Link to={start} className="btn btn-primary"><IconPlayerPlay size={18} />開始練習・{def.practice} 題</Link>;
  const pick = (k: string) => { prefs.set('section', k); navigate(`/tests/practice/${k}`); };

  return (
    <Page title="分項練習" sub="選擇單一項目練習，不限時，每題作答後立即顯示解析。" cta={section ? cta : undefined} wide>
      <div className="split">
        <Panel title="練習項目" className={`split-list ${section ? 'split-hide-m' : ''}`} bodyClass="!p-2">
          <nav aria-label="練習項目">
            {GROUPS.map((g) => {
              const items = ALL_SECTIONS.filter((x) => groupOf(x.key)?.key === g.key);
              if (!items.length) return null;
              return (
                <div key={g.key} className="mb-1">
                  <p className="px-2.5 pt-2 pb-1 text-xs font-semibold text-muted">{g.name}</p>
                  {items.map((x) => (
                    <button key={x.key} type="button" className={`pick ${x.key === def.key ? 'pick-on' : ''}`} aria-current={x.key === def.key ? 'true' : undefined} onClick={() => pick(x.key)}>
                      <img src={SECTION_ICONS[x.key]} alt="" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold leading-snug">{x.name}</span>
                        <span className="block truncate text-xs text-muted">{x.types.join('、')}</span>
                      </span>
                      <IconChevronRight size={18} className="shrink-0 text-muted lg:hidden" />
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
        </Panel>

        <div className={`grid min-w-0 gap-4 lg:gap-6 ${section ? '' : 'split-hide-m'}`}>
          <Link to="/tests/practice" className="inline-flex items-center gap-1 text-sm font-medium text-ink/70 lg:hidden"><IconChevronLeft size={18} />全部項目</Link>
          <Detail key={def.key} sectionKey={def.key} lv={lv} setLv={setLv} start={start} />
        </div>
      </div>
    </Page>
  );
}

function Detail({ sectionKey, lv, setLv, start }: { sectionKey: string; lv: Level; setLv: (l: Level) => void; start: string }) {
  const def = sectionOf(sectionKey)!;
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const list = useMemo(() => samples(def.key, seed), [def.key, seed]);
  const [pick, setPick] = useState('0');
  const i = Math.min(Number(pick), list.length - 1);
  const q = list[i];

  return (
    <>
      <Panel className="enter">
        <div className="flex items-center gap-4">
          <img src={SECTION_ICONS[def.key]} alt="" className="size-14 shrink-0 md:size-16" />
          <div className="min-w-0">
            <h2 className="text-xl font-bold md:text-2xl">{def.name}</h2>
            <MetaRow className="mt-1 text-muted">
              <Meta icon={IconListNumbers}>正式測驗 {def.count} 題</Meta>
              <Meta icon={IconClock}>{def.minutes} 分鐘</Meta>
            </MetaRow>
          </div>
        </div>
        <p className="desc mt-3">{def.summary}{def.autoAdvance ? '選擇答案後自動進入下一題。' : ''}{def.noBack ? '每題先顯示記憶內容，時間到後遮蓋，作答後無法返回。' : ''}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {def.types.map((t) => <span key={t} className="badge badge-ghost border-line">{t}</span>)}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t-2 border-line pt-5">
          {def.fixedLevel ? (
            <span className="text-sm text-muted">這一項每題難度相同，測的是作答速度與正確率，沒有難度之分。</span>
          ) : (
            <>
              <span className="text-[0.9375rem] font-semibold">難度</span>
              <Segmented label="練習難度" value={String(lv)} onChange={(v) => setLv(Number(v) as Level)} items={([1, 2, 3] as Level[]).map((l) => ({ key: String(l), label: LEVEL_NAME[l] }))} />
              <span className="text-sm text-muted">{LEVEL_DESC[lv]}</span>
            </>
          )}
          <Link to={start} className="btn btn-primary ml-auto hidden lg:inline-flex"><IconPlayerPlay size={18} />開始練習・{def.practice} 題</Link>
        </div>
      </Panel>

      <Panel
        title="題型範例"
        action={<button className="btn btn-sm bg-base-100" onClick={() => setSeed((s) => s + 1)}><IconRefresh size={16} />換一組</button>}
      >
        {list.length > 1 && (
          <div className="chips -mx-1 mb-5" role="tablist" aria-label="題型範例">
            {list.map((x, k) => {
              const same = list.filter((y) => y.type === x.type);
              const label = same.length > 1 ? `${x.type} ${list.slice(0, k + 1).filter((y) => y.type === x.type).length}` : x.type;
              return <button key={k} type="button" role="tab" aria-selected={k === i} className={`chip ${k === i ? 'chip-on' : ''}`} onClick={() => setPick(String(k))}>{label}</button>;
            })}
          </div>
        )}
        {q && <Sample key={q.id} q={q} />}
      </Panel>
    </>
  );
}

function Sample({ q }: { q: Question }) {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <div className="enter">
      <QuestionView q={q} selected={sel} onSelect={sel === null ? setSel : undefined} reveal={sel !== null} />
      {sel !== null && <button className="btn btn-sm mt-4 bg-base-100" onClick={() => setSel(null)}>重新作答</button>}
    </div>
  );
}
