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

const ERRORS: Record<string, string> = {
  'not-allowed': '麥克風權限未開啟，請在瀏覽器網址列旁的設定中允許使用麥克風。',
  'service-not-allowed': '這個瀏覽器不允許語音辨識，請改用打字作答。',
  'audio-capture': '找不到麥克風。',
  network: '語音辨識需要網路連線。',
};

export function useDictation({ lang, record, onFinal, onAudio }: { lang: 'zh' | 'en'; record?: boolean; onFinal: (text: string) => void; onAudio?: (url: string) => void }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [audio, setAudio] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const media = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[] } | null>(null);
  const final = useRef(onFinal);
  final.current = onFinal;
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
    if (record && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let text = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) final.current(res[0].transcript.trim());
        else text += res[0].transcript;
      }
      setInterim(text);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      // 部分手機無法同時錄音與辨識：放棄錄音，只做辨識
      if (e.error === 'audio-capture' && media.current) { stopMedia(); return; }
      setError(ERRORS[e.error] ?? '語音辨識發生問題，請改用打字或再試一次。');
      want.current = false;
    };
    // 瀏覽器停頓一陣子會自動結束，使用者還沒按停止就重新開始
    r.onend = () => {
      setInterim('');
      if (want.current) { try { r.start(); return; } catch { /* 略過 */ } }
      want.current = false;
      setListening(false);
      stopMedia();
    };
    rec.current = r;
    try { r.start(); } catch { want.current = false; setListening(false); }
  };

  const stop = () => {
    want.current = false;
    rec.current?.stop();
    stopMedia();
    setListening(false);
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

/** 朗讀文字（面試官的問題） */
export function speak(text: string) {
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-TW';
  const v = speechSynthesis.getVoices().find((x) => x.lang === 'zh-TW') ?? speechSynthesis.getVoices().find((x) => x.lang.startsWith('zh'));
  if (v) u.voice = v;
  u.rate = 1;
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); };
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * 只用語音作答（模擬面試）：按下開始說話，辨識的文字顯示在下方，說完按停止。
 * 不提供打字，比照實際面試要開口回答。
 */
export function VoiceAnswer({ value, onChange, onAudio, max, onListening }: {
  value: string; onChange: (v: string) => void; onAudio?: (url: string) => void; max: number; onListening?: (on: boolean) => void;
}) {
  const live = useRef(value);
  live.current = value;
  const [startAt, setStartAt] = useState(0);
  const [now, setNow] = useState(0);
  const d = useDictation({
    lang: 'zh', record: true, onAudio: (u) => onAudio?.(u),
    onFinal: (t) => {
      const cur = live.current;
      const sep = cur && !/[\s，。！？、,.!?]$/.test(cur) ? '，' : '';
      onChange((cur + sep + t).slice(0, max));
    },
  });
  useEffect(() => { onListening?.(d.listening); }, [d.listening]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!d.listening) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [d.listening]);
  const sec = d.listening ? Math.max(0, Math.floor((now - startAt) / 1000)) : 0;
  const start = () => { setStartAt(Date.now()); setNow(Date.now()); d.start(); };

  if (!d.supported) {
    return <p className="text-center text-[0.9375rem] font-semibold text-error">語音作答需要使用 Chrome、Edge 或 Safari 瀏覽器。</p>;
  }
  return (
    <div className="grid justify-items-center gap-4">
      <button type="button" className={`voice-btn ${d.listening ? 'voice-on' : ''}`} onClick={d.listening ? d.stop : start} aria-pressed={d.listening} aria-label={d.listening ? '停止回答' : '開始回答'}>
        {d.listening ? <IconPlayerStopFilled size={34} /> : <IconMicrophone size={34} />}
      </button>
      <p className="text-[0.9375rem] font-semibold tabular-nums" role="status">
        {d.listening ? <span className="text-error">回答中 {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}・說完請按停止</span> : value ? '可以送出，或按麥克風繼續補充' : '按下麥克風開始回答'}
      </p>
      {(value || d.interim) && (
        <div className="well w-full text-[0.9375rem] leading-relaxed">
          {value}<span className="text-muted">{d.interim}</span>
        </div>
      )}
      {value && !d.listening && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onChange(''); d.clearAudio(); }}>清除，重新回答</button>}
      {d.error && <p className="text-sm text-error">{d.error}</p>}
    </div>
  );
}
