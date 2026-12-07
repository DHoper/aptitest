import { useState } from 'react';
import { Link } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { ALL_SECTIONS, JUDGMENT_SECTION, TARGETS, TOTAL_COUNT, TOTAL_MINUTES, type TargetKey } from '../../gen/sections';
import { SECTION_ICONS } from './sectionIcons';
import { loadHistory, pct } from './session';

export function TestsHome() {
  const [target, setTarget] = useState<TargetKey>('general');
  const [withJ, setWithJ] = useState(false);
  const history = loadHistory().slice(0, 6);
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-2xl font-bold md:text-3xl">職能測驗</h1>
        <p className="lead mt-3 max-w-2xl">企業招募時常用的能力測驗：六個能力分測驗，加上情境判斷。可以只練其中一項，也可以做一次完整的計時模擬考。題目每次都會重新產生。</p>
      </header>

      <section className="card-line p-5 md:p-8" aria-labelledby="mock-title">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-secondary border-ink">模擬考</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium"><IconListNumbers size={18} />{TOTAL_COUNT + (withJ ? JUDGMENT_SECTION.count : 0)} 題</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium"><IconClock size={18} />{TOTAL_MINUTES + (withJ ? JUDGMENT_SECTION.minutes : 0)} 分鐘</span>
        </div>
        <h2 id="mock-title" className="mt-3 text-xl font-bold md:text-2xl">六項依序作答，完整計時</h2>
        <p className="lead mt-2">和正式測驗一樣，每一項都有時間限制，時間到自動交卷，題目由易到難。中間不能暫停，建議找一段完整、不會被打擾的時間。</p>

        <fieldset className="mt-5">
          <legend className="mb-3 font-semibold">你要應徵的職缺</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(TARGETS) as TargetKey[]).map((k) => (
              <label key={k} className={`flex cursor-pointer gap-3 rounded-box border-2 p-4 transition-colors ${target === k ? 'border-primary bg-primary/10' : 'border-line bg-base-100'}`}>
                <input type="radio" name="target" className="radio radio-primary mt-0.5" checked={target === k} onChange={() => setTarget(k)} />
                <span>
                  <span className="block font-bold">{TARGETS[k].name}</span>
                  <span className="mt-0.5 block text-sm text-muted">{TARGETS[k].summary}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="checkbox checkbox-primary mt-0.5" checked={withJ} onChange={(e) => setWithJ(e.target.checked)} />
          <span>
            <span className="font-semibold">加考情境判斷</span>（{JUDGMENT_SECTION.count} 題、{JUDGMENT_SECTION.minutes} 分鐘）
            <span className="block text-sm text-muted">管理、行政、客服等職缺常考，放在六項之後。</span>
          </span>
        </label>
        <Link to={`/tests/mock/${target}${withJ ? '?judgment=1' : ''}`} className="btn btn-primary btn-lg mt-6 w-full sm:w-auto">
          <IconPlayerPlay size={20} />開始模擬考
        </Link>
      </section>

      <section>
        <h2 className="font-serif text-xl font-bold md:text-2xl">分項練習</h2>
        <p className="mt-2 text-muted">選一項、選難度，不計時。每題作答後可以馬上看解析。</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_SECTIONS.map((s, i) => (
            <Link key={s.key} to={`/tests/${s.key}`} className="card-line flex flex-col p-5 md:p-6">
              <div className="flex items-start justify-between">
                <img src={SECTION_ICONS[s.key]} alt="" className="size-16 md:size-[72px]" />
                <span className="text-sm font-medium text-muted">{s.count} 題・{s.minutes} 分鐘</span>
              </div>
              <h3 className="mt-4 text-xl font-bold"><span className="mr-1.5 text-muted">{i + 1}.</span>{s.name}</h3>
              <p className="mt-2 flex-1 leading-relaxed text-ink/70">{s.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {s.types.map((t) => <span key={t} className="badge badge-ghost border-line">{t}</span>)}
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                選難度開始練習 <IconArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">前六項的題數與作答時間，參考 104 職業智力測驗公布的測驗結構。情境判斷不在 104 的測驗中，題數與時間是我們另外訂的。</p>
      </section>

      {history.length > 0 && (
        <section>
          <h2 className="font-serif text-xl font-bold md:text-2xl">最近的成績</h2>
          <p className="mt-2 text-muted">只存在這台裝置的瀏覽器裡。</p>
          <ul className="mt-4 divide-y-2 divide-line overflow-hidden rounded-box border-2 border-line bg-base-100">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span>
                  <span className="font-semibold">{h.label}</span>
                  <span className="ml-2 text-sm text-muted">{new Date(h.finishedAt).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short' })}</span>
                </span>
                <span className="tabular-nums"><b>{pct(h)}%</b><span className="ml-1 text-sm text-muted">（{h.correct}／{h.total}）</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
