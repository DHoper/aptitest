import { Link } from 'react-router';
import { IconArrowRight, IconDeviceLaptop } from '@tabler/icons-react';
import { FEATURES_BY_STAGE } from '../features/registry';
import { PLANNED_TRACKS } from '../core/tracks';
import { SITE } from '../config/site';
import puzzleScene from '../assets/scenes/puzzle.webp';
import tracksArt from '../assets/icons/tracks.webp';


export function HomePage() {
  return (
    <div className="space-y-12 md:space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="font-serif text-[1.75rem] leading-snug font-bold whitespace-pre-line md:text-[2.4rem] md:leading-tight xl:text-[2.6rem]">{SITE.headline}</h1>
          <p className="lead mt-5 max-w-xl">{SITE.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tests" className="btn btn-primary btn-lg w-full sm:w-auto">
              開始職能測驗
              <IconArrowRight size={20} />
            </Link>
            <a href="#features" className="btn btn-lg w-full bg-base-100 sm:w-auto" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>
              看看有哪些功能
            </a>
          </div>
        </div>
        <img src={puzzleScene} alt="一個人正把三角形拼圖放進圖形題目板" className="mx-auto w-full max-w-[26rem] lg:max-w-[30rem] 2xl:max-w-[34rem]" />
      </section>

      <section id="features" className="scroll-mt-28">
        <h2 className="font-serif text-xl font-bold md:text-2xl">從投履歷到面試</h2>
        <p className="mt-2 text-muted">依求職的三個階段整理。第一版先開放職能測驗，其他功能陸續上線。</p>
        <div className="mt-6 grid gap-8 lg:grid-cols-3 lg:gap-6 2xl:gap-8">
          {FEATURES_BY_STAGE.map(({ stage, features }, si) => (
            <div key={stage.key}>
              <div className="flex items-center gap-3 border-b-2 border-ink pb-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white">{si + 1}</span>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg font-bold leading-tight">{stage.name}</h3>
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
                          {ready ? '進入' : '查看預計內容'}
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

      <section className="grid gap-5 md:grid-cols-2">
        <div className="card-line p-5 md:p-6">
          <div className="flex items-center gap-3">
            <img src={tracksArt} alt="" className="size-14" />
            <h2 className="font-serif text-xl font-bold">職業模組</h2>
          </div>
          <p className="mt-2 leading-relaxed text-ink/70">
            目前所有內容都是各行各業通用的。之後會依職業加上專屬內容，例如該職業常考的實作題、常被問的面試問題，選好職業就會出現在各功能裡。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="badge badge-secondary border-ink">通用（目前）</span>
            {PLANNED_TRACKS.map((t) => (
              <span key={t} className="badge badge-ghost border-line text-muted">{t}・開發中</span>
            ))}
          </div>
        </div>
        <div className="card-line p-5 md:p-6">
          <div className="flex items-center gap-3">
            <IconDeviceLaptop size={24} stroke={1.8} />
            <h2 className="font-serif text-xl font-bold">不用註冊就能用</h2>
          </div>
          <p className="mt-2 leading-relaxed text-ink/70">
            目前以訪客身分使用，作答紀錄只存在這台裝置的瀏覽器裡，不會上傳。會員功能上線後，可以把紀錄同步到帳號。
          </p>
        </div>
      </section>
    </div>
  );
}
