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
import { answerFeedbackPrompt, judgePrompt, openingPrompt, reportPrompt, reversePrompt, speakMessages } from './prompts';
import { buildPlan, decide, inventsFacts, mustAreas, toJudge } from './flow';
import { mockFeedback, mockJudge, mockOpening, mockReport, mockReverse, mockSay } from './mock';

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
  const total = Math.max(LIMITS.total.min, Math.min(LIMITS.total.max, Number(s.total) || 5));
  const turns: Turn[] = (Array.isArray(b.turns) ? b.turns : []).slice(0, LIMITS.turns).map((t) => {
    const x = (t ?? {}) as Record<string, unknown>;
    return { q: clean(x.q, LIMITS.question), a: clean(x.a, LIMITS.answer), followUp: x.followUp === true, reverse: x.reverse === true };
  });
  const plan = (Array.isArray(b.plan) ? b.plan : []).slice(0, LIMITS.total.max).map((x) => clean(x, 80)).filter(Boolean);
  return { profile: parseProfile(b.profile), setup: { kind: s.kind === 'hr' ? 'hr' : 'manager', style: s.style === 'easy' || s.style === 'strict' ? s.style : 'normal', total }, turns, plan };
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

/** 面試官說的話：去掉括號說明、引號與多餘換行 */
const spoken = (t: string) => t.replace(/[（(【[][^）)】\]]*[）)】\]]/g, '').replace(/#\S+/g, '').replace(/^["「『]|["」』]$/g, '').replace(/\s*\n+\s*/g, '').trim().slice(0, LIMITS.question);

const CLOSING = {
  manager: '好，那今天就先聊到這邊。謝謝你特地過來，後續有結果，人資會再跟你聯絡。',
  hr: '好，那今天就先到這邊。謝謝你特地過來，後續有結果我會再跟你聯絡。',
};
const UNSURE = {
  manager: '這部分我不想隨便跟你講，之後請人資跟你說明會比較準。',
  hr: '這部分要等正式核定才能確定，錄取的話我會再跟你說明。',
};

async function nextTurn(r: TurnRequest, env: Env): Promise<TurnResponse> {
  const mock = env.MOCK === '1';
  // 開場：打招呼、請對方自我介紹，同時依履歷與職缺排好整場的提問方向
  if (!r.turns.length) {
    const raw = mock ? mockOpening(r) : await ask(env, openingPrompt(r, mustAreas(r)), 900, 0.8);
    return { done: false, question: spoken(str(raw.opening)) || '你好，謝謝你今天過來。先請你簡單自我介紹一下。', followUp: false, plan: buildPlan(r, raw.plan) };
  }
  const last = r.turns[r.turns.length - 1];
  if (last.reverse) return answerReverse(r, env);

  // 沒有回答就不必判讀；判讀失敗時當成一般回答，面試照常進行
  const judge = !last.a ? toJudge({ type: 'none' })
    : toJudge(mock ? mockJudge(r) : await ask(env, judgePrompt(r), 120, 0.1).catch((e) => {
      if (e instanceof HttpError && e.status !== 502) throw e;
      return {};
    }));
  const task = decide(r, judge);
  if (task.kind === 'reverse') return { done: false, question: '好，我這邊想了解的差不多了。你有沒有什麼想問我的？', followUp: false, reverse: true };
  const say = spoken(mock ? mockSay(task) : await talk(env, speakMessages(r, task)));
  const followUp = task.kind !== 'next';
  return { done: false, question: say || (followUp ? '這部分可以再多說一點嗎？' : '那我們聊下一個部分，可以說說你過去最相關的一段經驗嗎？'), followUp };
}

const talk = (env: Env, t: { system: string; messages: Msg[] }) => complete(env, [{ role: 'system', content: t.system }, ...t.messages], 300, 0.9);

/** 反問：回答對方的問題，最多兩輪，結語固定 */
async function answerReverse(r: TurnRequest, env: Env): Promise<TurnResponse> {
  const { kind } = r.setup;
  const last = r.turns[r.turns.length - 1];
  if (!last.a) return { done: true, closing: CLOSING[kind] };
  const get = async () => (env.MOCK === '1' ? mockReverse(r) : await ask(env, reversePrompt(r), 300, 0.5));
  // 回答裡的反問句拿掉，統一由後端接「還有其他想問的嗎」
  const answerOf = (x: Record<string, unknown>) => (spoken(str(x.say)).match(/[^。！？!?]+[。！？!?]*/g) ?? []).filter((p) => !/[？?]/.test(p)).map((p) => (/[。！!]$/.test(p) ? p : `${p}。`)).join('');
  let raw = await get();
  if (raw.asked !== true) return { done: true, closing: CLOSING[kind] };
  let say = answerOf(raw);
  if (inventsFacts(say, r.profile.job)) { raw = await get(); say = answerOf(raw); }
  if (!say || inventsFacts(say, r.profile.job)) say = UNSURE[kind];
  const rounds = r.turns.filter((t) => t.reverse).length;
  if (rounds < 2 && r.turns.length < LIMITS.turns - 1) return { done: false, question: `${say}還有其他想問的嗎？`, followUp: false, reverse: true };
  return { done: true, closing: `${say}${CLOSING[kind]}`.slice(0, LIMITS.question) };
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
