/**
 * Career Ready 的 AI 後端（Cloudflare Workers）。
 *
 * 金鑰只存在這裡（Cloudflare 的密鑰 DEEPSEEK_API_KEY），網頁拿不到。
 * 防止被拿去當免費 AI：
 *   1. 只接受 ALLOWED_ORIGINS 列出的網站；
 *   2. 只有四個固定用途的端點，提示詞在後端，前端只能送結構化欄位；
 *   3. 每個欄位都有長度上限、回覆字數有上限；
 *   4. 有設定 LIMITER（Cloudflare 速率限制）時，依 IP 限制次數。
 */
import {
  LIMITS, type AnswerFeedback, type AnswerFeedbackRequest, type Dim, type InterviewReport, type Profile,
  type ReportRequest, type Turn, type TurnRequest, type TurnResponse,
} from '../../shared/ai';
import { answerFeedbackPrompt, openingPrompt, reportPrompt, talkMessages } from './prompts';
import { transcribe, type SpeechAI } from './transcribe';
import { inventsFacts, paceOf, repeats, stateOf, wandering } from './flow';
import { mockFeedback, mockOpening, mockReport, mockTalk } from './mock';

export interface Env {
  DEEPSEEK_API_KEY?: string;
  /** 逗號分隔，例如 https://dhoper.github.io,http://localhost:5173 */
  ALLOWED_ORIGINS?: string;
  /** 預設 deepseek-flash */
  MODEL?: string;
  /** "1"：不呼叫 DeepSeek，回傳固定的測試資料（只用於本機開發與自動測試） */
  MOCK?: string;
  /** Cloudflare Workers AI，用來辨識語音 */
  AI?: SpeechAI;
  LIMITER?: { limit: (o: { key: string }) => Promise<{ success: boolean }> };
}

const DEFAULT_ORIGINS = 'https://dhoper.github.io,http://localhost:5173,http://localhost:4173';

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    // 沒有另外設定變數時，用內建的網站清單（在 Cloudflare 後台直接貼程式碼部署也能用）
    const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = allowed.includes(origin);
    const cors: Record<string, string> = okOrigin
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
      : {};
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors } });

    if (req.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/health') return json({ ok: true, mock: env.MOCK === '1', key: !!env.DEEPSEEK_API_KEY });
    if (!okOrigin) return json({ error: '不允許的來源' }, 403);
    if (req.method !== 'POST') return json({ error: '不支援的方法' }, 405);

    try {
      if (env.LIMITER) {
        const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
        const { success } = await env.LIMITER.limit({ key: ip });
        if (!success) throw new HttpError(429, '使用次數過多，請稍後再試。');
      }
      if (path === '/v1/transcribe') return json({ text: await speech(req, env) });
      const body = await readBody(req);
      if (path === '/v1/answer-feedback') return json(await answerFeedback(parseAnswer(body), env));
      if (path === '/v1/interview/turn') return json(await nextTurn(parseTurn(body), env));
      if (path === '/v1/interview/report') return json(await report(parseTurn(body), env));
      throw new HttpError(404, '找不到這個功能');
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'AI 服務暫時無法使用，請稍後再試。' }, 502);
    }
  },
};

// ---------- 輸入檢查 ----------
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > 60_000) throw new HttpError(413, '內容太長');
  try { return JSON.parse(text); } catch { throw new HttpError(400, '格式錯誤'); }
}
/** 去掉角括號，避免使用者的文字跳出提示詞裡的標籤 */
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[<>]/g, ' ').trim().slice(0, max) : '');
function parseProfile(v: unknown): Profile {
  const p = (v ?? {}) as Record<string, unknown>;
  return {
    role: clean(p.role, LIMITS.role),
    track: p.track === 'fab' ? 'fab' : 'general',
    seniority: p.seniority === 'experienced' ? 'experienced' : 'fresh',
    resume: clean(p.resume ?? p.background, LIMITS.resume),
    job: clean(p.job, LIMITS.job),
  };
}
function parseAnswer(b: Record<string, unknown>): AnswerFeedbackRequest {
  const question = clean(b.question, LIMITS.question);
  const answer = clean(b.answer, LIMITS.answer);
  if (!question) throw new HttpError(400, '缺少題目');
  if (answer.length < 5) throw new HttpError(400, '回答太短');
  return { profile: parseProfile(b.profile), question, intent: clean(b.intent, 200) || undefined, answer };
}
function parseTurn(b: Record<string, unknown>): TurnRequest & ReportRequest {
  const s = (b.setup ?? {}) as Record<string, unknown>;
  const turns: Turn[] = (Array.isArray(b.turns) ? b.turns : []).slice(0, LIMITS.turns).map((t) => {
    const x = (t ?? {}) as Record<string, unknown>;
    return { q: clean(x.q, LIMITS.question), a: clean(x.a, LIMITS.answer), reverse: x.reverse === true, off: x.off === true };
  });
  return { profile: parseProfile(b.profile), setup: { kind: s.kind === 'hr' ? 'hr' : 'manager', style: s.style === 'easy' || s.style === 'strict' ? s.style : 'normal' }, turns };
}

// ---------- 語音辨識 ----------
async function speech(req: Request, env: Env): Promise<string> {
  const tooBig = () => new HttpError(413, '錄音太長');
  if (Number(req.headers.get('Content-Length') ?? 0) > LIMITS.audioBytes + 10_000) throw tooBig();
  const form = await req.formData().catch(() => { throw new HttpError(400, '格式錯誤'); });
  const audio = form.get('audio') as unknown;
  if (!(audio instanceof Blob) || !audio.size) throw new HttpError(400, '沒有錄音');
  if (audio.size > LIMITS.audioBytes) throw tooBig();
  if (env.MOCK === '1') return '測試：這是語音辨識的文字。';
  if (!env.AI) throw new HttpError(503, '語音辨識尚未設定。');
  try {
    return await transcribe(env.AI, await audio.arrayBuffer(), form.get('lang') === 'en' ? 'en' : 'zh', clean(form.get('context'), LIMITS.context));
  } catch (e) {
    console.error('whisper', e);
    // 503：今天的免費額度用完，或服務異常；網站會改用瀏覽器內建的辨識
    throw new HttpError(503, '語音辨識暫時無法使用。');
  }
}

// ---------- 呼叫 DeepSeek ----------
type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

async function chat(env: Env, messages: Msg[], maxTokens: number, temperature = 0.4): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const content = await complete(env, messages, maxTokens, temperature, true);
    if (!content) continue;
    try { return JSON.parse(content); } catch { continue; }
  }
  throw new HttpError(502, 'AI 回覆格式有誤，請再試一次。');
}

/** 送出一次對話，回傳文字（json 為 true 時要求 JSON 格式） */
async function complete(env: Env, messages: Msg[], maxTokens: number, temperature: number, json = false): Promise<string> {
  if (!env.DEEPSEEK_API_KEY) throw new HttpError(503, 'AI 服務尚未設定金鑰。');
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({
        model: env.MODEL || 'deepseek-flash',
        thinking: { type: 'disabled' },
        temperature,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
        messages,
      }),
    });
    if (res.status === 429) throw new HttpError(429, 'AI 服務忙碌中，請稍後再試。');
    if (res.status === 402) throw new HttpError(503, 'AI 服務額度不足，請聯絡網站管理者。');
    if (!res.ok) { console.error('deepseek', res.status, await res.text()); continue; }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (content) return content;
  }
  throw new HttpError(502, 'AI 暫時沒有回應，請再試一次。');
}

const ask = (env: Env, p: { system: string; user: string }, maxTokens: number, temperature?: number) => chat(env, [{ role: 'system', content: p.system }, { role: 'user', content: p.user }], maxTokens, temperature);

// ---------- 整理 AI 回覆：分數限制在 1～5、欄位一定存在 ----------
const score = (v: unknown) => Math.max(1, Math.min(5, Math.round(Number(v)) || 3));
const str = (v: unknown, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).slice(0, n) : []);
function dims(v: unknown, names: [string, string][]): Dim[] {
  const arr = Array.isArray(v) ? (v as Record<string, unknown>[]) : [];
  return names.map(([key, name], i) => {
    const d = arr.find((x) => x?.key === key) ?? arr[i] ?? {};
    return { key, name, score: score(d.score), comment: str(d.comment, 200) };
  });
}

async function answerFeedback(r: AnswerFeedbackRequest, env: Env): Promise<AnswerFeedback> {
  const raw = env.MOCK === '1' ? mockFeedback(r) : await ask(env, answerFeedbackPrompt(r), 1400);
  return {
    overall: score(raw.overall),
    verdict: str(raw.verdict, 120),
    dims: dims(raw.dims, [['relevance', '切題'], ['evidence', '具體例子'], ['structure', '結構'], ['fit', '職務連結'], ['tone', '態度與用詞']]),
    strengths: list(raw.strengths, 3),
    improve: list(raw.improve, 3),
    revised: str(raw.revised, 1200),
    followups: list(raw.followups, 3),
  };
}

/** 面試官說的話：去掉括號說明、引號與多餘換行 */
const spoken = (t: string) => t.replace(/[（(【[][^）)】\]]*[）)】\]]/g, '').replace(/#\S+/g, '').replace(/^["「『]|["」』]$/g, '').replace(/\s*\n+\s*/g, '').trim().slice(0, LIMITS.question);

const CLOSING = {
  manager: '好，那今天就先聊到這邊。謝謝你特地過來，後續有結果，人資會再跟你聯絡。',
  hr: '好，那今天就先到這邊。謝謝你特地過來，後續有結果我會再跟你聯絡。',
};
const OFF_TOPIC = '看起來今天不太適合繼續面試，我們就先到這邊。等你準備好，歡迎再過來聊。';
const UNSURE = '這個我現在沒辦法跟你確定，之後會再跟你說明。還有其他想問的嗎？';

async function nextTurn(r: TurnRequest, env: Env): Promise<TurnResponse> {
  const mock = env.MOCK === '1';
  if (!r.turns.length) {
    const raw = mock ? mockOpening() : await ask(env, openingPrompt(r), 200, 0.8);
    return { done: false, question: spoken(str(raw.say)) || '你好，謝謝你今天過來。先請你簡單自我介紹一下。', reverse: false };
  }
  const pace = paceOf(r);
  // 重複前面的話、或收尾時亂給承諾，就重講一次
  const bad = (t: string) => !t || (pace === 'reverse' ? inventsFacts(t, r.profile.job) : repeats(t, r));
  const go = async () => {
    const raw = mock ? mockTalk(r, pace) : await chat(env, talkMessages(r, pace), 600, 0.8);
    return { say: spoken(str(raw.say)), state: stateOf(r, pace, raw.state), off: raw.off === true };
  };
  let x = await go();
  if (wandering(r, x.off)) return { done: true, closing: OFF_TOPIC };
  // 離題時本來就會重複拉回面試，不必重講
  if (bad(x.say) && !x.off) x = await go();
  if (x.state === 'end') return { done: true, closing: bad(x.say) ? CLOSING[r.setup.kind] : x.say };
  const spare = pace === 'reverse' ? UNSURE : '嗯，這部分你可以再多跟我說一點嗎？';
  return { done: false, question: (pace === 'reverse' ? bad(x.say) : !x.say) ? spare : x.say, reverse: x.state === 'wrap', off: x.off };
}

async function report(r: ReportRequest, env: Env): Promise<InterviewReport> {
  if (!r.turns.length) throw new HttpError(400, '沒有面試紀錄');
  const raw = env.MOCK === '1' ? mockReport(r) : await ask(env, reportPrompt(r), 7000, 0.2);
  const qs = Array.isArray(raw.questions) ? (raw.questions as Record<string, unknown>[]) : [];
  return {
    overall: score(raw.overall),
    verdict: str(raw.verdict, 160),
    summary: str(raw.summary, 400),
    dims: dims(raw.dims, [['clarity', '表達清楚'], ['evidence', '內容具體'], ['fit', '職務適配'], ['attitude', '態度'], ['adapt', '應變']]),
    strengths: list(raw.strengths, 3),
    questions: r.turns.map((_, i) => {
      const q = qs.find((x) => Number(x?.n) === i + 1) ?? (qs.some((x) => x?.n !== undefined) ? undefined : qs[i]);
      return { score: q ? score(q.score) : undefined, comment: str(q?.comment, 200), better: str(q?.better, 300), sample: str(q?.sample, 500) };
    }),
    next: list(raw.next, 3),
  };
}
