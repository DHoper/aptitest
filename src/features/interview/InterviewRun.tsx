import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router';
import { IconCheck, IconMicrophone, IconPlayerPlay, IconRefresh, IconVolume, IconVolumeOff } from '@tabler/icons-react';
import { LIMITS, type InterviewSetup, type Turn } from '../../../shared/ai';
import { ConfirmDialog, FocusLayout } from '../tests/Runner';
import { NotFoundPage } from '../../shell/pages';
import { AiError, getReport, getTurn, useAiReady } from './ai';
import { loadProfile, saveInterview } from './store';
import { speechSupported } from './speech';
import { speak, stopSpeaking, ttsSupported, useMicTest, VoiceAnswer } from './voice';
import { AUDIO, Interviewer, KINDS, loadSettings, type Mood, saveSettings, type Settings, STYLES } from './interviewer';
import { Thinking } from './ui';

/** 進場前：試麥克風與聲音。按下按鈕也讓瀏覽器允許播放聲音 */
function Lobby({ settings, onEnter, onVoice }: { settings: Settings; onEnter: () => void; onVoice: (v: boolean) => void }) {
  const mic = useMicTest();
  const k = KINDS[settings.kind];
  const bad = mic.state === 'denied' ? '麥克風權限未開啟，請在網址列旁的設定允許使用麥克風，再試一次。' : mic.state === 'missing' ? '找不到麥克風，請接上後再試一次。' : '';
  return (
    <section className="panel grid gap-6 p-5 md:p-8">
      <div className="flex items-center gap-4">
        <span className="iv-frame size-24 shrink-0"><Interviewer kind={settings.kind} /></span>
        <div>
          <h2 className="text-xl font-bold">{k.who}準備好了</h2>
          <p className="mt-0.5 text-muted">{k.title}・{STYLES[settings.style].name}・{settings.total} 題</p>
        </div>
      </div>
      <div className="well grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1 font-semibold">麥克風</span>
          {mic.state === 'ok' ? (
            <span className="flex items-center gap-1.5 text-sm font-semibold" role="status">{mic.heard ? <><IconCheck size={18} className="text-success" />收音正常</> : '請說一句話試試'}</span>
          ) : (
            <button type="button" className="btn btn-sm bg-base-100" onClick={mic.start} disabled={mic.state === 'asking'}><IconMicrophone size={16} />{mic.state === 'asking' ? '等待允許…' : '測試麥克風'}</button>
          )}
        </div>
        {mic.state === 'ok' && <div className="meter" aria-hidden><span style={{ transform: `scaleX(${mic.level})` }} /></div>}
        {bad && <p className="text-sm text-error">{bad}</p>}
        {ttsSupported && (
          <div className="flex flex-wrap items-center gap-3 border-t-2 border-line pt-3">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input type="checkbox" className="toggle toggle-primary toggle-sm" checked={settings.voice} onChange={(e) => onVoice(e.target.checked)} />
              <span className="font-semibold">面試官用語音說話</span>
            </label>
            <button type="button" className="btn btn-sm bg-base-100" onClick={() => speak('你好，聽得到我的聲音嗎？')}><IconVolume size={16} />試聽</button>
          </div>
        )}
      </div>
      <ul className="list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-ink/80">
        <li>面試官說完後會自動開始收音，說完按「回答完畢」。</li>
        <li>沒聽清楚，可以直接請面試官再說一次。</li>
      </ul>
      <button type="button" className="btn btn-primary btn-lg" onClick={() => { mic.stop(); stopSpeaking(); onEnter(); }}><IconPlayerPlay size={20} />開始面試</button>
    </section>
  );
}

type Phase = 'lobby' | 'thinking' | 'speaking' | 'answering' | 'closing' | 'error';
interface Question { text: string; followUp: boolean; reverse?: boolean }

/** 面試進行 #/interview/run（專注模式） */
export function InterviewRun() {
  const aiReady = useAiReady();
  const navigate = useNavigate();
  const [profile] = useState(loadProfile);
  const [settings, setSettings] = useState(loadSettings);
  const setup: InterviewSetup = { kind: settings.kind, style: settings.style, total: settings.total };
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState<Question | null>(null);
  const [phase, setPhase] = useState<Phase>('lobby');
  const [err, setErr] = useState('');
  const [leaving, setLeaving] = useState(false);
  const voice = useRef(settings.voice);
  const audios = useRef<(string | null)[]>([]);
  const secs = useRef<number[]>([]);
  const plan = useRef<string[]>([]);
  const retry = useRef<() => void>(() => {});
  const alive = useRef(true);
  /** 已經開始整理回饋：之後才回來的面試官回覆不採用 */
  const ending = useRef(false);
  /** 報告已存好或使用者確定離開：換頁時不再詢問 */
  const finished = useRef(false);
  // 開發測試用：網址加 ?dev=type 可以打字回答（畫面上不提供入口）
  const typing = useSearchParams()[0].get('dev') === 'type';
  const [typed, setTyped] = useState('');

  const blocker = useBlocker(({ currentLocation, nextLocation }) => phase !== 'lobby' && !finished.current && currentLocation.pathname !== nextLocation.pathname);
  const setVoice = (v: boolean) => {
    const n = { ...settings, voice: v };
    voice.current = v;
    setSettings(n);
    saveSettings(n);
    if (!v) stopSpeaking();
  };

  const fail = (e: unknown) => {
    if (!alive.current) return;
    setErr(e instanceof AiError ? e.message : '連線發生問題。');
    setPhase('error');
  };
  /** 面試官說話，說完（或被略過）就輪到求職者 */
  const say = async (text: string) => {
    setPhase('speaking');
    if (voice.current) await speak(text);
    if (alive.current && !ending.current) setPhase('answering');
  };
  const ask = async (list: Turn[]) => {
    setPhase('thinking'); setErr('');
    retry.current = () => ask(list);
    try {
      const r = await getTurn({ profile, setup, turns: list, plan: plan.current });
      if (!alive.current || ending.current) return;
      if (r.done) { finish(list, r.closing); return; }
      if (r.plan?.length) plan.current = r.plan;
      setQ({ text: r.question, followUp: r.followUp, reverse: r.reverse });
      say(r.question);
    } catch (e) { if (!ending.current) fail(e); }
  };
  /** 結束：面試官說結語，同時整理回饋，兩個都好了才換頁 */
  const finish = async (list: Turn[], closing?: string) => {
    ending.current = true;
    setPhase('closing'); setErr('');
    retry.current = () => finish(list);
    if (closing) setQ({ text: closing, followUp: false });
    try {
      const [report] = await Promise.all([getReport({ profile, setup, turns: list }), closing && voice.current ? speak(closing) : undefined]);
      if (!alive.current) return;
      const id = `i${Date.now()}`;
      saveInterview({ id, at: Date.now(), profile, setup, turns: list, report, secs: secs.current });
      AUDIO.set(id, audios.current);
      finished.current = true;
      navigate(`/interview/report/${id}`, { replace: true });
    } catch (e) { fail(e); }
  };
  const submit = (a: string, sec: number) => {
    if (!q || phase !== 'answering') return;
    stopSpeaking();
    const list = [...turns, { q: q.text, a: a.trim(), followUp: q.followUp, reverse: q.reverse }];
    audios.current[turns.length] ??= null;
    secs.current[turns.length] = Math.round(sec);
    setTurns(list);
    ask(list);
  };

  useEffect(() => { alive.current = true; return () => { alive.current = false; stopSpeaking(); }; }, []);

  if (aiReady === false || (!speechSupported && !typing)) return <NotFoundPage />;

  const k = KINDS[settings.kind];
  const main = turns.filter((t) => !t.followUp && !t.reverse).length;
  const current = q && !q.followUp && !q.reverse && (phase === 'speaking' || phase === 'answering') ? 1 : 0;
  const no = Math.max(1, Math.min(main + current, settings.total));
  const mood: Mood = phase === 'thinking' ? 'thinking' : phase === 'speaking' ? 'speaking' : phase === 'answering' ? 'listening' : 'idle';
  const status = { lobby: '', thinking: '思考中', speaking: '說話中', answering: '正在聽你說', closing: '面試結束', error: '' }[phase];
  const index = turns.length;

  return (
    <FocusLayout
      onExit={() => (phase === 'lobby' ? navigate('/interview') : setLeaving(true))}
      exitLabel="離開模擬面試"
      title={k.name}
      sub={phase === 'lobby' ? '準備' : phase === 'closing' ? '面試結束' : q?.reverse ? '最後：換你提問' : `第 ${no} 題，共 ${settings.total} 題${q?.followUp ? '・追問' : ''}`}
      progress={phase === 'lobby' ? 0 : phase === 'closing' ? 1 : main / (settings.total + 1)}
      right={phase !== 'lobby' && ttsSupported ? (
        <button type="button" className="btn btn-ghost btn-square btn-sm" onClick={() => setVoice(!settings.voice)} aria-pressed={settings.voice} aria-label="面試官語音" title={settings.voice ? '關閉面試官語音' : '開啟面試官語音'}>
          {settings.voice ? <IconVolume size={20} /> : <IconVolumeOff size={20} />}
        </button>
      ) : undefined}
    >
      {phase === 'lobby' ? (
        <Lobby settings={settings} onVoice={setVoice} onEnter={() => ask([])} />
      ) : (
        <div className="grid gap-4">
          <section className={`room room-${mood}`}>
            <span className="iv-frame room-face"><Interviewer kind={settings.kind} mood={mood} /></span>
            <p className="text-sm"><b>{k.who}</b><span className="ml-2 text-muted" role="status">{status}</span></p>
            <div className="room-line" aria-live="polite">
              {phase === 'thinking' ? <span className="thinking" aria-hidden><span /><span /><span /></span> : <p className="text-lg leading-relaxed font-semibold md:text-xl">{q?.text}</p>}
            </div>
            {phase === 'speaking' && settings.voice && <button type="button" className="btn btn-sm bg-base-100" onClick={stopSpeaking}>直接回答</button>}
          </section>

          {phase === 'answering' && (
            <section className="panel enter p-4 md:p-5">
              {typing ? (
                <div className="grid gap-3">
                  <textarea className="answer-text well" rows={4} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="測試回答" />
                  <button type="button" className="btn btn-primary justify-self-end" onClick={() => { const a = typed; setTyped(''); submit(a, 30); }}>送出</button>
                </div>
              ) : (
                <VoiceAnswer key={index} onDone={submit} max={LIMITS.answer} onAudio={(u) => { audios.current[index] = u; }} />
              )}
            </section>
          )}
          {phase === 'closing' && <section className="panel p-5"><Thinking text="正在整理逐題回饋，約需半分鐘，請不要關閉頁面。" /></section>}
          {phase === 'error' && (
            <section className="panel p-6 text-center">
              <p className="font-semibold text-error">{err}</p>
              <p className="mt-1 text-sm text-muted">前面的回答都還在。</p>
              <button type="button" className="btn btn-primary mt-4" onClick={() => retry.current()}><IconRefresh size={18} />再試一次</button>
            </section>
          )}

          {turns.length > 0 && (
            <details className="panel px-5 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-muted">對話紀錄（{turns.length}）</summary>
              <ol className="mt-3 space-y-3">
                {turns.map((t, i) => (
                  <li key={i} className="text-[0.9375rem] leading-relaxed">
                    <p className="font-semibold">{k.who}：{t.q}</p>
                    <p className="text-ink/70">你：{t.a || '（沒有回答）'}</p>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      )}

      <ConfirmDialog
        open={leaving || blocker.state === 'blocked'}
        title="要結束模擬面試嗎？"
        confirmText={blocker.state === 'blocked' || !turns.length || phase === 'closing' ? '離開' : '結束並看回饋'}
        cancelText="繼續面試"
        onConfirm={() => {
          setLeaving(false);
          if (blocker.state === 'blocked') { blocker.proceed?.(); return; }
          ending.current = true;
          stopSpeaking();
          if (turns.length && phase !== 'closing') finish(turns);
          else { finished.current = true; navigate('/interview'); }
        }}
        onCancel={() => { setLeaving(false); blocker.reset?.(); }}
      >
        {blocker.state === 'blocked' || phase === 'closing' ? '現在離開，這場面試不會保留紀錄。' : turns.length ? `已回答 ${turns.length} 題，可以先用目前的回答產生回饋。` : '還沒有回答任何問題，離開後不會保留紀錄。'}
      </ConfirmDialog>
    </FocusLayout>
  );
}
