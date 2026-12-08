import { transcribe } from './ai';

/* ------------------------------------------------------------------
 * 邊說邊辨識：和一般語音 App 一樣，錄音時在停頓處切段，每段送 Whisper，
 * 文字一段一段出現。同一支麥克風、同一個辨識引擎，手機也能用。
 * 每段是獨立的 16kHz WAV，不需要整段重送，總用量和說完再辨識一樣。
 * ------------------------------------------------------------------ */

const RATE = 16_000;
const MIN_SEC = 5; // 至少這麼長才切（後端每分鐘有次數上限）
const MAX_SEC = 15; // 沒有停頓也在這裡切
const PAUSE_SEC = 0.35; // 停頓多久算一句說完
const VOICE_RMS = 0.012; // 高於這個音量算有說話

let shared: AudioContext | null = null;
/** 手機要在按按鈕時建立/恢復 AudioContext，之後才能處理麥克風聲音 */
export function primeMic() {
  try {
    shared ??= new AudioContext();
    if (shared.state === 'suspended') shared.resume().catch(() => {});
  } catch { /* 不支援 */ }
}

function wav(pcm: Float32Array): Blob {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([buf], { type: 'audio/wav' });
}

export type Live = { stop: () => Promise<{ text: string; ok: boolean }>; abort: () => void };

/**
 * 開始邊說邊辨識。onText 收到目前已辨識的全部文字。
 * 回傳 null：這個瀏覽器沒辦法（呼叫端改用說完再整段辨識）。
 * stop() 的 ok 為 false：有段落辨識失敗或沒有收到聲音，呼叫端應改用整段錄音辨識。
 */
export function liveTranscribe(stream: MediaStream, lang: 'zh' | 'en', context: () => string, join: (a: string, b: string) => string, onText: (t: string) => void): Live | null {
  primeMic();
  const ctx = shared;
  if (!ctx || typeof ctx.createScriptProcessor !== 'function') return null;
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);

  const step = ctx.sampleRate / RATE;
  let pos = 0; // 下一個要取樣的位置（相對於目前這批）
  let seg: number[] = [];
  let voiced = false;
  let quiet = 0; // 連續安靜的秒數
  let frames = 0;
  let text = '';
  let ok = true;
  let alive = true;
  let chain = Promise.resolve();

  const send = (pcm: Float32Array) => {
    chain = chain.then(async () => {
      if (!alive || !ok) return;
      try {
        // 前一段的結尾當參考，斷句和用字才接得上
        const hint = (text.slice(-40) + '。' + context()).slice(0, 120);
        const t = (await transcribe(wav(pcm), lang, hint)).trim();
        if (!alive) return;
        if (t) { text = join(text, t); onText(text); }
      } catch { ok = false; }
    });
  };
  const cut = () => {
    if (voiced && seg.length > RATE * 0.4) send(Float32Array.from(seg));
    seg = []; voiced = false; quiet = 0;
  };

  proc.onaudioprocess = (e) => {
    if (!alive) return;
    const input = e.inputBuffer.getChannelData(0);
    frames++;
    let sum = 0;
    for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
    const loud = Math.sqrt(sum / input.length) > VOICE_RMS;
    // 降到 16kHz
    for (; pos < input.length; pos += step) seg.push(input[Math.floor(pos)]);
    pos -= input.length;
    if (loud) { voiced = true; quiet = 0; } else quiet += input.length / ctx.sampleRate;
    const sec = seg.length / RATE;
    if ((sec >= MIN_SEC && voiced && quiet >= PAUSE_SEC) || sec >= MAX_SEC) cut();
    // 一直安靜就丟掉，不送空白
    else if (!voiced && sec >= MIN_SEC) { seg = []; quiet = 0; }
  };

  const off = () => { alive = false; proc.onaudioprocess = null; try { src.disconnect(); proc.disconnect(); mute.disconnect(); } catch { /* 已斷開 */ } };
  return {
    stop: async () => {
      if (alive) cut();
      proc.onaudioprocess = null;
      await chain;
      off();
      // 完全沒收到聲音資料（例如手機的 AudioContext 沒啟動）：交給整段辨識
      return { text, ok: ok && frames > 0 };
    },
    abort: off,
  };
}
