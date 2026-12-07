import { Link } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconTargetArrow, IconUserCheck } from '@tabler/icons-react';
import { EXAM_TRACKS, examId } from '../features/tests/catalog';
import { FEATURES_BY_STAGE } from '../features/registry';
import { SITE } from '../config/site';
import { Meta, MetaRow, SectionHead } from '../ui/layout';
import puzzleScene from '../assets/scenes/puzzle.webp';


const PAPERS = EXAM_TRACKS.flatMap((track) => track.roles.map((role) => ({ id: examId(track.id, role.id), track, role })));
const WAYS = [
  { Icon: IconTargetArrow, title: '分項練習', text: '選擇單一項目與難度，不限時。每題作答後即時顯示答案與解析。', to: '/tests?tab=practice', cta: '選擇項目' },
  { Icon: IconUserCheck, title: '適性問卷', text: '企業常用的工作性格問卷，結果呈現七個面向的傾向與作答一致性。', to: '/tests?tab=aptitude', cta: '查看說明' },
];

export function HomePage() {
  return (
    <div className="space-y-12 md:space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-[1.75rem] leading-snug font-bold whitespace-pre-line md:text-[2.4rem] md:leading-tight xl:text-[2.6rem]">{SITE.headline}</h1>
          <p className="lead mt-5 max-w-xl">{SITE.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tests" className="btn btn-primary btn-lg w-full sm:w-auto">
              開始職能測驗
              <IconArrowRight size={20} />
            </Link>
            <a href="#features" className="btn btn-lg w-full bg-base-100 sm:w-auto" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>
              瀏覽所有功能
            </a>
          </div>
        </div>
        <img src={puzzleScene} alt="一個人正把三角形拼圖放進圖形題目板" className="mx-auto w-full max-w-[26rem] lg:max-w-[30rem] 2xl:max-w-[34rem]" />
      </section>

      <section>
        <SectionHead title="模擬考卷" desc="依應徵產業選擇考卷，題目與時間比照企業筆試。" />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {PAPERS.map(({ id, track, role }) => {
            const count = role.sections.reduce((n, x) => n + x.count, 0), minutes = role.sections.reduce((n, x) => n + x.minutes, 0);
            return (
              <Link key={id} to={`/tests?exam=${id}`} className="card-line flex flex-col p-5 md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-xl font-bold">{track.id === 'general' ? '通用模擬考' : `${track.name}模擬考`}</h3>
                  <MetaRow className="shrink-0 text-muted">
                    <Meta icon={IconListNumbers}>{count} 題</Meta>
                    <Meta icon={IconClock}>{minutes} 分鐘</Meta>
                  </MetaRow>
                </div>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink/70">{role.summary}</p>
                <ol className="mt-4 flex flex-1 flex-wrap content-start gap-1.5">
                  {role.sections.map((x) => <li key={x.key} className="badge badge-ghost border-line">{x.name}</li>)}
                </ol>
                <span className="mt-5 inline-flex items-center gap-1 border-t-2 border-line pt-4 text-sm font-semibold text-primary">選擇難度並開始<IconArrowRight size={16} /></span>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="features" className="scroll-mt-28">
        <SectionHead title="從投履歷到面試" desc="依求職的三個階段整理。目前開放職能測驗，其他功能陸續推出。" />
        <div className="mt-6 grid gap-8 lg:grid-cols-3 lg:gap-6 2xl:gap-8">
          {FEATURES_BY_STAGE.map(({ stage, features }, si) => (
            <div key={stage.key}>
              <div className="flex items-center gap-3 border-b-2 border-ink pb-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white">{si + 1}</span>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold leading-tight">{stage.name}</h3>
                  <p className="text-sm text-muted">{stage.summary}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {features.map((f) => {
                  const ready = f.status === 'available';
                  return (
                    <Link key={f.id} to={`/${f.id}`} className="card-line flex gap-4 p-4 md:p-5">
                      {f.illustration ? (
                        <img src={f.illustration} alt="" className="size-14 shrink-0 2xl:size-16" />
                      ) : (
                        <span className="icon-tile size-12 shrink-0 bg-base-100"><f.Icon size={24} stroke={1.9} /></span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-lg font-bold">{f.name}</h4>
                          {ready ? <span className="badge badge-secondary badge-sm border-ink">可以使用</span> : <span className="badge badge-ghost badge-sm border-line text-muted">開發中</span>}
                        </div>
                        <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">{f.summary}</p>
                        <span className={`mt-2 inline-flex items-center gap-1 text-sm font-semibold ${ready ? 'text-primary' : 'text-muted'}`}>
                          {ready ? '進入' : '查看內容'}
                          <IconArrowRight size={16} />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionHead title="其他練習" desc="先以分項練習熟悉題型，再以模擬考檢驗整體表現。" />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {WAYS.map((x) => (
            <Link key={x.title} to={x.to} className="card-line flex flex-col p-5 md:p-6">
              <span className="icon-tile size-11 bg-base-100"><x.Icon size={22} stroke={1.9} /></span>
              <h3 className="mt-4 text-lg font-bold">{x.title}</h3>
              <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-ink/70">{x.text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">{x.cta}<IconArrowRight size={16} /></span>
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}
