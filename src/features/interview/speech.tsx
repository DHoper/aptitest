import { useEffect, useRef, useState } from 'react';
import { IconMicrophone, IconPlayerStopFilled } from '@tabler/icons-react';

/* ------------------------------------------------------------------
 * 語音作答：瀏覽器內建的語音辨識（Chrome、Edge、Safari 支援繁體中文）。
 * 辨識結果直接接在文字框後面，可以再修改。
 * 需要回放時，同時用 MediaRecorder 錄音；錄音只保留在這次開啟的頁面裡。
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
export const speechSupported = !!SR;
// 手機瀏覽器的連續辨識會重複輸出，而且無法同時錄音；改為逐句辨識、自動接續，並且不錄音
const MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

const ERRORS: Record<string, string> = {
  'not-allowed': '麥克風權限未開啟，請在瀏覽器網址列旁的設定中允許使用麥克風。',
  'service-not-allowed': '這個瀏覽器不允許語音辨識，請改用打字作答。',
  'audio-capture': '找不到麥克風。',
  network: '語音辨識需要網路連線。',
};

export function useDictation({ lang, record, onFinal, onAudio, onStopped }: {
  lang: 'zh' | 'en'; record?: boolean; onFinal: (text: string) => void; onAudio?: (url: string) => void;
  /** 使用者按停止、辨識完全結束後呼叫（尚未定稿的文字會先送進 onFinal） */
  onStopped?: () => void;
}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [audio, setAudio] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const media = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[] } | null>(null);
  const final = useRef(onFinal);
  final.current = onFinal;
  const stopped = useRef(onStopped);
  stopped.current = onStopped;
  const pending = useRef('');
  const ended = useRef<(() => void) | null>(null);
  // 錄音在停止後才產生檔案，可能已經換到下一題，所以用最後一次的回呼
  const audioCb = useRef(onAudio);
  audioCb.current = onAudio;

  const stopMedia = () => {
    const m = media.current;
    if (!m) return;
    if (m.mr.state !== 'inactive') m.mr.stop();
    m.stream.getTracks().forEach((t) => t.stop());
    media.current = null;
  };

  const start = async () => {
    if (!SR || want.current) return;
    setError('');
    want.current = true;
    setListening(true);
    pending.current = '';
    if (record && !MOBILE && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // 等待麥克風時使用者已離開
        if (!want.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        const mr = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        mr.onstop = () => { if (chunks.length) { const url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })); setAudio(url); audioCb.current?.(url); } };
        mr.start();
        media.current = { mr, stream, chunks };
      } catch { /* 錄音失敗時只做語音辨識 */ }
    }
    const r = new SR();
    r.lang = lang === 'en' ? 'en-US' : 'zh-TW';
    r.continuous = !MOBILE;
    r.interimResults = true;
    r.onresult = (e) => {
      let text = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) final.current(res[0].transcript.trim());
        else text += res[0].transcript;
      }
      pending.current = text;
      setInterim(text);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      // 部分手機無法同時錄音與辨識：放棄錄音，只做辨識
      if (e.error === 'audio-capture' && media.current) { stopMedia(); return; }
      setError(ERRORS[e.error] ?? '語音辨識發生問題，請再試一次。');
      want.current = false;
    };
    // 瀏覽器停頓一陣子會自動結束，使用者還沒按停止就重新開始
    r.onend = () => {
      if (want.current) { try { r.start(); return; } catch { /* 無法接續就結束 */ } }
      want.current = false;
      setListening(false);
      stopMedia();
      finishUp();
    };
    rec.current = r;
    try { r.start(); } catch { want.current = false; setListening(false); }
  };

  // 停止後：把還沒定稿的文字補進去，再通知外層（只做一次）
  const finishUp = () => {
    const f = ended.current;
    ended.current = null;
    if (pending.current) { final.current(pending.current.trim()); pending.current = ''; }
    setInterim('');
    if (f) f();
  };

  const stop = () => {
    want.current = false;
    ended.current = () => stopped.current?.();
    setListening(false);
    stopMedia();
    try { rec.current?.stop(); } catch { /* 已結束 */ }
    // 部分瀏覽器停止後不會觸發 onend
    window.setTimeout(() => { if (ended.current) finishUp(); }, 1500);
  };

  useEffect(() => () => { want.current = false; rec.current?.abort(); stopMedia(); }, []);
  return { supported: speechSupported, listening, interim, error, audio, start, stop, clearAudio: () => setAudio(null) };
}

/** 作答框：打字或按麥克風說話，辨識結果接在後面 */
export function AnswerBox({ value, onChange, lang = 'zh', max, record, onAudio, disabled, placeholder, rows = 7, autoFocus }: {
  value: string; onChange: (v: string) => void; lang?: 'zh' | 'en'; max: number; record?: boolean;
  onAudio?: (url: string) => void; disabled?: boolean; placeholder?: string; rows?: number; autoFocus?: boolean;
}) {
  const live = useRef(value);
  live.current = value;
  const d = useDictation({
    lang, record, onAudio: (u) => onAudio?.(u),
    onFinal: (t) => {
      const cur = live.current;
      const sep = cur && !/[\s，。！？、,.!?]$/.test(cur) ? (lang === 'en' ? ' ' : '，') : '';
      onChange((cur + sep + t).slice(0, max));
    },
  });
  useEffect(() => { if (disabled && d.listening) d.stop(); }, [disabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`answer-box ${d.listening ? 'answer-live' : ''}`}>
      <textarea
        className="answer-text"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        rows={rows}
        maxLength={max}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={placeholder ?? (d.supported ? '在這裡輸入回答，或按「語音作答」直接說。' : '在這裡輸入回答。')}
        aria-label="回答內容"
      />
      {d.interim && <p className="px-4 pb-2 text-[0.9375rem] text-muted">{d.interim}…</p>}
      <div className="answer-tools">
        {d.supported ? (
          d.listening ? (
            <button type="button" className="btn btn-error btn-sm" onClick={d.stop}><IconPlayerStopFilled size={16} />停止<span className="rec-dot" aria-hidden /></button>
          ) : (
            <button type="button" className="btn btn-sm bg-base-100" onClick={d.start} disabled={disabled}><IconMicrophone size={16} />語音作答{lang === 'en' ? '（英文）' : ''}</button>
          )
        ) : (
          <span className="text-xs text-muted">此瀏覽器不支援語音辨識，請用打字作答（建議使用 Chrome）。</span>
        )}
        <span className="ml-auto text-xs text-muted tabular-nums">{value.length}／{max}</span>
      </div>
      {d.error && <p className="border-t-2 border-line px-4 py-2 text-sm text-error">{d.error}</p>}
    </div>
  );
}
