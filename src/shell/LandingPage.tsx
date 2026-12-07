import { useEffect } from 'react';
import { Link } from 'react-router';
import {
  IconArrowRight, IconChartBar, IconCheck, IconClock, IconDeviceLaptop, IconListNumbers, IconLock, IconRefresh, IconSchool,
} from '@tabler/icons-react';
import { SITE } from '../config/site';
import { PLANNED_TRACKS } from '../core/tracks';
import { FEATURES_BY_STAGE } from '../features/registry';
import { ALL_SECTIONS, PAPERS } from '../features/tests/catalog';
import { paperArt } from '../features/tests/paperArt';
import { Logo } from './Logo';
import { Footer } from './AppShell';
import puzzleScene from '../assets/scenes/puzzle.webp';
import resultScene from '../assets/scenes/result.webp';
import examScene from '../assets/scenes/exam.webp';
import aptitudeScene from '../assets/scenes/aptitude.webp';

const totals = (secs: { count: number; minutes: number }[]) => ({ count: secs.reduce((n, x) => n + x.count, 0), minutes: secs.reduce((n, x) => n + x.minutes, 0) });

const LINKS = [
  { href: '#papers', label: '模擬考卷' },
  { href: '#how', label: '使用方式' },
  { href: '#features', label: '功能' },
];

const POINTS = [
  { Icon: IconClock, title: '比照企業筆試', text: '考試項目、題數與作答時間依企業筆試設計，各項分別計時，時間到自動交卷。' },
  { Icon: IconRefresh, title: '題目每次重新產生', text: '每種題型、每個難度都有大量題目，同一份考卷內不重複出現同一種題目。' },
  { Icon: IconChartBar, title: '逐題解析與弱項', text: '交卷後列出各項答對率、各題型與難度的表現，答錯的題目逐題解析。' },
  { Icon: IconLock, title: '不需註冊', text: '打開就能作答。作答紀錄只儲存在你的瀏覽器，不會上傳。' },
];

const STEPS = [
  { art: examScene, title: '選考卷與難度', text: '依應徵的產業選擇考卷，再選基礎、標準或進階。' },
  { art: resultScene, title: '限時作答，看結果', text: '各項依序作答。交卷後看答對率、弱項與逐題解析。' },
  { art: aptitudeScene, title: '針對弱項練習', text: '用分項練習加強單一項目，不限時、每題立即解析；再完成適性問卷。' },
];

/** 形象頁：第一次進站看到的介紹，進入練習後才是側欄式的工作畫面 */
export function LandingPage() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const sectionCount = ALL_SECTIONS.length;
  const go = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="landing">
      <header className="land-nav">
        <div className="land-inner flex h-16 items-center gap-6">
          <Link to="/" aria-label={SITE.name}><Logo /></Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="頁面內容">
            {LINKS.map((l) => <a key={l.href} href={l.href} onClick={(e) => go(e, l.href)} className="land-link">{l.label}</a>)}
            <Link to="/about" className="land-link">關於</Link>
          </nav>
          <Link to="/dashboard" className="btn btn-primary btn-sm ml-auto rounded-full px-4 md:ml-0">進入練習<IconArrowRight size={16} /></Link>
        </div>
      </header>

      {/* 主視覺 */}
      <section className="land-hero">
        <div className="land-inner grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-secondary px-3 py-1 text-sm font-semibold">
              <IconSchool size={16} />求職筆試練習
            </p>
            <h1 className="mt-5 text-[2rem] leading-tight font-bold whitespace-pre-line md:text-[2.75rem] xl:text-[3.25rem]">{SITE.headline}</h1>
            <p className="lead mt-5 max-w-xl">{SITE.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/tests/mock" className="btn btn-primary btn-lg">開始模擬考<IconArrowRight size={20} /></Link>
              <a href="#papers" onClick={(e) => go(e, '#papers')} className="btn btn-lg bg-base-100">看看有哪些考卷</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-ink/75">
              {['不需註冊', '作答後立即解析', '手機、電腦都能用'].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><IconCheck size={18} className="text-success" stroke={2.6} />{t}</li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <img src={puzzleScene} alt="" className="mx-auto w-full max-w-md lg:max-w-none" />
            <dl className="land-stats">
              <div><dt>完整考卷</dt><dd>{PAPERS.length} 份</dd></div>
              <div><dt>分項練習</dt><dd>{sectionCount} 項</dd></div>
              <div><dt>適性問卷</dt><dd>70 題</dd></div>
            </dl>
          </div>
        </div>
      </section>

      {/* 特色 */}
      <section className="land-band">
        <div className="land-inner grid gap-4 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:py-12">
          {POINTS.map(({ Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-field border-2 border-ink bg-base-100 shadow-[0_3px_0_var(--color-ink)]"><Icon size={22} stroke={1.8} /></span>
              <div>
                <p className="font-bold">{title}</p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 考卷 */}
      <section id="papers" className="land-section">
        <div className="land-inner">
          <LandHead eyebrow="模擬考卷" title="依應徵的產業，選一份完整的考卷" text="每份考卷包含該類職缺筆試會遇到的所有項目，依序作答、分別計時。" />
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {PAPERS.map(({ id, track, role }) => {
              const t = totals(role.sections);
              return (
                <Link key={id} to={`/tests/mock?exam=${id}`} className="card-line flex flex-col p-6 md:p-7">
                  <div className="flex items-center gap-4">
                    <img src={paperArt(track.id)} alt="" className="size-20 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="text-2xl font-bold">{role.name}</h3>
                      <p className="mt-1 flex flex-wrap gap-x-4 text-sm font-medium text-muted">
                        <span className="inline-flex items-center gap-1"><IconListNumbers size={16} />{role.sections.length} 項・{t.count} 題</span>
                        <span className="inline-flex items-center gap-1"><IconClock size={16} />{t.minutes} 分鐘</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink/75">{role.summary}</p>
                  <ol className="mt-4 flex flex-1 flex-wrap content-start gap-1.5">
                    {role.sections.map((x) => <li key={x.key} className="badge badge-ghost border-line">{x.name}</li>)}
                  </ol>
                  <span className="mt-6 inline-flex items-center gap-1 font-semibold text-primary">選擇這份考卷<IconArrowRight size={18} /></span>
                </Link>
              );
            })}
          </div>
          <div className="pick-grid mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {PLANNED_TRACKS.map((t) => (
              <div key={t.id} className="pick pick-off rounded-box !border-dashed !border-line" aria-disabled="true">
                <img src={paperArt(t.id)} alt="" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold leading-snug">{t.name}</span>
                  <span className="block text-xs">開發中</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 使用方式 */}
      <section id="how" className="land-section land-alt">
        <div className="land-inner">
          <LandHead eyebrow="使用方式" title="三個步驟，找出要加強的地方" />
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="panel flex items-center gap-4 p-5 md:flex-col md:items-stretch md:p-6">
                <img src={s.art} alt="" className="h-20 shrink-0 md:mx-auto md:h-36" />
                <div>
                <p className="flex items-center gap-2.5 text-lg font-bold md:mt-5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-sm text-white">{i + 1}</span>{s.title}
                </p>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink/75">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 功能 */}
      <section id="features" className="land-section">
        <div className="land-inner">
          <LandHead eyebrow="功能" title="從投履歷到面試" text="目前開放筆試的完整練習，履歷與面試的功能陸續推出。" />
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {FEATURES_BY_STAGE.map(({ stage, features }, i) => (
              <div key={stage.key} className="panel p-5 md:p-6">
                <p className="flex items-center gap-2.5">
                  <span className="grid size-7 place-items-center rounded-full border-2 border-ink text-sm font-bold">{i + 1}</span>
                  <span className="text-lg font-bold">{stage.name}</span>
                  <span className="text-sm text-muted">{stage.summary}</span>
                </p>
                <ul className="mt-4 space-y-3">
                  {features.map((f) => (
                    <li key={f.id}>
                      <Link to={f.nav?.[0]?.to ?? `/${f.id}`} className="flex gap-3 rounded-field p-2 transition-colors hover:bg-base-200">
                        {f.illustration ? <img src={f.illustration} alt="" className="size-12 shrink-0" /> : <f.Icon size={28} />}
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-semibold">
                            {f.name}
                            {f.status === 'building' ? <span className="nav-tag !ml-0">開發中</span> : <span className="text-xs font-semibold text-success">可使用</span>}
                          </span>
                          <span className="mt-0.5 block text-sm leading-snug text-muted">{f.summary}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 結尾 */}
      <section className="land-cta">
        <div className="land-inner flex flex-col items-start gap-6 py-12 md:flex-row md:items-center md:justify-between md:py-14">
          <div>
            <p className="text-2xl font-bold text-white md:text-3xl" style={{ fontFamily: 'var(--font-serif)' }}>先做一份模擬考，看看自己的程度</p>
            <p className="mt-2 flex items-center gap-2 text-white/70"><IconDeviceLaptop size={18} />手機、電腦都能作答，不需註冊。</p>
          </div>
          <Link to="/tests/mock" className="btn btn-secondary btn-lg shrink-0">開始模擬考<IconArrowRight size={20} /></Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function LandHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-bold tracking-wider text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold md:text-[2rem]">{title}</h2>
      {text && <p className="lead mt-3">{text}</p>}
    </div>
  );
}
