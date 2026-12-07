import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { IconPlayerPlay, IconRefresh, IconVolume, IconVolumeOff } from '@tabler/icons-react';
import { LIMITS, type InterviewKind, type InterviewSetup, type Turn } from '../../../shared/ai';
import { prefs } from '../../core/prefs';
import { Empty, Page, Panel } from '../../ui/page';
import { Segmented } from '../../ui/layout';
import { ConfirmDialog, FocusLayout } from '../tests/Runner';
import { NotFoundPage } from '../../shell/pages';
import { AiError, getReport, getTurn, useAiReady } from './ai';
import { interviewOf, loadInterviews, loadProfile, saveInterview, saveProfile } from './store';
import { speak, speechSupported, stopSpeaking, ttsSupported, VoiceAnswer } from './speech';
import { CopyButton, DimList, Dots, JobFields, profileLine, ResumeField, scoreWord, Thinking, useProfile } from './ui';
import interviewScene from '../../assets/scenes/interview.webp';

const KINDS: Record<InterviewKind, { name: string; desc: string }> = {
  manager: { name: '主管面試', desc: '用人單位主管：過去經歷與做法、工作內容的理解、遇到問題怎麼處理。' },
  hr: { name: '人資面試', desc: '人資：求職動機、穩定度、離職原因、團隊合作、輪班加班等工作條件。' },
};
interface Settings { kind: InterviewKind; total: number; voice: boolean }
const DEFAULT: Settings = { kind: 'manager', total: 5, voice: true };
const loadSettings = (): Settings => ({ ...DEFAULT, ...prefs.get<Partial<Settings>>('interview', {}) });

/** 這次開啟頁面時的錄音，依面試紀錄保存（重新整理後不保留） */
const AUDIO = new Map<string, (string | null)[]>();

// ---------------------------------------------------------------
// 設定頁 #/interview
// ---------------------------------------------------------------
export function InterviewHome() {
  const aiReady = useAiReady();
  const [profile, setProfile] = useProfile();
  const [s, setS] = useState<Settings>(loadSettings);
  const set = (x: Partial<Settings>) => { const n = { ...s, ...x }; setS(n); prefs.set('interview', n); };
  const records = loadInterviews();
  const ok = aiReady && speechSupported;
  const cta = <Link to="/interview/run" className={`btn btn-primary ${ok ? '' : 'btn-disabled'}`} aria-disabled={!ok} tabIndex={ok ? undefined : -1}><IconPlayerPlay size={18} />開始面試</Link>;

  const update = (p: typeof profile) => { setProfile(p); saveProfile(p); };

  return (
    <Page title="模擬面試" sub="AI 擔任面試官，依你的履歷與應徵職缺提問並追問，結束後提供逐題回饋。" cta={cta} wide>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
        <div className="grid min-w-0 gap-4 lg:gap-6">
          <Panel title="應徵職缺"><JobFields p={profile} setP={update} /></Panel>
          <Panel title="履歷"><ResumeField p={profile} setP={update} /></Panel>
        </div>
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="面試方式">
            <div className="grid gap-5">
              <div>
                <p className="mb-1.5 text-[0.9375rem] font-semibold">面試類型</p>
                <Segmented label="面試類型" value={s.kind} onChange={(k) => set({ kind: k })} items={(Object.keys(KINDS) as InterviewKind[]).map((k) => ({ key: k, label: KINDS[k].name }))} />
                <p className="mt-1.5 text-sm text-muted">{KINDS[s.kind].desc}</p>
              </div>
              <div>
                <p className="mb-1.5 text-[0.9375rem] font-semibold">題數</p>
                <Segmented label="題數" value={String(s.total)} onChange={(v) => set({ total: Number(v) })} items={[3, 5, 8].map((n) => ({ key: String(n), label: `${n} 題` }))} />
                <p className="mt-1.5 text-sm text-muted">不含追問，約 {s.total * 3}～{s.total * 4} 分鐘。</p>
              </div>
              {ttsSupported && (
                <label className="flex cursor-pointer items-center gap-3">
                  <input type="checkbox" className="toggle toggle-primary toggle-sm" checked={s.voice} onChange={(e) => set({ voice: e.target.checked })} />
                  <span className="text-[0.9375rem]">朗讀面試官的問題</span>
                </label>
              )}
              <p className="well text-sm leading-relaxed text-ink/80">比照實際面試，以語音回答；每題說完按停止鍵就會送出，不能跳過。</p>
              {!speechSupported && <p className="text-sm font-semibold text-error">語音作答需要使用 Chrome、Edge 或 Safari 瀏覽器。</p>}
              <div className="hidden lg:block">{cta}</div>
            </div>
          </Panel>

          <Panel title="面試紀錄" bodyClass={records.length ? 'flush' : ''}>
            {records.length ? (
              <ul className="rows">
                {records.map((r) => (
                  <li key={r.id}>
                    <Link to={`/interview/report/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-base-200">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{KINDS[r.setup.kind].name}・{r.setup.total} 題</span>
                        <span className="block truncate text-xs text-muted">{new Date(r.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}・{r.profile.role || '未填職務'}</span>
                      </span>
                      <Dots n={r.report.overall} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty art={interviewScene} title="還沒有面試紀錄" text="完成一場模擬面試後，報告會保存在這裡。" />
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------
// 面試進行 #/interview/run（專注模式）
// ---------------------------------------------------------------
type Phase = 'asking' | 'answering' | 'thinking' | 'report' | 'error';

export function InterviewRun() {
  const aiReady = useAiReady();
  const navigate = useNavigate();
  const [profile] = useState(loadProfile);
  const [settings] = useState(loadSettings);
  const setup: InterviewSetup = { kind: settings.kind, total: settings.total };
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState<{ text: string; followUp: boolean; reverse?: boolean } | null>(null);
  const [phase, setPhase] = useState<Phase>('thinking');
  const [err, setErr] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [voice, setVoice] = useState(settings.voice);
  const audios = useRef<(string | null)[]>([]);
  const finished = useRef(false);
  const retry = useRef<() => void>(() => {});
  const plan = useRef<string[]>([]);
  // 開發測試用：網址加 ?dev=type 可以打字回答（畫面上不提供入口）
  const typing = useSearchParams()[0].get('dev') === 'type';
  const [typed, setTyped] = useState('');

  const blocker = useBlocker(({ currentLocation, nextLocation }) => !finished.current && currentLocation.pathname !== nextLocation.pathname);

  const ask = async (list: Turn[]) => {
    setPhase('thinking'); setErr('');
    retry.current = () => ask(list);
    try {
      const r = await getTurn({ profile, setup, turns: list, plan: plan.current });
      if (r.done) {
        // 面試官的結語：顯示並朗讀，同時開始整理回饋
        if (r.closing) { setQ({ text: r.closing, followUp: false }); if (voice) speak(r.closing); }
        return finish(list);
      }
      if (r.plan?.length) plan.current = r.plan;
      setQ({ text: r.question, followUp: r.followUp, reverse: r.reverse });
      setPhase('answering');
      if (voice) speak(r.question);
    } catch (e) {
      setErr(e instanceof AiError ? e.message : '連線發生問題。'); setPhase('error');
    }
  };
  const finish = async (list: Turn[]) => {
    setPhase('report'); setErr('');
    retry.current = () => finish(list);
    try {
      const report = await getReport({ profile, setup, turns: list });
      const id = `i${Date.now()}`;
      saveInterview({ id, at: Date.now(), profile, setup, turns: list, report });
      AUDIO.set(id, audios.current);
      finished.current = true;
      navigate(`/interview/report/${id}`, { replace: true });
    } catch (e) {
      setErr(e instanceof AiError ? e.message : '連線發生問題。'); setPhase('error');
    }
  };
  const submit = (a: string) => {
    if (!q || phase !== 'answering') return;
    stopSpeaking();
    const list = [...turns, { q: q.text, a: a.trim(), followUp: q.followUp, reverse: q.reverse }];
    audios.current[turns.length] ??= null;
    setTurns(list);
    ask(list);
  };

  useEffect(() => { ask([]); return () => stopSpeaking(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mainNo = turns.filter((t) => !t.followUp && !t.reverse).length + (q && !q.followUp && !q.reverse && phase !== 'report' ? 1 : 0);
  if (aiReady === false || (!speechSupported && !typing)) return <NotFoundPage />;

  return (
    <FocusLayout
      onExit={() => setLeaving(true)}
      exitLabel="結束模擬面試"
      title={`模擬面試・${KINDS[settings.kind].name}`}
      sub={phase === 'report' ? '面試結束' : q?.reverse ? '最後：反問' : `第 ${Math.max(1, Math.min(mainNo, settings.total))} 題，共 ${settings.total} 題${q?.followUp ? '・追問' : ''}`}
      progress={phase === 'report' ? 1 : turns.filter((t) => !t.followUp && !t.reverse).length / (settings.total + 1)}
      bottom={phase === 'answering' ? (
        <>
          {ttsSupported && (
            <button type="button" className="btn bg-base-100" onClick={() => { const v = !voice; setVoice(v); if (!v) stopSpeaking(); else if (q) speak(q.text); }} aria-pressed={voice} title={voice ? '關閉朗讀' : '朗讀問題'}>
              {voice ? <IconVolume size={18} /> : <IconVolumeOff size={18} />}<span className="hidden sm:inline">{voice ? '朗讀中' : '朗讀'}</span>
            </button>
          )}
        </>
      ) : undefined}
    >
      <div className="grid gap-5">
        {turns.length > 0 && (
          <details className="panel px-5 py-3">
            <summary className="text-sm font-semibold text-muted">前面的問答（{turns.length}）</summary>
            <ol className="mt-3 space-y-3">
              {turns.map((t, i) => (
                <li key={i} className="text-[0.9375rem] leading-relaxed">
                  <p className="font-semibold">{t.followUp ? '追問：' : ''}{t.q}</p>
                  <p className="text-ink/70">{t.a || '（沒有回答）'}</p>
                </li>
              ))}
            </ol>
          </details>
        )}

        <div className="flex items-start gap-3 md:gap-4">
          <img src={interviewScene} alt="" className="hidden size-20 shrink-0 rounded-full border-2 border-ink bg-base-100 object-cover sm:block" />
          <div className="bubble min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">{q?.followUp ? '面試官追問' : '面試官'}</p>
            {phase === 'thinking' && !q ? <Thinking text="面試官看過你的資料，準備開始…" /> : (
              <p className="mt-1 text-xl leading-relaxed font-bold md:text-2xl">{q?.text}</p>
            )}
            {phase === 'thinking' && q && <div className="mt-2"><Thinking text="面試官正在聽你的回答…" /></div>}
          </div>
        </div>

        {phase === 'answering' && q && (
          <section className="panel enter p-5 md:p-6">
            {typing ? (
              <div className="grid gap-3">
                <textarea className="answer-text well" rows={5} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="測試回答" />
                <button type="button" className="btn btn-primary justify-self-end" onClick={() => { const a = typed; setTyped(''); submit(a); }}>送出</button>
              </div>
            ) : (
              <VoiceAnswer key={turns.length} onDone={submit} max={LIMITS.answer} onAudio={(u) => { audios.current[turns.length] = u; }} />
            )}
          </section>
        )}

        {phase === 'report' && <section className="panel p-6"><Thinking text="正在整理這場面試的逐題回饋，約需十幾秒…" /></section>}

        {phase === 'error' && (
          <section className="panel p-6 text-center">
            <p className="font-semibold text-error">{err}</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => retry.current()}><IconRefresh size={18} />再試一次</button>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={leaving || blocker.state === 'blocked'}
        title="要結束模擬面試嗎？"
        confirmText={turns.length ? '結束並看回饋' : '離開'}
        cancelText="繼續面試"
        onConfirm={() => {
          setLeaving(false);
          if (blocker.state === 'blocked') { blocker.proceed?.(); return; }
          if (turns.length) { stopSpeaking(); finish(turns); } else { finished.current = true; navigate('/interview'); }
        }}
        onCancel={() => { setLeaving(false); blocker.reset?.(); }}
      >
        {turns.length ? `已回答 ${turns.length} 題，可以先用目前的回答產生回饋。` : '還沒有回答任何問題，離開後不會保留紀錄。'}
      </ConfirmDialog>
    </FocusLayout>
  );
}

// ---------------------------------------------------------------
// 面試報告 #/interview/report/:id
// ---------------------------------------------------------------
export function InterviewReportPage() {
  const { id = '' } = useParams();
  const r = interviewOf(id);
  if (!r) return <NotFoundPage />;
  const audio = AUDIO.get(id) ?? [];
  const rep = r.report;
  const cta = <Link to="/interview/run" className="btn btn-primary"><IconRefresh size={18} />再面試一次</Link>;

  return (
    <Page title="面試回饋" sub={`${KINDS[r.setup.kind].name}・${new Date(r.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}・${profileLine(r.profile)}`} back={{ to: '/interview', label: '模擬面試' }} cta={cta}>
      <div className="grid gap-4 lg:gap-6">
        <Panel>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="score-pill text-4xl">{rep.overall}<span className="text-base text-muted">／5</span></span>
            <span className="text-lg font-semibold">{scoreWord(rep.overall)}</span>
            <Dots n={rep.overall} />
          </div>
          <p className="lead mt-3">{rep.summary}</p>
          <div className="mt-5 border-t-2 border-line pt-5"><DimList dims={rep.dims} /></div>
          {rep.next.length > 0 && (
            <div className="well mt-5">
              <p className="font-semibold">接下來的練習重點</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[0.9375rem] leading-relaxed">{rep.next.map((t) => <li key={t}>{t}</li>)}</ol>
              <Link to="/answers" className="btn btn-sm mt-3 bg-base-100">到應答練習逐題加強</Link>
            </div>
          )}
        </Panel>

        <Panel title="逐題回饋" bodyClass="flush">
          <ol className="rows">
            {r.turns.map((t, i) => (
              <li key={i} className="p-4 md:p-5">
                <p className="text-xs font-semibold text-muted">{t.reverse ? '反問' : t.followUp ? '追問' : `第 ${r.turns.slice(0, i + 1).filter((x) => !x.followUp && !x.reverse).length} 題`}</p>
                <p className="mt-0.5 font-bold">{t.q}</p>
                <div className="well mt-2">
                  <p className="text-xs font-semibold text-muted">你的回答</p>
                  <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line">{t.a || '（沒有回答）'}</p>
                  {audio[i] && <audio controls src={audio[i]!} className="mt-2 h-9 w-full max-w-sm" />}
                </div>
                {rep.questions[i]?.comment && <p className="mt-3 text-[0.9375rem] leading-relaxed"><b>評語：</b>{rep.questions[i].comment}</p>}
                {rep.questions[i]?.better && (
                  <p className="mt-1.5 flex items-start gap-2 text-[0.9375rem] leading-relaxed text-ink/80"><b className="shrink-0 text-ink">建議：</b><span className="flex-1">{rep.questions[i].better}</span><CopyButton text={rep.questions[i].better} /></p>
                )}
              </li>
            ))}
          </ol>
        </Panel>
        {audio.some(Boolean) && <p className="text-sm text-muted">錄音只保留到關閉或重新整理這個頁面。</p>}
      </div>
    </Page>
  );
}
