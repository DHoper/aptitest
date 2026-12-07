import { useState } from 'react';
import { Link } from 'react-router';
import { IconAlertTriangle, IconArrowRight, IconCircleCheckFilled, IconCircleDashed, IconCircleHalf2, IconFileSearch } from '@tabler/icons-react';
import { LIMITS, type Profile, type ReqMatch, type ResumeCheck } from '../../../shared/ai';
import { Empty, Page, Panel } from '../../ui/page';
import { AiError, getResumeCheck, useAiReady } from '../interview/ai';
import { saveProfile } from '../interview/store';
import { CopyButton, DimList, Dots, JobFields, ProfileBar, ResumeField, scoreWord, Thinking, useProfile } from '../interview/ui';
import { loadChecks, sameInput, saveCheck, type ResumeRecord } from './store';
import searchScene from '../../assets/scenes/search.webp';

const when = (at: number) => new Date(at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * 履歷健檢 #/resume。
 * 只有按「開始健檢」才呼叫 AI；結果存在瀏覽器，履歷和職缺沒改就直接顯示上次的結果。
 */
export function ResumePage() {
  const aiReady = useAiReady();
  const [profile, setProfile] = useProfile();
  const [records, setRecords] = useState<ResumeRecord[]>(loadChecks);
  const [shownId, setShownId] = useState<string | null>(records[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const update = (p: Profile) => { setProfile(p); saveProfile(p); };

  const shown = records.find((r) => r.id === shownId) ?? null;
  const latest = records[0];
  const upToDate = !!latest && sameInput(latest.profile, profile);
  const short = profile.resume.trim().length < LIMITS.resumeMin;
  const missingRole = !profile.role.trim();
  const blocked = busy || !aiReady || short || missingRole || upToDate;

  const run = async () => {
    setErr(''); setBusy(true);
    try {
      const result = await getResumeCheck({ profile });
      const rec: ResumeRecord = { id: String(Date.now()), at: Date.now(), profile, result };
      saveCheck(rec);
      setRecords(loadChecks());
      setShownId(rec.id);
      setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setErr(e instanceof AiError ? e.message : 'AI 服務暫時無法使用，請稍後再試。');
    } finally { setBusy(false); }
  };

  const label = busy ? '健檢中…' : missingRole ? '請先填寫應徵職務' : short ? '請先貼上履歷' : upToDate ? '已是最新結果' : latest ? '重新健檢' : '開始健檢';
  const cta = <button type="button" className="btn btn-primary" onClick={run} disabled={blocked}><IconFileSearch size={18} />{label}</button>;

  return (
    <Page title="履歷健檢" sub="對照職缺檢查履歷：哪些要求有寫到、哪幾段可以寫得更好、面試官會追問什麼。" cta={cta}>
      {aiReady === false && <p className="panel mb-4 p-4 font-semibold text-error">AI 服務目前無法連線，請稍後再試。</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:gap-6">
        {shown ? (
          <ProfileBar profile={profile} onChange={setProfile} />
        ) : (
          <>
            <Panel title="應徵職缺"><JobFields p={profile} setP={update} /></Panel>
            <Panel title="履歷"><ResumeField p={profile} setP={update} /></Panel>
          </>
        )}

        {(busy || err || (shown && !upToDate && !short && !missingRole)) && (
          <div className="well">
            {busy && <Thinking text="正在閱讀你的履歷，大約需要半分鐘…" />}
            {err && <p className="text-sm text-error" role="alert">{err}</p>}
            {!busy && !err && <p className="text-[0.9375rem]">履歷或職缺已經改過，下方是上一次的結果。按「重新健檢」看新版本的建議。</p>}
          </div>
        )}

        {shown ? (
          <div id="result" className="grid min-w-0 scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-4 lg:gap-6">
            <ResultView r={shown.result} hasJob={!!shown.profile.job} at={shown.at} />
            {records.length > 1 && (
              <Panel title="健檢紀錄" bodyClass="flush">
                <ul className="rows">
                  {records.map((x) => (
                    <li key={x.id}>
                      <button type="button" className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-base-200 md:px-5 ${x.id === shown.id ? 'bg-primary/5' : ''}`} onClick={() => setShownId(x.id)}>
                        <span className="text-sm text-muted tabular-nums">{when(x.at)}</span>
                        <span className="min-w-0 flex-1 truncate text-sm">{x.profile.role}</span>
                        <Dots n={x.result.overall} />
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        ) : !busy && (
          <Panel>
            <Empty art={searchScene} title="貼上履歷就可以開始" text="有貼職缺內容的話，會逐項對照職缺要求；沒有的話，依應徵職務檢查。資料只存在這個瀏覽器。" />
          </Panel>
        )}
      </div>
    </Page>
  );
}

const STATUS: Record<ReqMatch['status'], { label: string; cls: string; Icon: typeof IconCircleCheckFilled }> = {
  met: { label: '有寫到', cls: 'text-success', Icon: IconCircleCheckFilled },
  partial: { label: '寫得不完整', cls: 'text-warning-content', Icon: IconCircleHalf2 },
  missing: { label: '沒寫到', cls: 'text-error', Icon: IconCircleDashed },
};

function ResultView({ r, hasJob, at }: { r: ResumeCheck; hasJob: boolean; at: number }) {
  const count = (s: ReqMatch['status']) => r.reqs.filter((x) => x.status === s).length;
  return (
    <>
      <Panel title="健檢結果" action={<span className="text-xs text-muted tabular-nums">{when(at)}</span>}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="score-pill text-4xl">{r.overall}<span className="text-base text-muted">／5</span></span>
          <span className="text-lg font-semibold">{scoreWord(r.overall)}</span>
          <Dots n={r.overall} />
        </div>
        {r.verdict && <p className="mt-2 text-lg leading-relaxed font-bold">{r.verdict}</p>}
        {r.summary && <p className="lead mt-1">{r.summary}</p>}
        <div className="mt-5 border-t-2 border-line pt-5"><DimList dims={r.dims} /></div>
      </Panel>

      {hasJob && r.reqs.length > 0 && (
        <Panel title="職缺要求對照" bodyClass="flush">
          <p className="border-b-2 border-line px-4 py-3 text-sm text-muted md:px-5">{count('met')} 項有寫到・{count('partial')} 項不完整・{count('missing')} 項沒寫到</p>
          <ul className="rows">
            {r.reqs.map((x, i) => {
              const s = STATUS[x.status];
              return (
                <li key={i} className="p-4 md:p-5">
                  <div className="flex items-start gap-2.5">
                    <s.Icon size={22} className={`mt-0.5 shrink-0 ${s.cls}`} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-snug">{x.req}</p>
                      <p className={`text-sm font-semibold ${s.cls}`}>{s.label}</p>
                      {x.quote && <p className="well mt-2 text-sm leading-relaxed"><span className="text-muted">你的履歷：</span>「{x.quote}」</p>}
                      {x.note && <p className="mt-2 text-[0.9375rem] leading-relaxed">{x.note}</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {!hasJob && (
        <p className="well text-[0.9375rem] leading-relaxed">這次沒有貼職缺內容，所以只依應徵職務檢查。貼上職缺的「工作內容」與「條件要求」後重新健檢，會逐項對照有沒有寫到。</p>
      )}

      {r.edits.length > 0 && (
        <Panel title="逐段修改建議" bodyClass="flush">
          <ol className="rows">
            {r.edits.map((e, i) => (
              <li key={i} className="p-4 md:p-5">
                <p className="text-xs font-semibold text-muted">原本的寫法</p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink/70">「{e.quote}」</p>
                {e.problem && <p className="mt-2 flex gap-2 text-[0.9375rem] leading-relaxed"><IconAlertTriangle size={18} className="mt-1 shrink-0 text-warning-content" />{e.problem}</p>}
                {e.better && (
                  <div className="well mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-muted">可以改成</p>
                      <CopyButton text={e.better} />
                    </div>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line">{e.better}</p>
                  </div>
                )}
              </li>
            ))}
          </ol>
          <p className="border-t-2 border-line px-4 py-3 text-sm text-muted md:px-5">【請補充】的地方請換成你自己的實際內容；沒有的話就刪掉那一句，不要硬寫。</p>
        </Panel>
      )}

      {r.missing.length > 0 && (
        <Panel title="可以補上的內容">
          <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-relaxed">{r.missing.map((t) => <li key={t}>{t}</li>)}</ul>
        </Panel>
      )}

      {r.questions.length > 0 && (
        <Panel title="面試官可能會問">
          <ul className="space-y-3">
            {r.questions.map((x) => (
              <li key={x.q}>
                <p className="flex gap-2 font-semibold leading-relaxed"><span className="text-primary">Q</span>{x.q}</p>
                {x.why && <p className="mt-0.5 pl-5 text-sm leading-relaxed text-muted">{x.why}</p>}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/answers" className="btn btn-sm bg-base-100">到應答練習<IconArrowRight size={16} /></Link>
            <Link to="/interview" className="btn btn-sm bg-base-100">來一場模擬面試<IconArrowRight size={16} /></Link>
          </div>
        </Panel>
      )}
    </>
  );
}
