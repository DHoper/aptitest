import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { ALL_SECTIONS, DEFAULT_EXAM, examOf, GROUPS, groupOf, loadExamChoice, PAPERS, saveExamChoice } from './catalog';
import { paperArt } from './paperArt';
import { PLANNED_TRACKS } from '../../core/tracks';
import emptyScene from '../../assets/scenes/empty.webp';
import aptitudeScene from '../../assets/scenes/aptitude.webp';
import { SECTION_ICONS } from './sectionIcons';
import { loadHistory, pct } from './session';
import { loadAptitude, flagsOf } from './aptitude/scoring';
import { IDEAL, ITEMS, PAIRS, SUGGESTED_MINUTES } from './aptitude/bank';

const APTITUDE_TOTAL = ITEMS.length + PAIRS.length + IDEAL.length;
import { ChoiceCard, Crumbs, FieldLabel, Meta, MetaRow, PageHeader, Segmented, SplitCard, Tabs } from '../../ui/layout';

type Tab = 'mock' | 'practice' | 'aptitude' | 'history';
const TAB_KEYS: Tab[] = ['mock', 'practice', 'aptitude', 'history'];

export function TestsHome() {
  const [params, setParams] = useSearchParams();
  const tab = (TAB_KEYS as string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'mock';
  const setTab = (t: Tab) => setParams(t === 'mock' ? {} : { tab: t }, { replace: true });
  const history = loadHistory();

  return (
    <div>
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: '職能測驗' }]} />
      <PageHeader title="職能測驗" lead="企業招募常用的能力測驗。可選擇考卷進行完整模擬考，或針對單一項目練習。" />
      <div className="mt-6 md:mt-8">
        <Tabs
          label="職能測驗"
          value={tab}
          onChange={setTab}
          items={[
            { key: 'mock', label: '模擬考' },
            { key: 'practice', label: '分項練習' },
            { key: 'aptitude', label: '適性問卷' },
            { key: 'history', label: '成績紀錄', count: history.length },
          ]}
        />
      </div>
      <div key={tab} className="enter mt-6 md:mt-8">
        {tab === 'mock' && <MockTab />}
        {tab === 'practice' && <PracticeTab />}
        {tab === 'aptitude' && <AptitudeCard />}
        {tab === 'history' && <HistoryTab list={history} onStart={() => setTab('mock')} />}
      </div>
    </div>
  );
}

function MockTab() {
  const [params] = useSearchParams();
  const [exam, setExam] = useState(() => { const q = params.get('exam'); if (q && examOf(q)) { saveExamChoice(q); return q; } return loadExamChoice(); });
  const [target, setTarget] = useState<TargetKey>('general');
  const { track, role } = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const choose = (id: string) => { setExam(id); saveExamChoice(id); };
  const paper = role.sections;
  const count = paper.reduce((n, x) => n + x.count, 0), minutes = paper.reduce((n, x) => n + x.minutes, 0);
  const href = `/tests/mock/${target}?exam=${exam}`;

  return (
    <>
    <fieldset className="mb-4">
      <FieldLabel>選擇考卷</FieldLabel>
      <div className="paper-grid">
        {PAPERS.map((p) => {
          const n = p.role.sections.reduce((k, x) => k + x.count, 0), m = p.role.sections.reduce((k, x) => k + x.minutes, 0);
          return (
            <label key={p.id} className={`paper-tile ${p.id === exam ? 'paper-on' : ''}`}>
              <input type="radio" name="paper" className="sr-only" checked={p.id === exam} onChange={() => choose(p.id)} />
              <img src={paperArt(p.track.id)} alt="" />
              <span className="min-w-0">
                <span className="block font-semibold leading-snug">{p.role.name}</span>
                <span className="mt-0.5 block text-xs text-muted tabular-nums">{n} 題・{m} 分鐘</span>
              </span>
            </label>
          );
        })}
        {PLANNED_TRACKS.map((t) => (
          <div key={t.id} className="paper-tile paper-off" aria-disabled="true">
            <img src={paperArt(t.id)} alt="" />
            <span className="min-w-0">
              <span className="block font-semibold leading-snug">{t.name}</span>
              <span className="mt-0.5 block text-xs text-muted">開發中</span>
            </span>
          </div>
        ))}
      </div>
    </fieldset>
    <SplitCard
      panelWidth="25rem"
      main={
        <>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-xl font-bold md:text-2xl">{role.name}</h2>
              <MetaRow className="mt-1.5 text-muted">
                <Meta icon={IconListNumbers}>{count} 題</Meta>
                <Meta icon={IconClock}>{minutes} 分鐘</Meta>
              </MetaRow>
            </div>
            <img src={paperArt(track.id)} alt="" className="size-20 shrink-0 md:size-24" />
          </div>
          <p className="lead mt-3">{role.summary}各項依序作答並分別計時，時間到自動交卷，作答中無法暫停。</p>
          <div className="mt-6 border-t-2 border-line pt-5">
            <p className="text-[0.9375rem] font-semibold">考試項目</p>
            <ol className="mt-2.5 grid gap-x-8 gap-y-2 text-[0.9375rem] sm:grid-cols-2">
              {paper.map((x, i) => (
                <li key={x.key} className="flex items-baseline gap-3">
                  <span className="w-4 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
                  <span className="flex-1 font-medium">{x.name}</span>
                  <span className="text-sm text-muted tabular-nums">{x.count} 題・{x.minutes} 分</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      }
      panel={
        <div className="flex h-full flex-col gap-6">
          <fieldset>
            <FieldLabel>難度</FieldLabel>
            <div className="grid gap-2">
              {(Object.keys(TARGETS) as TargetKey[]).map((k) => (
                <ChoiceCard key={k} name="target" checked={target === k} onChange={() => setTarget(k)} title={TARGETS[k].name} desc={TARGETS[k].summary} />
              ))}
            </div>
          </fieldset>
          <Link to={href} className="btn btn-primary btn-lg mt-auto w-full">
            <IconPlayerPlay size={20} />開始模擬考
          </Link>
        </div>
      }
    />
    </>
  );
}

function PracticeTab() {
  const [group, setGroup] = useState('all');
  const list = ALL_SECTIONS.filter((x) => group === 'all' || groupOf(x.key)?.key === group);
  return (
    <>
      <Segmented label="能力分類" value={group} onChange={setGroup} items={[{ key: 'all', label: '全部' }, ...GROUPS.map((g) => ({ key: g.key, label: g.name }))]} />
      <p className="mt-3 text-sm text-muted">選擇項目與難度，不限時。每題作答後即時顯示答案與解析。</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((x) => (
          <Link key={x.key} to={`/tests/${x.key}`} className="card-line flex gap-4 p-4 md:p-5">
            <img src={SECTION_ICONS[x.key]} alt="" className="size-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted">{groupOf(x.key)?.name}</p>
              <h3 className="text-lg font-bold">{x.name}</h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">{x.summary}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {x.types.map((ty) => <span key={ty} className="badge badge-ghost badge-sm border-line">{ty}</span>)}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

function HistoryTab({ list, onStart }: { list: ReturnType<typeof loadHistory>; onStart: () => void }) {
  if (!list.length) {
    return (
      <div className="card-line p-8 text-center">
        <img src={emptyScene} alt="" className="mx-auto mb-5 h-36" />
        <p className="font-semibold">尚無成績紀錄</p>
        <p className="mt-1 text-sm text-muted">完成模擬考或練習後，成績會顯示在這裡。紀錄僅儲存於此瀏覽器。</p>
        <button className="btn btn-primary mt-5" onClick={onStart}>前往模擬考</button>
      </div>
    );
  }
  return (
    <>
      <ul className="divide-y-2 divide-line overflow-hidden rounded-box border-2 border-line bg-base-100">
        {list.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 md:px-5">
            <span className="min-w-0">
              <span className="block font-semibold">{h.label}</span>
              <span className="text-sm text-muted">{new Date(h.finishedAt).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </span>
            <span className="tabular-nums"><b className="text-lg">{pct(h)}%</b><span className="ml-1.5 text-sm text-muted">{h.correct}／{h.total}</span></span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">紀錄僅儲存於此瀏覽器，最多保留 30 筆。</p>
    </>
  );
}

/** 適性問卷 */
function AptitudeCard() {
  const last = loadAptitude();
  const warn = last ? flagsOf(last).filter((f) => f.tone === 'warn').length : 0;
  return (
    <div className="card-line grid gap-6 p-5 md:grid-cols-[auto_1fr_auto] md:items-center md:p-7">
      <img src={aptitudeScene} alt="" className="h-32 justify-self-center md:h-36" />
      <div className="min-w-0">
        <MetaRow>
          <span className="badge badge-ghost border-line">無標準答案</span>
          <Meta icon={IconListNumbers}>{APTITUDE_TOTAL} 題</Meta>
          <Meta icon={IconClock}>約 {SUGGESTED_MINUTES} 分鐘</Meta>
        </MetaRow>
        <h2 className="mt-2 text-xl font-bold md:text-2xl">適性問卷</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">企業常用的工作性格問卷，結果呈現七個面向的傾向與作答一致性。</p>
        {last && <p className="mt-2 text-sm text-muted">上次作答：{new Date(last.at).toLocaleDateString('zh-TW')}・{warn ? `作答方式有 ${warn} 項需注意` : '作答方式無明顯問題'}</p>}
      </div>
      <Link to="/tests/aptitude" className="btn btn-primary">{last ? '查看結果' : '開始作答'}<IconArrowRight size={18} /></Link>
    </div>
  );
}
