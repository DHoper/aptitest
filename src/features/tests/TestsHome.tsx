import { useState } from 'react';
import { Link } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { ALL_SECTIONS, JUDGMENT_SECTION, TARGETS, TOTAL_COUNT, TOTAL_MINUTES, type TargetKey } from '../../gen/sections';
import { SECTION_ICONS } from './sectionIcons';
import { loadHistory, pct } from './session';
import { ChoiceCard, FieldLabel, Meta, MetaRow, PageHeader, SectionHead, SplitCard } from '../../ui/layout';

export function TestsHome() {
  const [target, setTarget] = useState<TargetKey>('general');
  const [withJ, setWithJ] = useState(false);
  const history = loadHistory().slice(0, 6);
  return (
    <div className="space-y-12 md:space-y-14">
      <PageHeader title="職能測驗" lead="企業招募時常用的能力測驗：六個能力分測驗，加上情境判斷。可以只練其中一項，也可以做一次完整的計時模擬考。題目每次都會重新產生。" />

      <SplitCard
        panelWidth="25rem"
        main={
          <>
            <MetaRow>
              <span className="badge badge-secondary border-ink">模擬考</span>
              <Meta icon={IconListNumbers}>{TOTAL_COUNT + (withJ ? JUDGMENT_SECTION.count : 0)} 題</Meta>
              <Meta icon={IconClock}>{TOTAL_MINUTES + (withJ ? JUDGMENT_SECTION.minutes : 0)} 分鐘</Meta>
            </MetaRow>
            <h2 id="mock-title" className="mt-3 text-xl font-bold md:text-2xl">完整計時模擬考</h2>
            <p className="lead mt-2">和正式測驗一樣，各項依序作答，每一項都有時間限制，時間到自動交卷。中間不能暫停，建議找一段完整、不會被打擾的時間。</p>
            <ol className="mt-6 grid gap-x-8 gap-y-2 border-t-2 border-line pt-5 text-[0.9375rem] sm:grid-cols-2">
              {(withJ ? ALL_SECTIONS : ALL_SECTIONS.filter((x) => x.key !== JUDGMENT_SECTION.key)).map((x, i) => (
                <li key={x.key} className="flex items-baseline gap-3">
                  <span className="w-4 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
                  <span className="flex-1 font-medium">{x.name}</span>
                  <span className="text-sm text-muted tabular-nums">{x.count} 題・{x.minutes} 分</span>
                </li>
              ))}
            </ol>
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
            <fieldset>
              <FieldLabel>加考項目</FieldLabel>
              <ChoiceCard type="checkbox" checked={withJ} onChange={setWithJ} title="情境判斷" aside={`${JUDGMENT_SECTION.count} 題・${JUDGMENT_SECTION.minutes} 分`} desc="管理、行政、客服等職缺常考，放在六項之後。" />
            </fieldset>
            <Link to={`/tests/mock/${target}${withJ ? '?judgment=1' : ''}`} className="btn btn-primary btn-lg mt-auto w-full">
              <IconPlayerPlay size={20} />開始模擬考
            </Link>
          </div>
        }
      />

      <section>
        <SectionHead title="分項練習" desc="選一項、選難度，不計時。每題作答後可以馬上看解析。" />
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_SECTIONS.map((x, i) => (
            <Link key={x.key} to={`/tests/${x.key}`} className="card-line flex flex-col p-5 md:p-6">
              <img src={SECTION_ICONS[x.key]} alt="" className="size-14" />
              <h3 className="mt-4 text-lg font-bold"><span className="mr-1.5 text-muted">{i + 1}.</span>{x.name}</h3>
              <MetaRow className="mt-1 text-muted">
                <Meta icon={IconListNumbers}>{x.count} 題</Meta>
                <Meta icon={IconClock}>{x.minutes} 分鐘</Meta>
              </MetaRow>
              <p className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-ink/70">{x.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {x.types.map((t) => <span key={t} className="badge badge-ghost badge-sm border-line">{t}</span>)}
              </div>
              <span className="mt-4 inline-flex items-center gap-1 border-t-2 border-line pt-4 text-sm font-semibold text-primary">
                選難度開始練習 <IconArrowRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        <p className="desc mt-5 text-sm">前六項的題數與作答時間，參考 104 職業智力測驗公布的測驗結構。情境判斷不在 104 的測驗中，題數與時間是我們另外訂的。</p>
      </section>

      {history.length > 0 && (
        <section>
          <SectionHead title="最近的成績" desc="只存在這台裝置的瀏覽器裡。" />
          <ul className="mt-5 divide-y-2 divide-line overflow-hidden rounded-box border-2 border-line bg-base-100">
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
