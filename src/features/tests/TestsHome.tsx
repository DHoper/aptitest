import { useState } from 'react';
import { Link } from 'react-router';
import { IconArrowRight, IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { DEFAULT_EXAM, EXAM_TRACKS, examId, examOf, loadExamChoice, saveExamChoice, type ExamTrack } from './catalog';
import { SECTION_ICONS } from './sectionIcons';
import { loadHistory, pct } from './session';
import { loadAptitude, flagsOf } from './aptitude/scoring';
import { APTITUDE_ICON } from './sectionIcons';
import { SUGGESTED_MINUTES } from './aptitude/bank';
import { ChoiceCard, Crumbs, FieldLabel, Meta, MetaRow, PageHeader, SectionHead, SplitCard } from '../../ui/layout';

export function TestsHome() {
  const [exam, setExam] = useState(loadExamChoice);
  const [target, setTarget] = useState<TargetKey>('general');
  const [extras, setExtras] = useState<string[]>([]);
  const history = loadHistory().slice(0, 6);

  const { track, role } = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const choose = (id: string) => { setExam(id); setExtras([]); saveExamChoice(id); };
  const chooseTrack = (t: ExamTrack) => { const first = t.roles.find((r) => r.status === 'available'); if (first) choose(examId(t.id, first.id)); };
  const added = role.optional.filter((o) => extras.includes(o.section.key)).map((o) => o.section);
  const paper = [...role.sections, ...added];
  const count = paper.reduce((n, x) => n + x.count, 0), minutes = paper.reduce((n, x) => n + x.minutes, 0);
  const href = `/tests/mock/${target}?exam=${exam}${added.length ? `&extra=${added.map((x) => x.key).join(',')}` : ''}`;

  return (
    <div className="space-y-12 md:space-y-14">
      <div>
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: '職能測驗' }]} />
      <PageHeader title="職能測驗" lead="企業招募時常用的筆試。先選你要應徵的產業，考卷會換成那類職缺實際在考的項目。也可以只挑一項來練習。題目每次都會重新產生。" />
      </div>

      <SplitCard
        panelWidth="25rem"
        main={
          <>
            <MetaRow>
              <span className="badge badge-secondary border-ink">模擬考</span>
              <Meta icon={IconListNumbers}>{count} 題</Meta>
              <Meta icon={IconClock}>{minutes} 分鐘</Meta>
            </MetaRow>
            <h2 id="mock-title" className="mt-3 text-xl font-bold md:text-2xl">完整計時模擬考</h2>
            <p className="lead mt-2">各項依序作答，每一項都有時間限制，時間到自動交卷。中間不能暫停，建議找一段完整、不會被打擾的時間。</p>

            <fieldset className="mt-6">
              <FieldLabel hint="之後會陸續加入其他產業">應徵的產業</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {EXAM_TRACKS.map((t) => (
                  <button key={t.id} type="button" aria-pressed={t.id === track.id} onClick={() => chooseTrack(t)}
                    className={`btn btn-sm ${t.id === track.id ? 'btn-neutral' : 'bg-base-100'}`}>{t.name}</button>
                ))}
              </div>
            </fieldset>
            {track.roles.length > 1 && (
              <fieldset className="mt-5">
                <FieldLabel>職務</FieldLabel>
                <div className="grid gap-2 sm:grid-cols-2">
                  {track.roles.filter((r) => r.status === 'available').map((r) => (
                    <ChoiceCard key={r.id} name="role" checked={r.id === role.id} onChange={() => choose(examId(track.id, r.id))} title={r.name} desc={r.summary} />
                  ))}
                </div>
              </fieldset>
            )}
            <p className="desc mt-3 text-sm">{role.summary}</p>

            <div className="mt-6 border-t-2 border-line pt-5">
              <p className="text-[0.9375rem] font-semibold">這份考卷的項目</p>
              <ol className="mt-2.5 grid gap-x-8 gap-y-2 text-[0.9375rem] sm:grid-cols-2">
                {paper.map((x, i) => (
                  <li key={x.key} className="flex items-baseline gap-3">
                    <span className="w-4 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
                    <span className="flex-1 font-medium">{x.name}</span>
                    <span className="text-sm text-muted tabular-nums">{x.count} 題・{x.minutes} 分</span>
                  </li>
                ))}
              </ol>
              <p className="desc mt-3 text-sm">{role.basis}</p>
            </div>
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
            {role.optional.length > 0 && (
              <fieldset>
                <FieldLabel>加考項目</FieldLabel>
                <div className="grid gap-2">
                  {role.optional.map(({ section: o, note }) => (
                    <ChoiceCard key={o.key} type="checkbox" checked={extras.includes(o.key)} title={o.name} aside={`${o.count} 題・${o.minutes} 分`} desc={note}
                      onChange={(v) => setExtras((xs) => (v ? [...xs, o.key] : xs.filter((k) => k !== o.key)))} />
                  ))}
                </div>
              </fieldset>
            )}
            <Link to={href} className="btn btn-primary btn-lg mt-auto w-full">
              <IconPlayerPlay size={20} />開始模擬考
            </Link>
          </div>
        }
      />

      <AptitudeCard />

      <section>
        <SectionHead title="分項練習" desc="選一項、選難度，不計時。每題作答後馬上顯示對錯和解析。" />
        {EXAM_TRACKS.map((t) => {
          const own = t.practice.filter((x) => t.id === 'general' || !EXAM_TRACKS[0].practice.some((g) => g.key === x.key));
          if (!own.length) return null;
          return (
            <div key={t.id} className="mt-6">
              <h3 className="flex items-center gap-2 text-base font-bold">{t.name}{t.id !== 'general' && <span className="badge badge-ghost badge-sm border-line font-sans text-muted">產業模組</span>}</h3>
              <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {own.map((x) => (
                  <Link key={x.key} to={`/tests/${x.key}`} className="card-line flex flex-col p-5 md:p-6">
                    <img src={SECTION_ICONS[x.key]} alt="" className="size-14" />
                    <h4 className="mt-4 text-lg font-bold">{x.name}</h4>
                    <MetaRow className="mt-1 text-muted">
                      <Meta icon={IconListNumbers}>{x.count} 題</Meta>
                      <Meta icon={IconClock}>{x.minutes} 分鐘</Meta>
                    </MetaRow>
                    <p className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-ink/70">{x.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {x.types.map((ty) => <span key={ty} className="badge badge-ghost badge-sm border-line">{ty}</span>)}
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 border-t-2 border-line pt-4 text-sm font-semibold text-primary">
                      選難度開始練習 <IconArrowRight size={16} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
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

/** 適性問卷入口：沒有對錯的人格問卷，結果另外顯示 */
function AptitudeCard() {
  const last = loadAptitude();
  const warn = last ? flagsOf(last).filter((f) => f.tone === 'warn').length : 0;
  return (
    <Link to="/tests/aptitude" className="card-line flex flex-col gap-5 p-5 sm:flex-row sm:items-center md:p-7">
      <img src={APTITUDE_ICON} alt="" className="size-14 shrink-0" />
      <div className="min-w-0 flex-1">
        <MetaRow>
          <span className="badge badge-ghost border-line">沒有標準答案</span>
          <Meta icon={IconClock}>約 {SUGGESTED_MINUTES} 分鐘</Meta>
        </MetaRow>
        <h2 className="mt-2 text-xl font-bold">適性問卷</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">
          企業筆試幾乎都會考的人格問卷。練習作答，看看自己在抗壓、團隊合作、責任感等面向的傾向，以及作答方式會不會被扣分。
        </p>
        {last && (
          <p className="mt-2 text-sm text-muted">
            上次作答：{new Date(last.at).toLocaleDateString('zh-TW')}，{warn ? `作答方式有 ${warn} 個地方要注意` : '作答方式沒有明顯問題'}
          </p>
        )}
      </div>
      <span className="btn btn-primary shrink-0">{last ? '看結果或重新作答' : '開始作答'}<IconArrowRight size={18} /></span>
    </Link>
  );
}
