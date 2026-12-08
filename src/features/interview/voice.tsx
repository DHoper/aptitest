import { useEffect, useRef, useState } from 'react';
import { IconMicrophone, IconPlayerStopFilled } from '@tabler/icons-react';
import { primeMic, useVoice } from './speech';
import { fetchSpeech, ttsReady } from './ai';

/* ------------------------------------------------------------------
 * 朗讀（面試官說話）
 * ------------------------------------------------------------------ */
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
/** 有後端聲音或瀏覽器朗讀其中之一就能說話 */
export const canSpeak = ttsSupported || typeof Audio !== 'undefined';

// 語音清單是非同步載入的，先要一次，第一句話才選得到
if (ttsSupported) speechSynthesis.getVoices();

/* 各系統中文語音的名字（Windows、Edge、macOS、iOS），備用時盡量挑女聲 */
const MALE = /yunjhe|yun-?jhe|zhiwei|yunxi|yunyang|yunjian|yunxia|kangkang|li-?mu|yu-?shu|\bmale\b|雲哲|云哲|志威|男/i;
const FEMALE = /hsiao|hanhan|yating|meijia|mei-jia|xiaoxiao|xiaoyi|huihui|yaoyao|tingting|ting-ting|lili|lisheng|sin-?ji|\bfemale\b|曉|晓|美佳|雅婷|涵涵|婷婷|女/i;

/* 備用（後端聲音不能用時）：裝置內建語音，挑台灣口音、女聲、較自然的 */
const zhVoices = () => (ttsSupported ? speechSynthesis.getVoices().filter((v) => /^(zh|cmn)[-_](Hant[-_])?(TW|CN)/i.test(v.lang)) : []);
function pickVoice(): SpeechSynthesisVoice | undefined {
  const rank = (v: SpeechSynthesisVoice) => (/TW/i.test(v.lang) ? 0 : 10) + (FEMALE.test(v.name) ? 0 : MALE.test(v.name) ? 30 : 4) + (/natural|neural|premium|enhanced/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2);
  return zhVoices().sort((a, b) => rank(a) - rank(b))[0];
}

/* 面試官的聲音由後端產生（免費的 MeloTTS 中文女聲），用同一個 <audio> 播放。
 * 手機要在使用者按按鈕時先播放過一次，之後才能自動播放，所以按「試聽」「開始面試」時呼叫 unlockAudio。 */
const player = typeof Audio !== 'undefined' ? new Audio() : null;
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA/+M4wAAAAAAAAAAAAEluZm8AAAAPAAAAAwAAAbAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq1dXV1dXV1dXV1dXV1dXV1dXV1dXV1dXV1dXV1dXV1dXV////////////////////////////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC8AAAAAAAAAGw9wruFgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+MYxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxHYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
let unlocked = false;
export function unlockAudio() {
  primeMic();
  if (!player || unlocked) return;
  unlocked = true;
  player.src = SILENT;
  player.play().then(() => { if (player.src === SILENT) player.pause(); }).catch(() => { unlocked = false; });
}

let current = 0;
let interrupt: (() => void) | null = null;
let abortFetch: AbortController | null = null;
export const stopSpeaking = () => {
  current++;
  if (ttsSupported) speechSynthesis.cancel();
  abortFetch?.abort();
  abortFetch = null;
  if (player && !player.paused) player.pause();
  interrupt?.();
  interrupt = null;
};

/** 播放後端產生的聲音。回傳 null 表示這次沒辦法用（改用瀏覽器朗讀） */
/** 後端聲音失敗過（例如沒有額度）：這次開啟頁面期間直接用瀏覽器朗讀，不再多等 */
let cloudDown = false;
let fails = 0;
async function speakCloud(text: string, id: number): Promise<boolean | null> {
  if (!player || cloudDown || !(await ttsReady('f')) || id !== current) return null;
  const ctl = new AbortController();
  abortFetch = ctl;
  let blob: Blob;
  try {
    blob = await fetchSpeech(text, 'f', ctl.signal).catch(async () => {
      // 偶爾失敗（例如次數上限）：等一下再試一次
      await new Promise((r) => setTimeout(r, 1200));
      if (id !== current) throw new Error('stopped');
      return fetchSpeech(text, 'f', ctl.signal);
    });
    fails = 0;
  } catch {
    if (id !== current) return false;
    // 連續失敗三次才放棄，改用裝置內建語音
    if (++fails >= 3) cloudDown = true;
    return null;
  }
  if (id !== current) return false;
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise<boolean | null>((resolve) => {
      const end = (v: boolean | null) => { player.onended = null; player.onerror = null; interrupt = null; resolve(v); };
      player.onended = () => end(true);
      player.onerror = () => end(null);
      interrupt = () => end(false);
      player.src = url;
      // 手機沒有解鎖時會被擋：改用瀏覽器朗讀
      player.play().catch(() => end(id === current ? null : false));
    });
  } finally { URL.revokeObjectURL(url); }
}

/** 面試官說話：用後端的聲音，不行再用裝置內建語音。唸完、被打斷或無法朗讀時結束 */
export async function speak(text: string): Promise<void> {
  stopSpeaking();
  const id = current;
  const cloud = await speakCloud(text, id);
  if (cloud !== null || id !== current || !ttsSupported) return;
  const voice = pickVoice();
  // 一句一句唸（長句在 Chrome 會中斷）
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
