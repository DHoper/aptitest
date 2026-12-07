import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { IconArrowDownRight, IconArrowUpRight, IconChevronDown, IconRefresh } from '@tabler/icons-react';
import { LEVEL_NAME, type Level } from '../../engine/core';
import { QuestionView } from '../../question/QuestionView';
import { getCurrent, mmss, pct, previousOf, score, type ResultSummary, type SectionRun, type SectionScore } from './session';
import { SECTION_ICONS } from './sectionIcons';
import resultScene from '../../assets/scenes/result.webp';
import { ProgressBar, Tabs } from '../../ui/layout';
import { Empty, Page, Panel } from '../../ui/page';
import emptyScene from '../../assets/scenes/empty.webp';

export function ResultPage() {
  const [view, setView] = useState<'score' | 'review'>('score');
  const session = getCurrent();
  const result = useMemo(() => (session ? score(session) : null), [session]);
  if (!session || !result) {
    return (
      <Page title="作答結果" back={{ to: '/tests/history', label: '成績紀錄' }}>
        <Panel>
          <Empty art={emptyScene} title="沒有作答結果" text="重新整理頁面後，逐題解析不會保留。歷次成績請至成績紀錄查看。"
            action={<Link to="/tests/history" className="btn btn-primary">成績紀錄</Link>} />
        </Panel>
      </Page>
    );
  }
  const prev = previousOf(result);
  const wrongCount = result.total - result.correct;
  const again = session.mode === 'mock' ? `/tests/mock/${session.target}?exam=${session.exam}${session.only ? `&only=${session.only.join(',')}` : ''}` : `/tests/practice/${session.sections[0].def.key}/${session.level}`;
  const back = session.mode === 'mock' ? { to: '/tests/mock', label: '模擬考' } : { to: `/tests/practice/${session.sections[0].def.key}`, label: '分項練習' };
  const cta = <Link to={again} className="btn btn-primary"><IconRefresh size={18} />{session.mode === 'mock' ? '再考一次' : '再練一次'}</Link>;

  return (
    <Page title="作答結果" sub={`${result.label}・${new Date(result.finishedAt).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}`} back={back} cta={cta}>
      <div className="grid gap-4 lg:gap-6">
        <Panel>
          <div className="flex items-center gap-5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-muted lg:hidden">{result.label}</p>
              <p className="text-2xl font-bold md:text-3xl">答對 {result.correct} 題<span className="text-lg font-semibold text-muted">，共 {result.total} 題</span></p>
              <p className="mt-1 text-[0.9375rem]">
                整體答對率 <b className="tabular-nums">{pct(result)}%</b>
                {prev && <Delta now={pct(result)} before={pct(prev)} />}
              </p>
              <ProgressBar className="mt-3 max-w-md" value={pct(result)} max={100} tone={pct(result) >= 70 ? 'success' : pct(result) >= 40 ? 'primary' : 'error'} />
              {session.mode === 'mock' && <p className="mt-3 text-sm text-muted">正式測驗以常模換算百分等級；此處僅提供答對率，供練習參考。</p>}
            </div>
            <img src={resultScene} alt="" className="hidden h-32 shrink-0 sm:block" />
          </div>
        </Panel>

        <section className="panel">
          <div className="px-3 pt-1 md:px-4"><Tabs label="結果" value={view} onChange={setView} items={[{ key: 'score', label: '各項表現' }, { key: 'review', label: '逐題解析', count: wrongCount }]} /></div>
          <div key={view} className="enter p-4 md:p-6">
            {view === 'score' ? (
              <ul className="rows overflow-hidden rounded-field border-2 border-line">
                {result.sections.map((s) => <SectionRow key={s.key} s={s} prev={prev?.sections.find((x) => x.key === s.key)} />)}
              </ul>
            ) : (
              <Review sessionSections={session.sections} />
            )}
          </div>
        </section>
      </div>
    </Page>
  );
}

function Delta({ now, before }: { now: number; before: number }) {
  const d = now - before;
  if (d === 0) return <span className="ml-2 text-sm text-muted">（與上次相同）</span>;
  return (
    <span className={`ml-2 inline-flex items-center gap-0.5 text-sm font-semibold ${d > 0 ? 'text-success' : 'text-error'}`}>
      {d > 0 ? <IconArrowUpRight size={16} /> : <IconArrowDownRight size={16} />}比上次{d > 0 ? '進步' : '退步'} {Math.abs(d)}%
    </span>
  );
}

function Bar({ value }: { value: number }) {
  return <ProgressBar value={value} max={100} tone={value >= 70 ? 'success' : value >= 40 ? 'primary' : 'error'} />;
}

/** 各項表現：一列一項，點開看各題型與各難度 */
function SectionRow({ s, prev }: { s: SectionScore; prev?: SectionScore }) {
  const p = pct(s);
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 hover:bg-base-200/60 md:gap-4 md:px-5 [&::-webkit-details-marker]:hidden">
          <img src={SECTION_ICONS[s.key as keyof typeof SECTION_ICONS]} alt="" className="size-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-bold">{s.name}</span>
              <span className="text-lg font-bold tabular-nums">{p}%</span>
            </div>
            <Bar value={p} />
            <p className="mt-1.5 text-xs text-muted tabular-nums">
              答對 {s.correct}／{s.total}・作答 {s.answered} 題・用時 {mmss(s.seconds)}{s.minutes ? `／${s.minutes}:00` : ''}{s.timedOut ? '・時間到' : ''}
              {prev && <Delta now={p} before={pct(prev)} />}
            </p>
          </div>
          <IconChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t-2 border-line bg-base-200/40 px-4 py-4 md:px-5">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
            {Object.entries(s.byType).map(([type, t]) => (
              <div key={type} className="flex justify-between gap-3"><dt className="text-muted">{type}</dt><dd className="tabular-nums">{t.correct}／{t.total}</dd></div>
            ))}
            {(Object.keys(s.byLevel) as unknown as Level[]).length > 1 && (Object.entries(s.byLevel) as [string, { correct: number; total: number }][]).map(([lv, t]) => (
              <div key={lv} className="flex justify-between gap-3"><dt className="text-muted">{LEVEL_NAME[Number(lv) as Level]}題</dt><dd className="tabular-nums">{t.correct}／{t.total}</dd></div>
            ))}
          </dl>
          {s.answered < s.total && s.key !== 'speed' && <p className="mt-3 text-sm text-muted">{s.total - s.answered} 題未作答。答錯不倒扣，時間將到時建議每題都先作答。</p>}
        </div>
      </details>
    </li>
  );
}

function Review({ sessionSections }: { sessionSections: SectionRun[] }) {
  const [onlyWrong, setOnlyWrong] = useState(true);
  const [open, setOpen] = useState(sessionSections[0]?.def.key ?? '');
  const sec = sessionSections.find((r) => r.def.key === open) ?? sessionSections[0];
  const [shown, setShown] = useState(5);
  const all = sec.questions.map((q, i) => ({ q, i, a: sec.answers[i] })).filter((x) => !onlyWrong || x.a !== x.q.answer);
  const items = all.slice(0, shown);
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {sessionSections.length > 1 ? (
          <div className="chips min-w-0 flex-1" role="tablist" aria-label="測驗項目">
            {sessionSections.map((r) => (
              <button key={r.def.key} type="button" role="tab" aria-selected={r.def.key === sec.def.key} className={`chip ${r.def.key === sec.def.key ? 'chip-on' : ''}`} onClick={() => { setOpen(r.def.key); setShown(5); }}>{r.def.name}</button>
            ))}
          </div>
        ) : <span />}
        <label className="flex cursor-pointer items-center gap-2 text-[0.9375rem]">
          <input type="checkbox" className="toggle toggle-primary toggle-sm" checked={onlyWrong} onChange={(e) => { setOnlyWrong(e.target.checked); setShown(5); }} />
          只顯示答錯與未作答
        </label>
      </div>
      <p className="mt-3 text-sm text-muted">{all.length ? `共 ${all.length} 題。` : ''}重新整理頁面後不會保留。</p>
      <div className="mt-4 space-y-4">
        {items.length === 0 && <p className="well p-6 text-center text-muted">本項全部答對。</p>}
        {items.map(({ q, i, a }) => (
          <article key={q.id} className="rounded-box border-2 border-line p-4 md:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="badge badge-neutral">第 {i + 1} 題</span>
              <span className="badge badge-ghost border-line">{q.type}</span>
              <span className="badge badge-ghost border-line">{LEVEL_NAME[q.level]}</span>
              {a === null ? <span className="badge badge-warning">未作答</span> : a === q.answer ? <span className="badge badge-success">答對</span> : <span className="badge badge-error">答錯</span>}
            </div>
            <QuestionView q={q} selected={a} reveal still />
          </article>
        ))}
        {all.length > shown && (
          <button className="btn w-full bg-base-100" onClick={() => setShown((n) => n + 5)}>再顯示 {Math.min(5, all.length - shown)} 題（還有 {all.length - shown} 題）</button>
        )}
      </div>
    </section>
  );
}

export type { ResultSummary };
