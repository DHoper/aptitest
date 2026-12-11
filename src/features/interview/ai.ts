import type { AnswerFeedback, AnswerFeedbackRequest, InterviewReport, ReportRequest, ResumeCheck, ResumeCheckRequest, TurnRequest, TurnResponse } from '../../../shared/ai';

import { useEffect, useState } from 'react';

/**
 * AI 後端（Cloudflare Worker）的網址。建置時可用 VITE_AI_ENDPOINT 改成別的網址（例如本機測試）。
 * 開啟頁面時先問一次 /health：後端有回應、而且已設定金鑰，AI 功能才開放。
 */
export const AI_ENDPOINT = ((import.meta.env.VITE_AI_ENDPOINT as string | undefined) || 'https://career-ready-ai.protogonosstudio.workers.dev').replace(/\/$/, '');
let health: Promise<boolean> | null = null;
let known: boolean | null = null;
/** 後端有設定面試官的聲音（Azure） */
let cloudTts = false;
/** 免費的女聲（MeloTTS） */
let cloudF = false;
const checkHealth = () => (health ??= fetch(`${AI_ENDPOINT}/health`).then((r) => r.json()).then((d: { key?: boolean; mock?: boolean; tts?: boolean; ttsF?: boolean }) => { cloudTts = !!d.tts; cloudF = !!d.ttsF; return !!(d.key || d.mock); }).catch(() => false).then((v) => { known = v; return v; }));
/** 這個男女的聲音能不能由後端產生 */
// MeloTTS（免費女聲）已被 Cloudflare 下架，cloudF 不再使用，避免每句話先白等一次失敗
export const ttsReady = (_gender: 'f' | 'm') => checkHealth().then(() => cloudTts);
export function useAiReady(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(known);
  useEffect(() => { let alive = true; checkHealth().then((v) => { if (alive) setOk(v); }); return () => { alive = false; }; }, []);
  return ok;
}

export class AiError extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${AI_ENDPOINT}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new AiError('無法連線，請確認網路後再試一次。');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiError((data as { error?: string }).error ?? 'AI 服務暫時無法使用，請稍後再試。');
  return data as T;
}

export const getFeedback = (r: AnswerFeedbackRequest) => post<AnswerFeedback>('/v1/answer-feedback', r);
export const getTurn = (r: TurnRequest) => post<TurnResponse>('/v1/interview/turn', r);
export const getReport = (r: ReportRequest) => post<InterviewReport>('/v1/interview/report', r);
export const getResumeCheck = (r: ResumeCheckRequest) => post<ResumeCheck>('/v1/resume-check', r);

/** 錄音轉文字（Whisper）。失敗時丟出 AiError */
export async function transcribe(audio: Blob, lang: 'zh' | 'en', context: string): Promise<string> {
  const form = new FormData();
  form.set('audio', audio, 'audio');
  form.set('lang', lang);
  form.set('context', context);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30_000);
  try {
    const res = await fetch(`${AI_ENDPOINT}/v1/transcribe`, { method: 'POST', body: form, signal: ctl.signal });
    const data = (await res.json()) as { text?: string; error?: string };
    if (!res.ok) throw new AiError(data.error ?? '語音辨識暫時無法使用。');
    return data.text ?? '';
  } catch (e) {
    throw e instanceof AiError ? e : new AiError('語音辨識連線失敗。');
  } finally { clearTimeout(timer); }
}

/** 面試官的聲音（後端產生的 mp3）。失敗時丟出 AiError，改用瀏覽器內建朗讀 */
export async function fetchSpeech(text: string, gender: 'f' | 'm', signal?: AbortSignal): Promise<Blob> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15_000);
  signal?.addEventListener('abort', () => ctl.abort());
  try {
    const res = await fetch(`${AI_ENDPOINT}/v1/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, gender }), signal: ctl.signal });
    if (!res.ok) throw new AiError('語音朗讀暫時無法使用。');
    return await res.blob();
  } catch (e) {
    throw e instanceof AiError ? e : new AiError('語音朗讀連線失敗。');
  } finally { clearTimeout(timer); }
}
