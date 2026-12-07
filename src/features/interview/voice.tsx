import { useEffect, useRef, useState } from 'react';
import { IconMicrophone, IconPlayerStopFilled } from '@tabler/icons-react';
import { useVoice } from './speech';

/* ------------------------------------------------------------------
 * 朗讀（面試官說話）
 * ------------------------------------------------------------------ */
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** 挑最自然的中文語音，台灣口音優先 */
function bestVoice(): SpeechSynthesisVoice | undefined {
  const rank = (v: SpeechSynthesisVoice) => (/TW/i.test(v.lang) ? 0 : 10) + (/natural|neural|premium|enhanced/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2);
  return speechSynthesis.getVoices().filter((v) => /^zh[-_](TW|CN)/i.test(v.lang)).sort((a, b) => rank(a) - rank(b))[0];
}

let current = 0;
let interrupt: (() => void) | null = null;
export const stopSpeaking = () => {
  current++;
  if (ttsSupported) speechSynthesis.cancel();
  interrupt?.();
  interrupt = null;
};

/** 一句一句唸（長句在 Chrome 會中斷）。唸完、被打斷或無法朗讀時結束 */
export async function speak(text: string): Promise<void> {
  if (!ttsSupported) return;
  stopSpeaking();
  const id = current;
  const voice = bestVoice();
  for (const part of text.match(/[^。！？!?]+[。！？!?]*/g) ?? [text]) {
    const ok = await new Promise<boolean>((resolve) => {
      // 有些瀏覽器不會觸發 onend，依字數設上限
      const timer = window.setTimeout(() => resolve(true), 4000 + part.length * 400);
      const end = (v: boolean) => { window.clearTimeout(timer); resolve(v); };
      const u = new SpeechSynthesisUtterance(part);
      u.lang = 'zh-TW';
      if (voice) u.voice = voice;
      u.rate = 1.05;
      u.onend = () => end(true);
      u.onerror = () => end(false);
      interrupt = () => end(false);
      speechSynthesis.speak(u);
    });
    if (!ok || id !== current) return;
  }
}

/* ------------------------------------------------------------------
 * 麥克風
 * ------------------------------------------------------------------ */
export type MicState = 'idle' | 'asking' | 'ok' | 'denied' | 'missing';

/** 進場前試麥克風：取得權限並顯示音量 */
export function useMicTest() {
  const [state, setState] = useState<MicState>('idle');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  const off = useRef<() => void>(() => {});
  const dead = useRef(false);

  const start = async () => {
    off.current();
    setState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const stopTracks = () => stream.getTracks().forEach((t) => t.stop());
      if (dead.current) { stopTracks(); return; }
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const t = window.setInterval(() => {
        an.getByteTimeDomainData(buf);
        const peak = buf.reduce((m, x) => Math.max(m, Math.abs(x - 128)), 0) / 128;
        setLevel(Math.min(1, peak * 2));
        if (peak > 0.12) setHeard(true);
      }, 80);
      off.current = () => { window.clearInterval(t); stopTracks(); ctx.close().catch(() => {}); off.current = () => {}; };
      setState('ok');
    } catch (e) {
      if (!dead.current) setState((e as DOMException)?.name === 'NotFoundError' ? 'missing' : 'denied');
    }
  };
  // 按「開始面試」時允許視窗可能還開著：標記結束，之後取得的麥克風直接關掉
  const stop = () => { dead.current = true; off.current(); };
  useEffect(() => { dead.current = false; return stop; }, []);
  return { state, level, heard, start, stop };
}

/** 模擬面試的語音作答：一顯示就開始收音，按「回答完畢」辨識並送出 */
export function VoiceAnswer({ onDone, onAudio, max }: {
  onDone: (text: string, sec: number) => void; onAudio?: (url: string) => void; max: number;
}) {
  const [empty, setEmpty] = useState(false);
  const v = useVoice({
    lang: 'zh', onAudio,
    onText: (t, sec) => { if (t) onDone(t.slice(0, max), sec); else setEmpty(true); },
  });
  const start = () => { stopSpeaking(); setEmpty(false); v.start(); };
  useEffect(() => { start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex min-w-0 flex-1 items-center gap-2 font-semibold" role="status">
          {v.state === 'listening' ? (
            <><span className="live-dot" aria-hidden />輪到你回答<span className="text-muted tabular-nums">{Math.floor(v.sec / 60)}:{String(v.sec % 60).padStart(2, '0')}</span></>
          ) : v.state === 'working' ? '正在整理你的回答…' : v.state === 'starting' ? '開啟麥克風…' : '麥克風已停止'}
        </p>
        {v.state === 'listening' && <button type="button" className="btn btn-primary" onClick={v.stop}><IconPlayerStopFilled size={18} />回答完畢</button>}
        {v.state === 'failed' && <button type="button" className="btn bg-base-100" onClick={v.retry}>再辨識一次</button>}
        {(v.state === 'idle' || v.state === 'failed') && <button type="button" className="btn btn-primary" onClick={start}><IconMicrophone size={18} />{v.state === 'failed' ? '重新回答' : '開始回答'}</button>}
      </div>
      <div className="well min-h-20 leading-relaxed">
        {v.live ? <span className="text-ink/80">{v.live}</span> : <span className="text-muted">{v.captions ? '你說的話會顯示在這裡。' : '說完按「回答完畢」，會自動轉成文字。'}</span>}
      </div>
      {v.state === 'listening' && v.sec >= 120 && <p className="text-sm text-muted">已經超過兩分鐘，可以準備收尾了。</p>}
      {empty && v.state === 'idle' && <p className="text-sm text-error">沒有收到聲音，請確認麥克風後再按「開始回答」。</p>}
      {v.error && <p className="text-sm text-error">{v.error}</p>}
    </div>
  );
}
