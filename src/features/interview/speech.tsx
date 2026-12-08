import { useEffect, useRef, useState } from 'react';
import { IconMicrophone, IconPlayerStopFilled } from '@tabler/icons-react';
import { LIMITS } from '../../../shared/ai';
import { transcribe } from './ai';
import { loadProfile } from './store';

/* ------------------------------------------------------------------
 * 語音轉文字
 *   桌機：錄音 → Worker → Whisper，同時開瀏覽器內建辨識顯示即時字幕，Whisper 失敗時用它的結果。
 *   手機無法同時錄音與辨識：優先用內建辨識（有即時字幕）；
 *   內建辨識不能用或失敗過，才改成錄音 → Whisper（說完才出現文字）。
 * ------------------------------------------------------------------ */

type Rec = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
const SR = (typeof window !== 'undefined'
  ? ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
  : undefined) as (new () => Rec) | undefined;
const CAN_RECORD = typeof MediaRecorder !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.mediaDevices;
const MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
export const voiceSupported = CAN_RECORD || !!SR;

/** 這次開啟頁面期間手機的內建辨識失敗過：改用錄音 + Whisper */
let srDown = false;
/** 手機這次用內建辨識（有即時字幕） */
const mobileSR = () => MOBILE && !!SR && !srDown;

const NO_MIC = '麥克風權限未開啟，請在瀏覽器網址列旁的設定中允許使用麥克風。';
const ERRORS: Record<string, string> = {
  'not-allowed': NO_MIC,
  'service-not-allowed': '這個瀏覽器不允許語音辨識。',
  'audio-capture': '找不到麥克風。',
  network: '語音辨識需要網路連線。',
};
const join = (a: string, b: string, lang: 'zh' | 'en') => (a && b ? a + (/[\s，。！？、,.!?]$/.test(a) ? '' : lang === 'en' ? ' ' : '，') + b : a || b);

/** 給 Whisper 的參考文字：專有名詞（職務、專題、設備）才不會聽錯 */
function speechContext() {
  const p = loadProfile();
  const one = (t: string, n: number) => t.replace(/\s+/g, ' ').slice(0, n);
  return [p.role, one(p.resume, 60), one(p.job, 40)].filter(Boolean).join('。').slice(0, LIMITS.context);
}

/** 瀏覽器內建辨識。stop() 等最後一句定稿後回傳全部文字 */
function captions(lang: 'zh' | 'en', onLive: (t: string) => void, onFail: (msg: string) => void) {
  const r = new SR!();
  let text = '';
  let interim = '';
  let on = true;
  let ended: (() => void) | null = null;
  r.lang = lang === 'en' ? 'en-US' : 'zh-TW';
  // 手機的連續辨識會重複輸出，改為逐句辨識、自動接續
  r.continuous = !MOBILE;
  r.interimResults = true;
  r.onresult = (e) => {
    interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript.trim();
      if (e.results[i].isFinal) text = join(text, t, lang);
      else interim += t;
    }
    onLive(join(text, interim, lang));
  };
  r.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    on = false;
    onFail(ERRORS[e.error] ?? '語音辨識發生問題，請再試一次。');
  };
  // 停頓一陣子會自動結束，還沒按停止就接續
  r.onend = () => {
    if (on) {
      text = join(text, interim, lang);
      interim = '';
      try { r.start(); return; } catch { /* 無法接續 */ }
    }
    ended?.();
  };
  r.start();
  return {
    stop: () => new Promise<string>((resolve) => {
      const done = () => { ended = null; resolve(join(text, interim, lang)); };
      if (!on) { done(); return; }
      on = false;
      ended = done;
      try { r.stop(); } catch { /* 已結束 */ }
      // 部分瀏覽器停止後不會觸發 onend
      window.setTimeout(() => ended?.(), 1200);
    }),
    abort: () => { on = false; try { r.abort(); } catch { /* 已結束 */ } },
  };
}

async function recorder() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  const chunks: Blob[] = [];
  // 語音 24kbps 就夠，檔案小、上傳快
  const mr = new MediaRecorder(stream, { audioBitsPerSecond: 24_000 });
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.start(1000);
  return {
    stop: () => new Promise<Blob | null>((resolve) => {
      const done = () => { off(); resolve(chunks.length ? new Blob(chunks, { type: mr.mimeType }) : null); };
      if (mr.state === 'inactive') { done(); return; }
      mr.onstop = done;
      mr.stop();
    }),
    abort: () => { if (mr.state !== 'inactive') mr.stop(); off(); },
  };
}

/** failed：錄到了但辨識失敗，可以 retry */
export type VoiceState = 'idle' | 'starting' | 'listening' | 'working' | 'failed';

export function useVoice({ lang, onText, onAudio }: {
  lang: 'zh' | 'en';
  /** 辨識完成；沒有聽到內容時是空字串 */
  onText: (text: string, sec: number) => void;
  onAudio?: (url: string) => void;
}) {
  const [state, setState] = useState<VoiceState>('idle');
  const [live, setLive] = useState('');
  const [error, setError] = useState('');
  const [sec, setSec] = useState(0);
  const st = useRef<VoiceState>('idle');
  const to = (s: VoiceState) => { st.current = s; setState(s); };
  const rec = useRef<Awaited<ReturnType<typeof recorder>> | null>(null);
  const cap = useRef<ReturnType<typeof captions> | null>(null);
  const blob = useRef<Blob | null>(null);
  const backup = useRef('');
  const began = useRef(0);
  const used = useRef(0);
  /** 每次開始或離開頁面就換一號，之前還沒完成的工作不再採用 */
  const run = useRef(0);
  const cb = useRef({ onText, onAudio });
  cb.current = { onText, onAudio };

  const release = () => { rec.current?.abort(); cap.current?.abort(); rec.current = null; cap.current = null; };
  useEffect(() => () => { run.current++; st.current = 'idle'; release(); }, []);

  const start = async () => {
    if (st.current === 'starting' || st.current === 'listening' || st.current === 'working') return;
    const id = ++run.current;
    to('starting'); setError(''); setLive(''); setSec(0);
    blob.current = null;
    backup.current = '';
    const record = CAN_RECORD && !mobileSR();
    if (record) {
      try {
        const r = await recorder();
        if (id !== run.current) { r.abort(); return; }
        rec.current = r;
      } catch (e) {
        if (id !== run.current) return;
        setError((e as DOMException)?.name === 'NotFoundError' ? '找不到麥克風。' : NO_MIC);
        to('idle');
        return;
      }
    }
    if (SR && (!record || !MOBILE)) {
      try {
        cap.current = captions(lang, (t) => { if (id === run.current) setLive(t); }, (msg) => {
          // 有錄音時字幕失敗沒關係，Whisper 會處理
          if (id !== run.current || rec.current) return;
          // 手機：下一次改用錄音辨識（麥克風權限問題換方法也沒用）
          const retry = MOBILE && CAN_RECORD && msg !== NO_MIC;
          if (retry) srDown = true;
          setError(retry ? `${msg.replace(/請再試一次。$/, '')}請再試一次（會改用錄音辨識）。` : msg);
          to('idle');
        });
      } catch { /* 沒有字幕 */ }
    }
    began.current = Date.now();
    to('listening');
  };

  const recognize = async (id: number) => {
    to('working'); setError('');
    let text = '';
    if (blob.current) {
      try { text = await transcribe(blob.current, lang, speechContext()); } catch {
        if (id !== run.current) return;
        if (!backup.current) { setError('語音辨識失敗，請再辨識一次。'); to('failed'); return; }
      }
    }
    if (id !== run.current) return;
    setLive('');
    to('idle');
    cb.current.onText((text || backup.current).trim(), used.current);
  };

  const stop = async () => {
    if (st.current !== 'listening') return;
    const id = run.current;
    to('working');
    used.current = (Date.now() - began.current) / 1000;
    const [r, c] = [rec.current, cap.current];
    rec.current = null;
    cap.current = null;
    const [b, t] = await Promise.all([r?.stop() ?? null, c?.stop() ?? '']);
    if (id !== run.current) return;
    blob.current = b;
    backup.current = t;
    if (b) cb.current.onAudio?.(URL.createObjectURL(b));
    await recognize(id);
  };
  const retry = () => { if (st.current === 'failed') recognize(run.current); };

  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => {
    if (state !== 'listening') return;
    const t = window.setInterval(() => {
      const s = Math.floor((Date.now() - began.current) / 1000);
      setSec(s);
      if (s >= LIMITS.audioSec) stopRef.current();
    }, 500);
    return () => window.clearInterval(t);
  }, [state]);

  return { state, live, error, sec, captions: !!SR && (!MOBILE || mobileSR()), start, stop, retry };
}

/** 作答框：打字或按麥克風說話，辨識結果接在後面 */
export function AnswerBox({ value, onChange, lang = 'zh', max, disabled, placeholder, rows = 7, autoFocus }: {
  value: string; onChange: (v: string) => void; lang?: 'zh' | 'en'; max: number;
  disabled?: boolean; placeholder?: string; rows?: number; autoFocus?: boolean;
}) {
  const cur = useRef(value);
  cur.current = value;
  const v = useVoice({ lang, onText: (t) => { if (t) onChange(join(cur.current, t, lang).slice(0, max)); } });
  useEffect(() => { if (disabled) v.stop(); }, [disabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`answer-box ${v.state === 'listening' ? 'answer-live' : ''}`}>
      <textarea
        className="answer-text"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        rows={rows}
        maxLength={max}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={placeholder ?? (voiceSupported ? '在這裡輸入回答，或按「語音作答」直接說。' : '在這裡輸入回答。')}
        aria-label="回答內容"
      />
      {v.live && <p className="px-4 pb-2 text-[0.9375rem] text-muted">{v.live}…</p>}
      <div className="answer-tools">
        {!voiceSupported ? (
          <span className="text-xs text-muted">此瀏覽器無法使用語音，請用打字作答（建議使用 Chrome）。</span>
        ) : v.state === 'listening' ? (
          <button type="button" className="btn btn-error btn-sm" onClick={v.stop}><IconPlayerStopFilled size={16} />停止<span className="rec-dot" aria-hidden /></button>
        ) : (
          <>
            <button type="button" className="btn btn-sm bg-base-100" onClick={v.start} disabled={disabled || v.state === 'working' || v.state === 'starting'}>
              <IconMicrophone size={16} />{v.state === 'working' ? '轉成文字中…' : `語音作答${lang === 'en' ? '（英文）' : ''}`}
            </button>
            {v.state === 'failed' && <button type="button" className="btn btn-sm bg-base-100" onClick={v.retry}>再辨識一次</button>}
          </>
        )}
        <span className="ml-auto text-xs text-muted tabular-nums">{value.length}／{max}</span>
      </div>
      {v.error && <p className="border-t-2 border-line px-4 py-2 text-sm text-error">{v.error}</p>}
    </div>
  );
}
