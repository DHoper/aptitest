import type { AnswerFeedback, AnswerFeedbackRequest, InterviewReport, ReportRequest, TurnRequest, TurnResponse } from '../../../shared/ai';

/**
 * AI 後端的網址在建置時設定（VITE_AI_ENDPOINT）。沒有設定時，功能顯示「尚未開放」，不會送出任何資料。
 */
export const AI_ENDPOINT = (import.meta.env.VITE_AI_ENDPOINT as string | undefined)?.replace(/\/$/, '') ?? '';
export const aiReady = !!AI_ENDPOINT;

export class AiError extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!aiReady) throw new AiError('無法連線，請稍後再試。');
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
