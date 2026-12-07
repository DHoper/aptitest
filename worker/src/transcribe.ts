import { Buffer } from 'node:buffer';
import { LIMITS } from '../../shared/ai';

export interface SpeechAI { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }

const MODEL = '@cf/openai/whisper-large-v3-turbo';
/** 沒有聲音時 Whisper 常憑空產生的句子（訓練資料裡的影片字幕） */
const GHOST = /字幕.{0,6}(提供|製作|志愿|志願)|Amara|(請|请)不吝|點贊|点赞|訂閱.{0,6}轉發|明鏡與點點|感謝(您的)?(觀看|收看)|谢谢(观看|收看)|^thank(s| you) for watching/i;

/** 錄音轉文字；沒有聽到內容時回傳空字串 */
export async function transcribe(ai: SpeechAI, audio: ArrayBuffer, lang: 'zh' | 'en', context: string): Promise<string> {
  // 開頭提示：讓模型輸出繁體中文與標點，並優先辨識常見面試用語與這位求職者的履歷、職缺內容
  const hint = lang === 'en' ? 'A job interview answer.' : `以下是台灣的求職面試，使用繁體中文。多益、輪班、做二休二、無塵室、無塵衣、良率、新鮮人。${context}`;
  const out = (await ai.run(MODEL, {
    audio: Buffer.from(audio).toString('base64'),
    task: 'transcribe',
    language: lang,
    vad_filter: true,
    condition_on_previous_text: false,
    initial_prompt: hint,
  })) as { text?: string };
  const text = (out.text ?? '').trim();
  if (text.length < 40 && (GHOST.test(text) || hint.includes(text))) return '';
  // 中文字之間多餘的空白、半形標點
  const tidy = lang === 'en' ? text : text.replace(/([\u4e00-\u9fff，。！？、])\s+(?=[\u4e00-\u9fff，。！？、])/g, '$1').replace(/([\u4e00-\u9fff]),\s*/g, '$1，').replace(/([\u4e00-\u9fff])\?/g, '$1？');
  return tidy.slice(0, LIMITS.answer);
}
