import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconAlertTriangle, IconCheck, IconChevronLeft, IconChevronRight, IconSend } from '@tabler/icons-react';
import { LIMITS, type AnswerFeedback, type Profile } from '../../../shared/ai';
import { Page, Panel } from '../../ui/page';
import { prefs } from '../../core/prefs';
import { NotFoundPage } from '../../shell/pages';
import { CATS, questionOf, questionsFor, type InterviewQ } from './bank';
import { AiError, getFeedback, useAiReady } from './ai';
import { allAttempts, loadAttempts, saveAttempt, type Attempt } from './store';
import { AnswerBox } from './speech';
import { CopyButton, DimList, Dots, ProfileBar, scoreWord, Thinking, useProfile } from './ui';

const KIND_NAME = { manager: '主管面試', hr: '人資面試' } as const;

/**
 * 應答練習。
 *   桌機：左邊題目清單（依類別），右邊作答與 AI 回饋。
 *   手機：#/answers 是清單，點進題目（#/answers/<題目>）作答。
 */
export function AnswersPage() {
  const { qid } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useProfile();
  const list = questionsFor(profile.track);
  const remembered = prefs.get<string>('answerQ', list[0].id);
  const id = qid ?? (list.some((q) => q.id === remembered) ? remembered : list[0].id);
  const q = questionOf(id);
  const [, bump] = useState(0);
  if (qid && !q) return <NotFoundPage />;
  if (!q) return null;
  const done = allAttempts();
  const pick = (k: string) => { prefs.set('answerQ', k); navigate(`/answers/${k}`); };

  return (
    <Page title="應答練習" sub="常見面試題逐題作答，AI 依你的應徵職務給回饋與修改建議。" wide>
      <div className="mb-4"><ProfileBar profile={profile} onChange={setProfile} /></div>
      <div className="split">
        <Panel title="面試題目" className={`split-list ${qid ? 'split-hide-m' : ''}`} bodyClass="!p-2">
          <nav aria-label="面試題目">
            {CATS.map((c) => {
              const items = list.filter((x) => x.cat === c.key);
              if (!items.length) return null;
              return (
                <div key={c.key} className="mb-1">
                  <p className="px-2.5 pt-2 pb-1 text-xs font-semibold text-muted">{c.name}</p>
                  {items.map((x) => {
                    const best = done[x.id]?.[0]?.feedback.overall;
                    return (
                      <button key={x.id} type="button" className={`pick !py-2 ${x.id === q.id ? 'pick-on' : ''}`} aria-current={x.id === q.id ? 'true' : undefined} onClick={() => pick(x.id)}>
                        <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">{x.q}</span>
                        {best ? <span className="shrink-0 text-xs font-semibold text-success tabular-nums">{best}/5</span> : null}
                        <IconChevronRight size={18} className="shrink-0 text-muted lg:hidden" />
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </Panel>

        <div className={`grid min-w-0 gap-4 lg:gap-6 ${qid ? '' : 'split-hide-m'}`}>
          <Link to="/answers" className="inline-flex items-center gap-1 text-sm font-medium text-ink/70 lg:hidden"><IconChevronLeft size={18} />全部題目</Link>
          <Practice key={q.id} q={q} profile={profile} onSaved={() => bump((n) => n + 1)} />
        </div>
      </div>
    </Page>
  );
}

function Practice({ q, profile, onSaved }: { q: InterviewQ; profile: Profile; onSaved: () => void }) {
  const aiReady = useAiReady();
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [attempts, setAttempts] = useState<Attempt[]>(() => loadAttempts(q.id));
  const [shown, setShown] = useState<Attempt | null>(attempts[0] ?? null);

  const submit = async () => {
    if (answer.trim().length < 10) { setErr('回答太短，請至少寫一兩句再送出。'); return; }
    setErr(''); setBusy(true);
    try {
      const feedback = await getFeedback({ profile, question: q.q, intent: q.intent, answer: answer.trim() });
      const a: Attempt = { at: Date.now(), answer: answer.trim(), feedback };
      saveAttempt(q.id, a);
      setAttempts(loadAttempts(q.id));
      setShown(a);
      onSaved();
      setTimeout(() => document.getElementById('feedback')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setErr(e instanceof AiError ? e.message : 'AI 服務暫時無法使用，請稍後再試。');
    } finally { setBusy(false); }
  };

  return (
    <>
      <Panel className="enter">
        <div className="flex flex-wrap gap-1.5">
          {q.kinds.map((k) => <span key={k} className="badge badge-ghost badge-sm border-line">{KIND_NAME[k]}常問</span>)}
        </div>
        <h2 className="mt-2 text-xl leading-snug font-bold md:text-2xl">{q.q}</h2>
        <Guide q={q} />
      </Panel>

      <Panel title="你的回答">
        <AnswerBox value={answer} onChange={setAnswer} lang={q.lang === 'en' ? 'en' : 'zh'} max={LIMITS.answer} disabled={busy}
          placeholder={q.lang === 'en' ? 'Type or speak your answer in English.' : undefined} />
        {err && <p className="mt-2 text-sm text-error" role="alert">{err}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy || !aiReady}><IconSend size={18} />取得 AI 回饋</button>
          {answer && !busy && <button type="button" className="btn btn-ghost" onClick={() => setAnswer('')}>清除</button>}
          {busy && <Thinking text="AI 正在閱讀你的回答…" />}
        </div>
      </Panel>

      {shown && (
        <div id="feedback" className="scroll-mt-24">
          <FeedbackView a={shown} onUse={(t) => { setAnswer(t.replace(/【請補充：[^】]*】/g, '【】')); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </div>
      )}

      {attempts.length > 1 && (
        <Panel title="作答紀錄" bodyClass="flush">
          <ul className="rows">
            {attempts.map((a) => (
              <li key={a.at}>
                <button type="button" className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-base-200 md:px-5 ${shown?.at === a.at ? 'bg-primary/5' : ''}`} onClick={() => setShown(a)}>
                  <span className="text-sm text-muted tabular-nums">{new Date(a.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{a.answer}</span>
                  <Dots n={a.feedback.overall} />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

function FeedbackView({ a, onUse }: { a: Attempt; onUse: (text: string) => void }) {
  const f: AnswerFeedback = a.feedback;
  return (
    <div className="grid gap-4 lg:gap-6">
      <Panel title="AI 回饋" action={<span className="text-xs text-muted tabular-nums">{new Date(a.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="score-pill text-3xl">{f.overall}<span className="text-base text-muted">／5</span></span>
          <span className="font-semibold">{scoreWord(f.overall)}</span>
          <Dots n={f.overall} />
        </div>
        {f.verdict && <p className="mt-2 text-[0.9375rem] leading-relaxed">{f.verdict}</p>}
        <div className="mt-5 border-t-2 border-line pt-5"><DimList dims={f.dims} /></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-field border-2 border-success/40 bg-success/5 p-4">
            <p className="font-semibold text-success">做得好的地方</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{f.strengths.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="rounded-field border-2 border-warning bg-warning/10 p-4">
            <p className="font-semibold">可以改進</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{f.improve.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
      </Panel>

      {f.revised && (
        <Panel title="修改建議" action={<CopyButton text={f.revised} />}>
          <p className="text-sm text-muted">依你的原意整理的版本。【請補充】的地方請換成你自己的經驗。</p>
          <p className="well mt-3 text-[0.9375rem] leading-loose whitespace-pre-line">{f.revised}</p>
          <button type="button" className="btn btn-sm mt-4 bg-base-100" onClick={() => onUse(f.revised)}>以這個版本修改後再練一次</button>
        </Panel>
      )}

      {f.followups.length > 0 && (
        <Panel title="面試官可能追問">
          <ul className="space-y-2">{f.followups.map((t) => <li key={t} className="flex gap-2 text-[0.9375rem] leading-relaxed"><span className="font-bold text-primary">Q</span>{t}</li>)}</ul>
        </Panel>
      )}
    </div>
  );
}

type GuideKey = 'intent' | 'tips' | 'avoid';
/** 作答提示：面試官想確認的事、回答方式、要避免的說法，一次看一項 */
function Guide({ q }: { q: InterviewQ }) {
  const [k, setK] = useState<GuideKey>('intent');
  const tabs: { key: GuideKey; label: string }[] = [{ key: 'intent', label: '想確認什麼' }, { key: 'tips', label: '回答方式' }, { key: 'avoid', label: '要避免' }];
  return (
    <div className="mt-4 overflow-hidden rounded-field border-2 border-line">
      {/* 三個分頁平均分配寬度，手機上不會被切掉 */}
      <div className="grid grid-cols-3 gap-1.5 border-b-2 border-line bg-base-200/60 p-2" role="tablist" aria-label="作答提示">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={k === t.key} className={`chip min-w-0 !px-1.5 text-center whitespace-nowrap ${k === t.key ? 'chip-on' : ''}`} onClick={() => setK(t.key)}>{t.label}</button>
        ))}
      </div>
      <div key={k} className="enter px-4 py-3.5 text-[0.9375rem] leading-relaxed">
        {k === 'intent' && <p>{q.intent}</p>}
        {k !== 'intent' && (
          <ul className="space-y-2">
            {(k === 'tips' ? q.tips : q.avoid).map((t) => (
              <li key={t} className="flex gap-2.5">
                {k === 'tips' ? <IconCheck size={18} className="mt-1 shrink-0 text-success" stroke={2.4} /> : <IconAlertTriangle size={18} className="mt-1 shrink-0 text-error" />}
                <span>{t}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
