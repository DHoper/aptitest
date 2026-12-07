import { Link } from 'react-router';
import { IconArrowRight, IconDeviceLaptop } from '@tabler/icons-react';
import { FEATURES } from '../features/registry';
import { PLANNED_TRACKS } from '../core/tracks';
import { SITE } from '../config/site';
import { Board, CellFig, type Cell } from '../engine/draw';

// 首頁插圖：和題目同一套圖形畫成的九宮格
const HERO: (Cell | null)[] = [
  { shape: 'circle', count: 1, fill: 'blue' }, { shape: 'square', count: 2, fill: 'yellow' }, { shape: 'triangle', count: 3, fill: 'white' },
  { shape: 'square', count: 1, fill: 'yellow' }, { shape: 'triangle', count: 2, fill: 'white' }, { shape: 'circle', count: 3, fill: 'blue' },
  { shape: 'triangle', count: 1, fill: 'white' }, { shape: 'circle', count: 2, fill: 'blue' }, null,
];

export function HomePage() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="font-serif text-3xl leading-snug font-bold whitespace-pre-line md:text-[2.4rem] md:leading-tight xl:text-[2.6rem]">{SITE.headline}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink/75">{SITE.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tests" className="btn btn-primary btn-lg">
              開始職能測驗
              <IconArrowRight size={20} />
            </Link>
            <a href="#features" className="btn btn-lg bg-base-100" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>
              看看有哪些功能
            </a>
          </div>
        </div>
        <div className="card-line mx-auto w-full max-w-sm p-6" aria-hidden>
          <p className="mb-4 text-sm font-medium text-muted">空格處應填入下列哪一個圖形？</p>
          <div className="flex justify-center">
            <Board cols={3} cell={92} cells={HERO.map((c, i) => (c ? <CellFig key={i} c={c} /> : null))} />
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24">
        <h2 className="font-serif text-2xl font-bold">功能</h2>
        <p className="mt-2 text-muted">第一版先開放職能測驗，其他功能陸續上線。</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const ready = f.status === 'available';
            return (
              <Link key={f.id} to={`/${f.id}`} className="card-line flex flex-col p-6">
                <div className="flex items-start justify-between">
                  <span className={`icon-tile size-12 ${ready ? 'bg-primary text-primary-content' : 'bg-base-100 text-ink'}`}>
                    <f.Icon size={24} stroke={1.9} />
                  </span>
                  {ready ? <span className="badge badge-secondary border-ink">可以使用</span> : <span className="badge badge-ghost border-line text-muted">開發中</span>}
                </div>
                <h3 className="mt-5 text-xl font-bold">{f.name}</h3>
                <p className="mt-2 flex-1 leading-relaxed text-ink/70">{f.summary}</p>
                <span className={`mt-5 inline-flex items-center gap-1 text-sm font-semibold ${ready ? 'text-primary' : 'text-muted'}`}>
                  {ready ? '進入' : '查看預計內容'}
                  <IconArrowRight size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="card-line p-6">
          <h2 className="font-serif text-xl font-bold">職業模組</h2>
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
        <div className="card-line p-6">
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
