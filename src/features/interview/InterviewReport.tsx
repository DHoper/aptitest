import { Link, useParams } from 'react-router';
import { IconRefresh } from '@tabler/icons-react';
import { Page, Panel } from '../../ui/page';
import { NotFoundPage } from '../../shell/pages';
import { interviewOf } from './store';
import { AUDIO, Interviewer, KINDS } from './interviewer';
import { CopyButton, DimList, Dots, profileLine, scoreWord } from './ui';

/* 說話方式的統計：只用語音辨識的文字與作答秒數 */
const FILLERS = ['然後', '就是', '那個', '其實', '基本上', '的話', '嗯', '呃'];
function fillers(text: string) {
  const n = FILLERS.map((w) => ({ w, c: text.split(w).length - 1 })).sort((a, b) => b.c - a.c);
  return { count: n.reduce((s, x) => s + x.c, 0), top: n[0].c >= 3 ? n[0].w : '' };
}
/** 每分鐘字數；說話時間太短就不算 */
function pace(answers: string[], secs: number[]) {
  let chars = 0;
  let sec = 0;
  answers.forEach((a, i) => { if (secs[i] > 0) { chars += a.replace(/[\s，。！？、]/g, '').length; sec += secs[i]; } });
  return sec >= 20 ? Math.round((chars / sec) * 60) : null;
}

/** 面試報告 #/interview/report/:id */
export function InterviewReportPage() {
  const { id = '' } = useParams();
  const r = interviewOf(id);
  if (!r) return <NotFoundPage />;
  const audio = AUDIO.get(id) ?? [];
  const rep = r.report;
  const secs = r.secs ?? [];
  const total = secs.reduce((a, b) => a + (b || 0), 0);
  const speed = pace(r.turns.map((t) => t.a), secs);
  const fill = fillers(r.turns.map((t) => t.a).join('，'));
  const cta = <Link to="/interview" className="btn btn-primary"><IconRefresh size={18} />再面試一次</Link>;

  return (
    <Page title="面試回饋" sub={`${KINDS[r.setup.kind].name}・${new Date(r.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}・${profileLine(r.profile)}`} back={{ to: '/interview', label: '模擬面試' }} cta={cta}>
      <div className="grid gap-4 lg:gap-6">
        <Panel>
          <div className="flex items-start gap-4">
            <span className="iv-frame hidden size-20 shrink-0 sm:block"><Interviewer kind={r.setup.kind} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="score-pill text-4xl">{rep.overall}<span className="text-base text-muted">／5</span></span>
                <span className="text-lg font-semibold">{scoreWord(rep.overall)}</span>
                <Dots n={rep.overall} />
              </div>
              {rep.verdict && <p className="mt-2 text-lg leading-relaxed font-bold">{rep.verdict}</p>}
              <p className="lead mt-1">{rep.summary}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {!!rep.strengths?.length && (
              <div className="well">
                <p className="font-semibold">表現好的地方</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{rep.strengths.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            )}
            {rep.next.length > 0 && (
              <div className="well">
                <p className="font-semibold">接下來先練這些</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{rep.next.map((t) => <li key={t}>{t}</li>)}</ol>
                <Link to="/answers" className="btn btn-sm mt-3 bg-base-100">到應答練習</Link>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="各項表現"><DimList dims={rep.dims} /></Panel>

        {total > 0 && (
          <Panel title="說話方式">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="stat"><dt>回答總時間</dt><dd>{Math.floor(total / 60)} 分 {total % 60} 秒</dd></div>
              {speed && <div className="stat"><dt>每分鐘字數</dt><dd>{speed}</dd></div>}
              <div className="stat"><dt>口頭禪</dt><dd>{fill.count} 次</dd></div>
            </dl>
            <p className="mt-3 text-sm text-muted">依語音辨識的文字計算，僅供參考。{fill.top && `最常出現的是「${fill.top}」。`}</p>
          </Panel>
        )}

        <Panel title="逐題回饋" bodyClass="flush">
          <ol className="rows">
            {r.turns.map((t, i) => {
              const f = rep.questions[i];
              return (
                <li key={i} className="p-4 md:p-5">
                  <div className="flex items-center gap-3">
                    <p className="flex-1 text-sm font-semibold text-muted">{t.reverse ? '換你提問' : t.followUp ? '追問' : `第 ${r.turns.slice(0, i + 1).filter((x) => !x.followUp && !x.reverse).length} 題`}</p>
                    {f?.score && <Dots n={f.score} />}
                  </div>
                  <p className="mt-1 font-bold">{t.q}</p>
                  <div className="well mt-2">
                    <p className="text-xs font-semibold text-muted">你的回答{secs[i] ? `・${secs[i]} 秒` : ''}</p>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line">{t.a || '（沒有回答）'}</p>
                    {audio[i] && <audio controls src={audio[i]!} className="mt-2 h-9 w-full max-w-sm" />}
                  </div>
                  {f?.comment && <p className="mt-3 text-[0.9375rem] leading-relaxed"><b>評語：</b>{f.comment}</p>}
                  {f?.better && <p className="mt-1.5 text-[0.9375rem] leading-relaxed"><b>建議：</b>{f.better}</p>}
                  {f?.sample && (
                    <details className="sample mt-3">
                      <summary>{t.reverse ? '可以這樣問' : '可以這樣回答'}</summary>
                      <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line">{f.sample}</p>
                      <div className="mt-2"><CopyButton text={f.sample} /></div>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
        </Panel>
        {audio.some(Boolean) && <p className="text-sm text-muted">錄音只保留到關閉或重新整理這個頁面。</p>}
      </div>
    </Page>
  );
}
