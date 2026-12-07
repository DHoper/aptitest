import { Link } from 'react-router';
import { IconArrowRight, IconClockHour4, IconTargetArrow, IconUserCheck } from '@tabler/icons-react';
import { ALL_SECTIONS } from '../features/tests/catalog';
import { IDEAL, ITEMS as APTITUDE_ITEMS, PAIRS } from '../features/tests/aptitude/bank';
import { FEATURES_BY_STAGE } from '../features/registry';
import { SITE } from '../config/site';
import { SectionHead } from '../ui/layout';
import puzzleScene from '../assets/scenes/puzzle.webp';


const TYPE_COUNT = new Set(ALL_SECTIONS.flatMap((s) => s.types)).size;
const STATS = [
  { value: `${ALL_SECTIONS.length} 項`, label: '測驗項目' },
  { value: `${TYPE_COUNT} 種`, label: '題型' },
  { value: '50 題以上', label: '每種題型、每個難度' },
  { value: `${APTITUDE_ITEMS.length + PAIRS.length + IDEAL.length} 題`, label: '適性問卷' },
];
const WAYS = [
  { Icon: IconClockHour4, title: '完整模擬考', text: '依應徵產業組成考卷，各項限時作答，完成後提供答對率與逐題解析。', to: '/tests', cta: '選擇考卷' },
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

      <section aria-label="題庫概況" className="grid grid-cols-2 gap-px overflow-hidden rounded-box border-2 border-line bg-line lg:grid-cols-4">
        {STATS.map((x) => (
          <div key={x.label} className="bg-base-100 px-5 py-5 md:px-6">
            <p className="font-serif text-2xl font-bold tabular-nums md:text-3xl">{x.value}</p>
            <p className="mt-1 text-sm text-muted">{x.label}</p>
          </div>
        ))}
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
        <SectionHead title="三種練習方式" desc="建議先以分項練習熟悉題型，再以模擬考檢驗整體表現。" />
        <div className="mt-6 grid gap-5 md:grid-cols-3">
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
