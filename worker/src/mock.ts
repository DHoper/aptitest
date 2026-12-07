import type { AnswerFeedbackRequest, ReportRequest, TurnRequest } from '../../shared/ai';
import type { Task } from './prompts';

/**
 * 模擬模式（MOCK=1）的固定回覆：只用於本機開發與自動測試，不呼叫 DeepSeek。
 * 正式部署不要設定 MOCK。
 */
export function mockFeedback(r: AnswerFeedbackRequest): Record<string, unknown> {
  const short = r.answer.length < 40;
  return {
    overall: short ? 2 : 3,
    verdict: short ? '【測試資料】回答太短，缺少具體內容。' : '【測試資料】方向正確，但缺少具體例子。',
    dims: [
      { key: 'relevance', score: 3, comment: '有回應題目。' },
      { key: 'evidence', score: short ? 1 : 2, comment: '缺少具體事例或數字。' },
      { key: 'structure', score: 3, comment: '可以先講結論再舉例。' },
      { key: 'fit', score: 2, comment: '沒有連回應徵的職務。' },
      { key: 'tone', score: 4, comment: '語氣誠懇。' },
    ],
    strengths: ['語氣誠懇、態度正面。'],
    improve: ['補一個實際發生過的例子。', '最後一句連回這份工作。'],
    revised: `【測試資料】${r.answer.slice(0, 60)}……舉例來說，【請補充：一次實際的經驗】。這也是我認為自己適合這份工作的原因。`,
    followups: ['可以舉一個實際的例子嗎？', '這個經驗對你應徵這份工作有什麼幫助？'],
  };
}

export function mockJudge(r: TurnRequest): Record<string, unknown> {
  const a = r.turns[r.turns.length - 1].a;
  if (/再說一次|聽不懂/.test(a)) return { type: 'clarify' };
  return a.length < 30 ? { type: 'vague', hook: '' } : { type: 'clear', hook: '' };
}

export function mockSay(t: Exclude<Task, { kind: 'reverse' }>): string {
  switch (t.kind) {
    case 'rephrase': return '[測試] 我換個方式問，剛才的意思是想聽你的實際經驗。';
    case 'follow': return '測試：這部分可以舉一個實際的例子嗎？';
    case 'next': return `測試：那我們換個方向，聊聊${t.topic}。`;
  }
}

export function mockReverse(r: TurnRequest): Record<string, unknown> {
  return /嗎|？|\?|多久|多少/.test(r.turns[r.turns.length - 1].a) ? { asked: true, say: '測試：這個之後會再跟你說明。' } : { asked: false, say: '' };
}

export function mockReport(r: ReportRequest): Record<string, unknown> {
  return {
    overall: 3,
    summary: '【測試資料】回答大致完整，但多數題目缺少具體例子，和職務的連結也不夠明確。',
    dims: [
      { key: 'clarity', score: 3, comment: '條理尚可。' },
      { key: 'evidence', score: 2, comment: '例子不足。' },
      { key: 'fit', score: 3, comment: '有提到職務需求。' },
      { key: 'attitude', score: 4, comment: '態度正面。' },
      { key: 'adapt', score: 3, comment: '追問時能補充。' },
    ],
    verdict: '【測試資料】有機會，但要補具體例子。',
    strengths: ['語氣誠懇。'],
    questions: r.turns.map((t, i) => ({ n: i + 1, score: t.a.length < 30 ? 2 : 4, sample: '【測試資料】我在實習時負責【請補充：工作內容】。', comment: t.a.length < 30 ? '回答太短。' : '方向正確。', better: '先講結論，再用一個實際例子支持。' })),
    next: ['準備三個能重複使用的具體經驗。', '每題最後連回應徵的職務。'],
  };
}

export function mockOpening(r: TurnRequest): Record<string, unknown> {
  return { opening: `測試：你好，謝謝你今天過來。先請你簡單介紹一下自己${r.profile.role ? `，特別是跟${r.profile.role}相關的經驗` : ''}。`, plan: [] };
}
