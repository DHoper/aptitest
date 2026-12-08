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
