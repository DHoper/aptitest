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
  type ReportRequest, type ReqMatch, type ResumeCheck, type ResumeCheckRequest, type Turn, type TurnRequest, type TurnResponse,
} from '../../shared/ai';
import { answerFeedbackPrompt, openingPrompt, reportPrompt, resumeCheckPrompt, talkMessages } from './prompts';
import { transcribe, type SpeechAI } from './transcribe';
import { synthesize, synthesizeCF, synthesizeMelo, TTS_MAX } from './tts';
import { invented, quoted } from './grounding';
import { inventsFacts, paceOf, repeats, stateOf, wandering } from './flow';
import { mockFeedback, mockOpening, mockReport, mockResume, mockTalk } from './mock';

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
  /** Azure 語音服務：面試官的聲音（沒設定時網站用瀏覽器內建朗讀） */
  AZURE_SPEECH_KEY?: string;
  /** 例如 eastasia、japaneast */
  AZURE_SPEECH_REGION?: string;
  /** "1"：沒有 Azure 時改用 OpenAI TTS（付費，從 AI Gateway 額度扣） */
  TTS_CLOUDFLARE?: string;
  LIMITER?: { limit: (o: { key: string }) => Promise<{ success: boolean }> };
  /** 語音辨識分段送，次數另外算 */
  SPEECH_LIMITER?: { limit: (o: { key: string }) => Promise<{ success: boolean }> };
}

const DEFAULT_ORIGINS = 'https://career.protogonosstudio.com,https://dhoper.github.io,http://localhost:5173,http://localhost:4173';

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
    if (req.method === 'GET' && path === '/health') return json({ ok: true, mock: env.MOCK === '1', key: !!env.DEEPSEEK_API_KEY, tts: !!((env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION) || (env.TTS_CLOUDFLARE === '1' && env.AI)), ttsF: !!env.AI });
    // 檢查免費女聲是否正常（只回傳大小，不回傳聲音）
    if (req.method === 'GET' && path === '/health/tts') {
      try { const a = await tts({ text: '你好，請簡單介紹一下你自己。', gender: 'f' }, env); return json({ ok: true, bytes: a.byteLength }); }
      catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : String(e) }); }
    }
    if (!okOrigin) return json({ error: '不允許的來源' }, 403);
    if (req.method !== 'POST') return json({ error: '不支援的方法' }, 405);

    try {
      const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
      // 語音（辨識、朗讀）用 Workers AI 免費額度，次數另外算，不和 DeepSeek 的上限搶
      const speechPath = path === '/v1/transcribe' || path === '/v1/tts';
      if (speechPath) {
        if (env.SPEECH_LIMITER ? !(await env.SPEECH_LIMITER.limit({ key: ip })).success : !speechQuota(ip)) throw new HttpError(429, '使用次數過多，請稍後再試。');
      } else if (env.LIMITER) {
        const { success } = await env.LIMITER.limit({ key: ip });
        if (!success) throw new HttpError(429, '使用次數過多，請稍後再試。');
      }
      if (path === '/v1/transcribe') return json({ text: await speech(req, env) });
      const body = await readBody(req);
      if (path === '/v1/tts') return new Response(await tts(body, env), { headers: { 'Content-Type': 'audio/mpeg', ...cors } });
      if (path === '/v1/answer-feedback') return json(await answerFeedback(parseAnswer(body), env));
      if (path === '/v1/interview/turn') return json(await nextTurn(parseTurn(body), env));
      if (path === '/v1/interview/report') return json(await report(parseTurn(body), env));
      if (path === '/v1/resume-check') return json(await resumeCheck(parseResume(body), env));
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
function parseResume(b: Record<string, unknown>): ResumeCheckRequest {
  const profile = parseProfile(b.profile);
  if (!profile.role) throw new HttpError(400, '請先填寫應徵職務');
  if (profile.resume.length < LIMITS.resumeMin) throw new HttpError(400, '履歷內容太少');
  return { profile };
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

// ---------- 語音的次數上限（沒有 SPEECH_LIMITER 綁定時，例如從後台貼上部署）----------
const speechHits = new Map<string, number[]>();
function speechQuota(ip: string, limit = 80): boolean {
  const now = Date.now();
  const list = (speechHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= limit) return false;
  list.push(now);
  speechHits.set(ip, list);
  if (speechHits.size > 5000) speechHits.clear();
  return true;
}

// ---------- 面試官的聲音 ----------
async function tts(b: Record<string, unknown>, env: Env): Promise<ArrayBuffer> {
  const text = clean(b.text, TTS_MAX);
  if (!text) throw new HttpError(400, '缺少文字');
  const azure = env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION ? { key: env.AZURE_SPEECH_KEY, region: env.AZURE_SPEECH_REGION } : null;
  const gender = b.gender === 'm' ? 'm' : 'f';
  const paid = env.TTS_CLOUDFLARE === '1' && env.AI;
  // 女聲沒有其他設定時用免費的 MeloTTS；男聲只有 Azure 或付費的 OpenAI
  if (!azure && !paid && !(gender === 'f' && env.AI)) throw new HttpError(503, '語音朗讀尚未設定。');
  // 同一句話（例如試聽、開場白）只產生一次，省免費額度
  const cache = (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;
  const key = new Request(`https://tts.cache/${gender}/${encodeURIComponent(text)}`);
  const hit = await cache?.match(key);
  if (hit) return hit.arrayBuffer();
  try {
    const audio = azure ? await synthesize(azure.key, azure.region, text, gender) : paid ? await synthesizeCF(env.AI!, text, gender) : await synthesizeMelo(env.AI!, text);
    await cache?.put(key, new Response(audio.slice(0), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'max-age=2592000' } })).catch(() => {});
    return audio;
  } catch (e) {
    console.error(e);
    throw new HttpError(503, '語音朗讀暫時無法使用。');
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

/* ---------- 正確性檢查：引用對不上原文、示範回答多了沒說過的事，就退回給模型改一次 ---------- */
type Raw = Record<string, unknown>;
type Point = { point?: unknown; quote?: unknown };
const pts = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : []).map((x): { point: string; quote: string } =>
  typeof x === 'string' ? { point: x, quote: '' } : { point: str((x as Point)?.point, 200), quote: str((x as Point)?.quote, 200) });
const quoteOk = (p: { quote: string }, source: string, need: boolean) => (p.quote ? quoted(p.quote, source) : !need);

/** 問一次；audit 找到問題就把問題列給模型、要它整份重寫一次（只重寫一次，之後由呼叫端把仍有問題的部分拿掉） */
async function askChecked(env: Env, p: { system: string; user: string }, maxTokens: number, temperature: number, audit: (raw: Raw) => string[]): Promise<Raw> {
  const first = await ask(env, p, maxTokens, temperature);
  const problems = audit(first);
  if (!problems.length) return first;
  try {
    return await chat(env, [
      { role: 'system', content: p.system },
      { role: 'user', content: p.user },
      { role: 'assistant', content: JSON.stringify(first) },
      { role: 'user', content: `上面的回覆有這些和原文不符的地方：\n${problems.map((x) => `- ${x}`).join('\n')}\n請修正：引用一定要是原文逐字摘錄，找不到就刪掉那一點或給空字串；示範回答裡求職者沒說過的內容改成【請補充：…】。其他部分維持原判斷，輸出完整 JSON。` },
    ], maxTokens, temperature);
  } catch { return first; }
}

async function answerFeedback(r: AnswerFeedbackRequest, env: Env): Promise<AnswerFeedback> {
  const facts = [r.answer, r.question, r.profile.role, r.profile.resume, r.profile.job].join('\n');
  const audit = (raw: Raw) => [
    ...pts(raw.strengths).filter((x) => !quoteOk(x, r.answer, true)).map((x) => `strengths「${x.point}」的 quote「${x.quote}」不在回答原文裡`),
    ...pts(raw.improve).filter((x) => !quoteOk(x, r.answer, false)).map((x) => `improve「${x.point}」的 quote「${x.quote}」不在回答原文裡`),
    ...invented(str(raw.revised, 1200), facts).map((w) => `revised 出現求職者沒說過的「${w}」`),
  ];
  const raw = env.MOCK === '1' ? mockFeedback(r) : await askChecked(env, answerFeedbackPrompt(r), 1800, 0.2, audit);
  const revised = str(raw.revised, 1200);
  return {
    overall: score(raw.overall),
    verdict: str(raw.verdict, 120),
    dims: dims(raw.dims, [['relevance', '切題'], ['evidence', '具體例子'], ['structure', '結構'], ['fit', '職務連結'], ['tone', '態度與用詞']]),
    strengths: pts(raw.strengths).filter((x) => x.point && quoteOk(x, r.answer, true)).map((x) => x.point).slice(0, 3),
    improve: pts(raw.improve).filter((x) => x.point && quoteOk(x, r.answer, false)).map((x) => x.point).slice(0, 3),
    // 改寫版還是多了沒說過的事：寧可不給
    revised: invented(revised, facts).length ? '' : revised,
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
  const all = r.turns.map((t) => t.a).join('\n');
  const facts = [...r.turns.flatMap((t) => [t.q, t.a]), r.profile.role, r.profile.resume, r.profile.job].join('\n');
  /** 第 i 筆紀錄對應的 AI 回饋（依 n 對，沒有 n 才依順序） */
  const pick = (raw: Raw, i: number) => {
    const qs = Array.isArray(raw.questions) ? (raw.questions as Raw[]) : [];
    return qs.find((x) => Number(x?.n) === i + 1) ?? (qs.some((x) => x?.n !== undefined) ? undefined : qs[i]);
  };
  const badQuote = (raw: Raw, i: number) => { const q = str(pick(raw, i)?.quote, 200); return !!q && !quoted(q, r.turns[i].a); };
  const audit = (raw: Raw) => [
    ...pts(raw.strengths).filter((x) => !quoteOk(x, all, true)).map((x) => `strengths「${x.point}」的 quote「${x.quote}」不在任何回答原文裡`),
    ...r.turns.flatMap((t, i) => [
      ...(badQuote(raw, i) ? [`第 ${i + 1} 筆的 quote「${str(pick(raw, i)?.quote, 200)}」不在這段回答原文裡`] : []),
      ...invented(str(pick(raw, i)?.sample, 500), facts).map((w) => `第 ${i + 1} 筆的 sample 出現求職者沒說過的「${w}」`),
    ]),
  ];
  const raw = env.MOCK === '1' ? mockReport(r) : await askChecked(env, reportPrompt(r), 8000, 0.2, audit);
  return {
    overall: score(raw.overall),
    verdict: str(raw.verdict, 160),
    summary: str(raw.summary, 400),
    dims: dims(raw.dims, [['clarity', '表達清楚'], ['evidence', '內容具體'], ['fit', '職務適配'], ['attitude', '態度'], ['adapt', '應變']]),
    strengths: pts(raw.strengths).filter((x) => x.point && quoteOk(x, all, true)).map((x) => x.point).slice(0, 3),
    questions: r.turns.map((_, i) => {
      const q = pick(raw, i);
      const sample = str(q?.sample, 600);
      // 評語引用了回答裡沒有的話，代表它評的不是這段回答：拿掉評語與建議，只留分數
      const wrong = badQuote(raw, i);
      return {
        score: q ? score(q.score) : undefined,
        comment: wrong ? '' : str(q?.comment, 240),
        better: wrong ? '' : str(q?.better, 400),
        sample: invented(sample, facts).length ? '' : sample,
      };
    }),
    next: list(raw.next, 3),
  };
}

// ---------- 履歷健檢 ----------
const STATUS = new Set(['met', 'partial', 'missing']);
async function resumeCheck(r: ResumeCheckRequest, env: Env): Promise<ResumeCheck> {
  const { resume, job, role } = r.profile;
  const facts = [resume, job, role].join('\n');
  const arr = (v: unknown) => (Array.isArray(v) ? (v as Raw[]) : []);
  // 職缺要求要出自職缺原文；「有寫到」要附得出履歷原文
  const reqOk = (x: Raw) => {
    const st = String(x?.status);
    const q = str(x?.quote, 200);
    return STATUS.has(st) && quoted(str(x?.req, 200), job) && (st === 'missing' ? true : !!q && quoted(q, resume));
  };
  const editOk = (x: Raw) => quoted(str(x?.quote, 300), resume) && !invented(str(x?.better, 600), facts).length;
  const audit = (raw: Raw) => [
    ...arr(raw.reqs).filter((x) => !reqOk(x)).map((x) => `reqs「${str(x?.req, 80)}」：req 要是職缺原文，met／partial 的 quote 要是履歷原文`),
    ...arr(raw.edits).filter((x) => !quoted(str(x?.quote, 300), resume)).map((x) => `edits 的 quote「${str(x?.quote, 80)}」不在履歷原文裡`),
    ...arr(raw.edits).flatMap((x) => invented(str(x?.better, 600), facts).map((w) => `edits「${str(x?.quote, 30)}」的 better 出現履歷沒有的「${w}」`)),
  ];
  const raw = env.MOCK === '1' ? mockResume(r) : await askChecked(env, resumeCheckPrompt(r), 5000, 0.2, audit);
  const reqs: ReqMatch[] = job ? arr(raw.reqs).filter(reqOk).slice(0, 8).map((x) => ({
    req: str(x.req, 200), status: x.status as ReqMatch['status'], quote: x.status === 'missing' ? '' : str(x.quote, 200), note: str(x.note, 240),
  })) : [];
  return {
    overall: score(raw.overall),
    verdict: str(raw.verdict, 160),
    summary: str(raw.summary, 400),
    dims: dims(raw.dims, [['match', '職缺符合度'], ['evidence', '具體成果'], ['clarity', '清楚易懂'], ['focus', '重點聚焦']]),
    reqs,
    edits: arr(raw.edits).filter(editOk).slice(0, 5).map((x) => ({ quote: str(x.quote, 300), problem: str(x.problem, 240), better: str(x.better, 600) })),
    missing: list(raw.missing, 4),
    questions: arr(raw.questions).map((x) => ({ q: str(x?.q, 200), why: str(x?.why, 200) })).filter((x) => x.q).slice(0, 5),
  };
}
