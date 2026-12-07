import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { DEFAULT_EXAM, EXAM_TRACKS, examId, examOf, loadExamChoice, saveExamChoice } from './catalog';
import { SECTION_ICONS } from './sectionIcons';
import { loadHistory, pct } from './session';
import { loadAptitude, flagsOf } from './aptitude/scoring';
import { APTITUDE_ICON } from './sectionIcons';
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
      <PageHeader title="職能測驗" lead="企業招募常用的能力測驗。可依應徵產業進行完整模擬考，或選擇單一項目練習。" />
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
  const [exam, setExam] = useState(loadExamChoice);
  const [target, setTarget] = useState<TargetKey>('general');
  const [extras, setExtras] = useState<string[]>([]);
  const { track, role } = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const choose = (id: string) => { setExam(id); setExtras([]); saveExamChoice(id); };
  const chooseTrack = (id: string) => { const t = EXAM_TRACKS.find((x) => x.id === id)!; const first = t.roles.find((r) => r.status === 'available'); if (first) choose(examId(t.id, first.id)); };
  const added = role.optional.filter((o) => extras.includes(o.section.key)).map((o) => o.section);
  const paper = [...role.sections, ...added];
  const count = paper.reduce((n, x) => n + x.count, 0), minutes = paper.reduce((n, x) => n + x.minutes, 0);
  const href = `/tests/mock/${target}?exam=${exam}${added.length ? `&extra=${added.map((x) => x.key).join(',')}` : ''}`;

  return (
    <SplitCard
      panelWidth="25rem"
      main={
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented label="應徵產業" value={track.id} onChange={chooseTrack} items={EXAM_TRACKS.map((t) => ({ key: t.id, label: t.name }))} />
            <MetaRow>
              <Meta icon={IconListNumbers}>{count} 題</Meta>
              <Meta icon={IconClock}>{minutes} 分鐘</Meta>
            </MetaRow>
          </div>
          <h2 className="mt-5 text-xl font-bold md:text-2xl">{track.id === 'general' ? '通用模擬考' : `${track.name}模擬考`}</h2>
          <p className="lead mt-2">{role.summary}各項依序作答並分別計時，時間到自動交卷，作答中無法暫停。</p>
          {track.roles.length > 1 && (
            <fieldset className="mt-5">
              <FieldLabel>職務</FieldLabel>
              <div className="grid gap-2 sm:grid-cols-2">
                {track.roles.filter((r) => r.status === 'available').map((r) => (
                  <ChoiceCard key={r.id} name="role" checked={r.id === role.id} onChange={() => choose(examId(track.id, r.id))} title={r.name} desc={r.summary} />
                ))}
              </div>
            </fieldset>
          )}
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
          {role.optional.length > 0 && (
            <fieldset>
              <FieldLabel>加考項目</FieldLabel>
              <div className="grid gap-2">
                {role.optional.map(({ section: o, note }) => (
                  <ChoiceCard key={o.key} type="checkbox" checked={extras.includes(o.key)} title={o.name} aside={`${o.count} 題・${o.minutes} 分`} desc={note}
                    onChange={(v) => setExtras((xs) => (v ? [...xs, o.key] : xs.filter((k) => k !== o.key)))} />
                ))}
              </div>
            </fieldset>
          )}
          <Link to={href} className="btn btn-primary btn-lg mt-auto w-full">
            <IconPlayerPlay size={20} />開始模擬考
          </Link>
        </div>
      }
    />
  );
}

function PracticeTab() {
  const [filter, setFilter] = useState<string>(() => (loadExamChoice().startsWith('general') ? 'general' : loadExamChoice().split('-')[0]));
  const track = EXAM_TRACKS.find((t) => t.id === filter) ?? EXAM_TRACKS[0];
  // 產業模組只列出自己的項目；通用項目在「通用」裡
  const list = track.id === 'general' ? track.practice : track.practice.filter((x) => !EXAM_TRACKS[0].practice.some((g) => g.key === x.key));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="產業" value={track.id} onChange={setFilter} items={EXAM_TRACKS.map((t) => ({ key: t.id, label: t.name }))} />
        <p className="text-sm text-muted">選擇項目與難度，不限時。每題作答後即時顯示答案與解析。</p>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((x) => (
          <Link key={x.key} to={`/tests/${x.key}`} className="card-line flex gap-4 p-4 md:p-5">
            <img src={SECTION_ICONS[x.key]} alt="" className="size-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold">{x.name}</h3>
                <span className="shrink-0 text-xs text-muted tabular-nums">{x.count} 題・{x.minutes} 分</span>
              </div>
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
      <img src={APTITUDE_ICON} alt="" className="size-16" />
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
