/**
 * 面試官的聲音：Azure 語音服務（免費方案每月 50 萬字）。
 * 手機瀏覽器的內建朗讀常常只有一個中文聲音、選不到男女，所以由後端產生。
 * 沒有設定金鑰時回傳 503，網站改用瀏覽器內建朗讀。
 */
export const TTS_MAX = 600;

const VOICES = { f: 'zh-TW-HsiaoChenNeural', m: 'zh-TW-YunJheNeural' } as const;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function synthesize(key: string, region: string, text: string, gender: 'f' | 'm'): Promise<ArrayBuffer> {
  const ssml = `<speak version="1.0" xml:lang="zh-TW"><voice name="${VOICES[gender]}"><prosody rate="+5%">${esc(text)}</prosody></voice></speak>`;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'career-ready-ai',
    },
    body: ssml,
  });
  if (!res.ok) throw new Error(`azure tts ${res.status}`);
  return res.arrayBuffer();
}

/**
 * 沒有 Azure 金鑰時：透過 Cloudflare 同一個 AI 綁定呼叫 OpenAI TTS（每字 US$0.000015，一場面試約 NT$1）。
 * 費用從 Cloudflare 帳號預付的 AI Gateway 額度扣，不需要另外的金鑰；沒有額度時會失敗，網站改用瀏覽器朗讀。
 */
const CF_VOICES = { f: 'nova', m: 'onyx' } as const;
export async function synthesizeCF(ai: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }, text: string, gender: 'f' | 'm'): Promise<ArrayBuffer> {
  const out = await ai.run('openai/tts-1', { text, voice: CF_VOICES[gender], response_format: 'mp3', speed: 1.05 });
  if (out instanceof ArrayBuffer) return out;
  if (out instanceof ReadableStream) return new Response(out).arrayBuffer();
  const o = out as { audio?: string; result?: { audio?: string } };
  const audio = o.audio ?? o.result?.audio;
  if (!audio) throw new Error('tts: no audio');
  if (/^https?:\/\//.test(audio)) {
    const res = await fetch(audio);
    if (!res.ok) throw new Error(`tts fetch ${res.status}`);
    return res.arrayBuffer();
  }
  const bin = atob(audio.replace(/^data:[^,]*,/, ''));
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

/** 免費（Workers AI 每日額度）：MeloTTS 中文，只有女聲 */
export async function synthesizeMelo(ai: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }, text: string): Promise<ArrayBuffer> {
  const out = (await ai.run('@cf/myshell-ai/melotts', { prompt: text, lang: 'zh' })) as { audio?: string } | string;
  const audio = typeof out === 'string' ? out : out.audio;
  if (!audio) throw new Error('melotts: no audio');
  const bin = atob(audio);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}
