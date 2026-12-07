import { Link } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers } from '@tabler/icons-react';
import { SECTIONS, TOTAL_MINUTES } from '../../gen/sections';

const TOTAL_COUNT = SECTIONS.reduce((s, x) => s + x.count, 0);

export function TestsHome() {
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl font-bold">職能測驗</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/75">
          企業招募時常用的能力測驗，共六個分測驗，每一項都限時作答。題目每次都會重新產生，可以反覆練習。
        </p>
      </header>

      <section className="card-line grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
        <div>
          <span className="badge badge-secondary border-ink">完整測驗</span>
          <h2 className="mt-3 text-2xl font-bold">六項依序作答</h2>
          <p className="mt-2 text-ink/70">和正式測驗一樣，六個分測驗連續進行，中間不能暫停。建議找一段完整、不會被打擾的時間。</p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-medium">
            <span className="inline-flex items-center gap-1.5"><IconListNumbers size={18} />{TOTAL_COUNT} 題</span>
            <span className="inline-flex items-center gap-1.5"><IconClock size={18} />{TOTAL_MINUTES} 分鐘</span>
          </div>
        </div>
        <div className="tooltip" data-tip="作答畫面製作中">
          <button className="btn btn-primary btn-lg" disabled>開始完整測驗</button>
        </div>
      </section>

      <section>
        <h2 className="font-serif text-2xl font-bold">分項練習</h2>
        <p className="mt-2 text-muted">只練其中一項。點進去可以先看題型說明和範例。</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((s, i) => (
            <Link key={s.key} to={`/tests/${s.key}`} className="card-line flex flex-col p-6">
              <div className="flex items-center justify-between">
                <span className="icon-tile size-10 bg-base-100 font-bold">{i + 1}</span>
                <span className="text-sm font-medium text-muted">{s.count} 題・{s.minutes} 分鐘</span>
              </div>
              <h3 className="mt-4 text-xl font-bold">{s.name}</h3>
              <p className="mt-2 flex-1 leading-relaxed text-ink/70">{s.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {s.types.map((t) => <span key={t} className="badge badge-ghost border-line">{t}</span>)}
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                題型說明與範例 <IconArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">各分測驗的題數與作答時間，參考 104 職業智力測驗公布的測驗結構。</p>
      </section>
    </div>
  );
}
