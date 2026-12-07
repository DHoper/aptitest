import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { IconArrowDownRight, IconArrowUpRight, IconRefresh } from '@tabler/icons-react';
import { LEVEL_NAME, type Level } from '../../engine/core';
import { QuestionView } from '../../question/QuestionView';
import { getCurrent, mmss, pct, previousOf, score, type ResultSummary, type SectionRun, type SectionScore } from './session';
import { SECTION_ICONS } from './sectionIcons';

export function ResultPage() {
  const session = getCurrent();
  const result = useMemo(() => (session ? score(session) : null), [session]);
  if (!session || !result) {
    return (
      <div className="mx-auto max-w-xl card-line p-6 text-center md:p-8">
        <h1 className="text-2xl font-bold">沒有可以顯示的結果</h1>
        <p className="lead mt-3">重新整理頁面後，逐題檢討的內容就不會保留。歷次成績可以在職能測驗首頁查看。</p>
        <Link to="/tests" className="btn btn-primary mt-6">回職能測驗</Link>
      </div>
    );
  }
  const prev = previousOf(result);
  const again = session.mode === 'mock' ? `/tests/mock/${session.target}?exam=${session.exam}${session.extras?.length ? `&extra=${session.extras.join(',')}` : ''}` : `/tests/practice/${session.sections[0].def.key}/${session.level}`;

  return (
    <div className="space-y-8">
      <header className="card-line grid gap-6 p-5 md:grid-cols-[1fr_auto] md:items-center md:p-8">
        <div>
          <p className="text-sm font-semibold text-muted">{result.label}・{new Date(result.finishedAt).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <h1 className="mt-1 text-2xl font-bold md:text-3xl">答對 {result.correct} 題，共 {result.total} 題</h1>
          <p className="lead mt-2">
            整體答對率 {pct(result)}%
            {prev && <Delta now={pct(result)} before={pct(prev)} />}
          </p>
          {session.mode === 'mock' && (
            <p className="mt-3 text-sm text-muted">正式測驗會拿你的成績和大量受測者比較，算出百分等級。這裡沒有那份比較資料，所以只顯示答對率，請把它當作練習的參考。</p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to={again} className="btn btn-primary"><IconRefresh size={18} />{session.mode === 'mock' ? '再考一次' : '再練一次'}</Link>
          <Link to="/tests" className="btn bg-base-100">回職能測驗</Link>
        </div>
      </header>

      <section>
        <h2 className="text-xl font-bold md:text-2xl">各項表現</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {result.sections.map((s) => <SectionCard key={s.key} s={s} prev={prev?.sections.find((x) => x.key === s.key)} />)}
        </div>
      </section>

      <Review sessionSections={session.sections} />
    </div>
  );
}

function Delta({ now, before }: { now: number; before: number }) {
  const d = now - before;
  if (d === 0) return <span className="ml-2 text-sm text-muted">（和上次一樣）</span>;
  return (
    <span className={`ml-2 inline-flex items-center gap-0.5 text-sm font-semibold ${d > 0 ? 'text-success' : 'text-error'}`}>
      {d > 0 ? <IconArrowUpRight size={16} /> : <IconArrowDownRight size={16} />}比上次{d > 0 ? '進步' : '退步'} {Math.abs(d)}%
    </span>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full border border-ink/20 bg-base-200" aria-hidden>
      <div className={`h-full ${value >= 70 ? 'bg-success' : value >= 40 ? 'bg-primary' : 'bg-error'}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function SectionCard({ s, prev }: { s: SectionScore; prev?: SectionScore }) {
  const p = pct(s);
  return (
    <article className="card-line p-5">
      <div className="flex items-center gap-3">
        <img src={SECTION_ICONS[s.key as keyof typeof SECTION_ICONS]} alt="" className="size-12" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold">{s.name}</h3>
          <p className="text-sm text-muted tabular-nums">
            答對 {s.correct}／{s.total}・作答 {s.answered} 題・用時 {mmss(s.seconds)}{s.minutes ? `／限時 ${s.minutes}:00` : ''}
            {s.timedOut && '・時間到'}
          </p>
        </div>
        <p className="text-2xl font-bold tabular-nums">{p}%{prev && <Delta now={p} before={pct(prev)} />}</p>
      </div>
      <div className="mt-3"><Bar value={p} /></div>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        {Object.entries(s.byType).map(([type, t]) => (
          <div key={type} className="flex justify-between gap-3"><dt className="text-muted">{type}</dt><dd className="tabular-nums">{t.correct}／{t.total}</dd></div>
        ))}
        {(Object.keys(s.byLevel) as unknown as Level[]).length > 1 && (Object.entries(s.byLevel) as [string, { correct: number; total: number }][]).map(([lv, t]) => (
          <div key={lv} className="flex justify-between gap-3"><dt className="text-muted">{LEVEL_NAME[Number(lv) as Level]}題</dt><dd className="tabular-nums">{t.correct}／{t.total}</dd></div>
        ))}
      </dl>
      {s.answered < s.total && s.key !== 'speed' && <p className="mt-3 text-sm text-muted">有 {s.total - s.answered} 題沒作答。答錯不倒扣，下次時間快到時記得每題都先選一個。</p>}
    </article>
  );
}

function Review({ sessionSections }: { sessionSections: SectionRun[] }) {
  const [onlyWrong, setOnlyWrong] = useState(true);
  const [open, setOpen] = useState(sessionSections[0]?.def.key ?? '');
  const sec = sessionSections.find((r) => r.def.key === open) ?? sessionSections[0];
  const items = sec.questions.map((q, i) => ({ q, i, a: sec.answers[i] })).filter((x) => !onlyWrong || x.a !== x.q.answer);
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold md:text-2xl">逐題檢討</h2>
          <p className="mt-1 text-muted">每題都附解析。重新整理頁面後就不會保留。</p>
        </div>
        <label className="label cursor-pointer gap-2">
          <input type="checkbox" className="toggle toggle-primary" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />
          <span>只看答錯和沒作答的</span>
        </label>
      </div>
      {sessionSections.length > 1 && (
        <div role="tablist" className="tabs tabs-box mt-4 w-full flex-nowrap overflow-x-auto bg-base-100">
          {sessionSections.map((r) => (
            <button key={r.def.key} role="tab" className={`tab shrink-0 ${r.def.key === sec.def.key ? 'tab-active' : ''}`} onClick={() => setOpen(r.def.key)}>{r.def.name}</button>
          ))}
        </div>
      )}
      <div className="mt-4 space-y-4">
        {items.length === 0 && <p className="card-line p-6 text-center text-muted">這一項全部答對了。</p>}
        {items.map(({ q, i, a }) => (
          <article key={q.id} className="card-line p-5 md:p-7">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="badge badge-neutral">第 {i + 1} 題</span>
              <span className="badge badge-ghost border-line">{q.type}</span>
              <span className="badge badge-ghost border-line">{LEVEL_NAME[q.level]}</span>
              {a === null ? <span className="badge badge-warning">沒作答</span> : a === q.answer ? <span className="badge badge-success">答對</span> : <span className="badge badge-error">答錯</span>}
            </div>
            <QuestionView q={q} selected={a} reveal still />
          </article>
        ))}
      </div>
    </section>
  );
}

export type { ResultSummary };
