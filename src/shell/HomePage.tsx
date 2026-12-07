import { Link } from 'react-router';
import { IconArrowRight, IconChevronRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { SITE } from '../config/site';
import { prefs } from '../core/prefs';
import { TARGETS, type TargetKey } from '../gen/sections';
import { FEATURES_BY_STAGE } from '../features/registry';
import { ALL_SECTIONS, DEFAULT_EXAM, examOf, GROUPS, groupOf, loadExamChoice } from '../features/tests/catalog';
import { loadHistory, pct } from '../features/tests/session';
import { flagsOf, loadAptitude } from '../features/tests/aptitude/scoring';
import { paperArt } from '../features/tests/paperArt';
import { APTITUDE_ICON, SECTION_ICONS } from '../features/tests/sectionIcons';
import { Meta, MetaRow, ProgressBar } from '../ui/layout';
import { Page, Panel } from '../ui/page';
import puzzleScene from '../assets/scenes/puzzle.webp';

/** 首頁：接續上次的考卷、最近成績、適性問卷與各項練習的入口 */
export function HomePage() {
  const exam = loadExamChoice();
  const { track, role } = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const t = prefs.get<string>('target', 'general');
  const target = (t in TARGETS ? t : 'general') as TargetKey;
  const count = role.sections.reduce((n, x) => n + x.count, 0), minutes = role.sections.reduce((n, x) => n + x.minutes, 0);
  const start = `/tests/mock/${target}?exam=${exam}`;
  const history = loadHistory();
  const apt = loadAptitude();
  const warn = apt ? flagsOf(apt).filter((f) => f.tone === 'warn').length : 0;
  const cta = <Link to={start} className="btn btn-primary"><IconPlayerPlay size={18} />開始模擬考</Link>;

  return (
    <Page title="首頁" sub={SITE.tagline} cta={cta}>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {!history.length && (
          <Panel className="lg:col-span-3">
            <div className="flex items-center gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold md:text-2xl">歡迎使用 {SITE.name}</p>
                <p className="desc mt-2">{SITE.intro}</p>
              </div>
              <img src={puzzleScene} alt="" className="hidden h-32 shrink-0 md:block" />
            </div>
          </Panel>
        )}

        <Panel title={history.some((h) => h.mode === 'mock') ? '繼續模擬考' : '模擬考'} action={<Link to="/tests/mock" className="text-sm font-semibold text-primary hover:underline">更換考卷</Link>} className="lg:col-span-2">
          <div className="flex items-center gap-4">
            <img src={paperArt(track.id)} alt="" className="size-16 shrink-0 md:size-20" />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-bold">{role.name}<span className="ml-2 align-middle text-sm font-semibold text-muted">{TARGETS[target].name}</span></p>
              <MetaRow className="mt-1 text-muted">
                <Meta icon={IconListNumbers}>{role.sections.length} 項・{count} 題</Meta>
                <Meta icon={IconClock}>{minutes} 分鐘</Meta>
              </MetaRow>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {role.sections.map((x) => <span key={x.key} className="badge badge-ghost border-line">{x.name}</span>)}
          </div>
          <Link to={start} className="btn btn-primary mt-5 hidden lg:inline-flex"><IconPlayerPlay size={18} />開始模擬考</Link>
        </Panel>

        <Panel title="適性問卷">
          <div className="flex items-start gap-4">
            <img src={APTITUDE_ICON} alt="" className="size-14 shrink-0" />
            <div className="min-w-0">
              {apt ? (
                <>
                  <p className="font-semibold">{warn ? `作答方式有 ${warn} 項需注意` : '作答方式無明顯問題'}</p>
                  <p className="text-sm text-muted">{new Date(apt.at).toLocaleDateString('zh-TW')} 作答</p>
                </>
              ) : (
                <>
                  <p className="font-semibold">尚未作答</p>
                  <p className="text-sm text-muted">工作態度與個性傾向，約 15 分鐘。</p>
                </>
              )}
            </div>
          </div>
          <Link to="/tests/aptitude" className="btn mt-5 w-full bg-base-100">{apt ? '查看結果' : '開始作答'}<IconArrowRight size={18} /></Link>
        </Panel>

        <Panel title="最近成績" action={history.length ? <Link to="/tests/history" className="text-sm font-semibold text-primary hover:underline">全部紀錄</Link> : undefined} className="lg:col-span-2" bodyClass={history.length ? 'flush' : ''}>
          {history.length ? (
            <ul className="rows">
              {history.slice(0, 5).map((h) => {
                const p = pct(h);
                return (
                  <li key={h.id} className="flex items-center gap-4 px-4 py-3 md:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{h.label}</p>
                      <p className="text-xs text-muted tabular-nums">{new Date(h.finishedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <ProgressBar className="hidden w-32 sm:block" value={p} max={100} tone={p >= 70 ? 'success' : p >= 40 ? 'primary' : 'error'} />
                    <b className="w-12 text-right text-lg tabular-nums">{p}%</b>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">完成模擬考或練習後，最近的成績會顯示在這裡。</p>
          )}
        </Panel>

        <Panel title="分項練習" action={<Link to="/tests/practice" className="text-sm font-semibold text-primary hover:underline">全部</Link>} bodyClass="!p-2">
          {GROUPS.map((g) => {
            const first = ALL_SECTIONS.find((x) => groupOf(x.key)?.key === g.key);
            if (!first) return null;
            return (
              <Link key={g.key} to={`/tests/practice/${first.key}`} className="pick">
                <img src={SECTION_ICONS[first.key]} alt="" className="!size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{g.name}</span>
                  <span className="block truncate text-xs text-muted">{ALL_SECTIONS.filter((x) => groupOf(x.key)?.key === g.key).map((x) => x.name).join('、')}</span>
                </span>
                <IconChevronRight size={18} className="shrink-0 text-muted" />
              </Link>
            );
          })}
        </Panel>

        <Panel title="求職準備" className="lg:col-span-3" bodyClass="grid gap-4 md:grid-cols-3">
          {FEATURES_BY_STAGE.map(({ stage, features }, i) => (
            <div key={stage.key} className="well">
              <p className="flex items-center gap-2 font-semibold">
                <span className="grid size-6 place-items-center rounded-full bg-ink text-xs text-white">{i + 1}</span>
                {stage.name}
                <span className="text-sm font-normal text-muted">{stage.summary}</span>
              </p>
              <ul className="mt-2 space-y-1">
                {features.map((f) => (
                  <li key={f.id}>
                    <Link to={f.nav?.[0]?.to ?? `/${f.id}`} className="flex items-center gap-2 rounded-field px-1 py-1 text-[0.9375rem] hover:underline">
                      <f.Icon size={18} stroke={1.8} />
                      <span className="flex-1">{f.name}</span>
                      {f.status === 'building' ? <span className="nav-tag">開發中</span> : <span className="text-xs font-semibold text-success">可使用</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Panel>
      </div>
    </Page>
  );
}
