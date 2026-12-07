/**
 * Career Ready 的 AI 後端（Cloudflare Workers）。
 *
 * 金鑰只存在這裡（Cloudflare 的密鑰 DEEPSEEK_API_KEY），網頁拿不到。
 * 防止被拿去當免費 AI：
 *   1. 只接受 ALLOWED_ORIGINS 列出的網站；
 *   2. 只有三個固定用途的端點，提示詞在後端，前端只能送結構化欄位；
 *   3. 每個欄位都有長度上限、回覆字數有上限；
 *   4. 有設定 LIMITER（Cloudflare 速率限制）時，依 IP 限制次數。
 */
import {
  LIMITS, type AnswerFeedback, type AnswerFeedbackRequest, type Dim, type InterviewReport, type Profile,
  type ReportRequest, type Turn, type TurnRequest, type TurnResponse,
} from '../../shared/ai';
import { answerFeedbackPrompt, openingPrompt, reportPrompt, TURN_MARK, turnMessages, type TurnStage } from './prompts';
import { mockFeedback, mockOpening, mockReport, mockTurnText } from './mock';

export interface Env {
  DEEPSEEK_API_KEY?: string;
  /** 逗號分隔，例如 https://dhoper.github.io,http://localhost:5173 */
  ALLOWED_ORIGINS?: string;
  /** 預設 deepseek-flash */
  MODEL?: string;
  /** "1"：不呼叫 DeepSeek，回傳固定的測試資料（只用於本機開發與自動測試） */
  MOCK?: string;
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
  if (text.length > 30_000) throw new HttpError(413, '內容太長');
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
  const total = Math.max(LIMITS.total.min, Math.min(LIMITS.total.max, Number(s.total) || 5));
  const turns: Turn[] = (Array.isArray(b.turns) ? b.turns : []).slice(0, LIMITS.turns).map((t) => {
    const x = (t ?? {}) as Record<string, unknown>;
    return { q: clean(x.q, LIMITS.question), a: clean(x.a, LIMITS.answer), followUp: x.followUp === true, reverse: x.reverse === true };
  });
  const plan = (Array.isArray(b.plan) ? b.plan : []).slice(0, LIMITS.total.max).map((x) => clean(x, 80)).filter(Boolean);
  return { profile: parseProfile(b.profile), setup: { kind: s.kind === 'hr' ? 'hr' : 'manager', total }, turns, plan };
}

// ---------- 呼叫 DeepSeek ----------
type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

async function chat(env: Env, system: string, user: string, maxTokens: number, temperature = 0.4): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const content = await complete(env, [{ role: 'system', content: system }, { role: 'user', content: user }], maxTokens, temperature, true);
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

const ask = (env: Env, p: { system: string; user: string }, maxTokens: number, temperature?: number) => chat(env, p.system, p.user, maxTokens, temperature);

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

async function nextTurn(r: TurnRequest, env: Env): Promise<TurnResponse> {
  // 開場：打招呼、請對方自我介紹，同時依履歷與職缺排好整場的提問方向
  if (!r.turns.length) {
    const raw = env.MOCK === '1' ? mockOpening(r) : await ask(env, openingPrompt(r), 500, 1.0);
    const plan = list(raw.plan, r.setup.total).map((x) => x.slice(0, 80));
    return { done: false, question: str(raw.opening, LIMITS.question) || '你好，謝謝你今天過來。先請你簡單自我介紹一下。', followUp: false, plan };
  }
  const mainAsked = r.turns.filter((t) => !t.followUp && !t.reverse).length;
  const last = r.turns[r.turns.length - 1];
  const follows = r.turns.filter((t) => t.followUp).length;
  const mayFollow = !last.followUp && !last.reverse && follows < Math.ceil(r.setup.total / 2);
  const needMain = mainAsked < r.setup.total;
  // 流程：主問題（可追問）→ 收尾反問「有沒有想問的」→ 回應對方的問題並結束
  const stage: TurnStage = last.reverse || r.turns.length >= LIMITS.turns - 1 ? 'closing' : needMain ? 'main' : mayFollow ? 'wrap' : 'reverse';

  let text: string;
  if (env.MOCK === '1') {
    text = mockTurnText(r, stage, mayFollow);
  } else {
    const t = turnMessages(r, stage, mayFollow, mainAsked);
    // DeepSeek 建議一般對話用 1.3；面試官要穩定一點，用 1.1
    text = await complete(env, [{ role: 'system', content: t.system }, ...t.messages], 400, 1.1);
  }
  const said = text.replace(/#(追問|下一題|反問|結束)/g, '').replace(/[ \t]+\n/g, '\n').trim().slice(0, LIMITS.question);
  if (stage === 'closing') return { done: true, closing: said || '好，今天就先到這邊，謝謝你過來，之後會再通知你結果。' };
  const followUp = text.includes(TURN_MARK.follow) && mayFollow && stage !== 'reverse';
  if (followUp) return { done: false, question: said, followUp: true };
  if (stage === 'main') return { done: false, question: said || '好，那可以再多說一點你過去實際負責過的工作嗎？', followUp: false };
  // wrap 沒有追問、或 reverse：進入反問
  return { done: false, question: text.includes(TURN_MARK.reverse) && said ? said : '好，我這邊想了解的差不多了。你有沒有什麼想問我們的？', followUp: false, reverse: true };
}

async function report(r: ReportRequest, env: Env): Promise<InterviewReport> {
  if (!r.turns.length) throw new HttpError(400, '沒有面試紀錄');
  const raw = env.MOCK === '1' ? mockReport(r) : await ask(env, reportPrompt(r), 2200);
  const qs = Array.isArray(raw.questions) ? (raw.questions as Record<string, unknown>[]) : [];
  return {
    overall: score(raw.overall),
    summary: str(raw.summary, 400),
    dims: dims(raw.dims, [['clarity', '表達清楚'], ['evidence', '內容具體'], ['fit', '職務適配'], ['attitude', '態度'], ['adapt', '應變']]),
    questions: r.turns.map((_, i) => ({ comment: str(qs[i]?.comment, 200), better: str(qs[i]?.better, 300) })),
    next: list(raw.next, 3),
  };
}
