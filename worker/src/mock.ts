import type { AnswerFeedbackRequest, ReportRequest, TurnRequest } from '../../shared/ai';
import type { Pace } from './prompts';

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
    said: [r.answer.slice(0, 40)],
    strengths: [{ point: '有直接回應題目。', quote: r.answer.slice(0, 8) }],
    improve: [{ point: '補一個實際發生過的例子。', quote: '' }, { point: '最後一句連回這份工作。', quote: '' }],
    revised: `【測試資料】${r.answer.slice(0, 60)}……舉例來說，【請補充：一次實際的經驗】。這也是我認為自己適合這份工作的原因。`,
    followups: ['可以舉一個實際的例子嗎？', '這個經驗對你應徵這份工作有什麼幫助？'],
  };
}

export function mockTalk(r: TurnRequest, pace: Pace): Record<string, unknown> {
  const a = r.turns[r.turns.length - 1].a;
  if (/笑話/.test(a)) return { say: '測試：我們先回到面試。', state: 'talk', off: true };
  if (pace === 'reverse') return /沒有/.test(a) ? { say: '測試：謝謝你今天過來。', state: 'end' } : { say: '測試：這個之後會再跟你說明，還有其他想問的嗎？', state: 'wrap' };
  if (pace === 'wrap') return { say: '測試：差不多了，你有沒有想問我的？', state: 'wrap' };
  return { say: `測試：你剛剛說「${a.slice(0, 20)}」，可以多說一點嗎？`, state: 'talk' };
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
    strengths: r.turns.some((t) => t.a.length >= 4) ? [{ point: '有回應面試官的問題。', quote: r.turns.find((t) => t.a.length >= 4)!.a.slice(0, 6) }] : [],
    questions: r.turns.map((t, i) => ({ n: i + 1, said: t.a.slice(0, 30) || '沒有回答', quote: t.a.slice(0, 6), score: t.a.length < 30 ? 2 : 4, sample: '【測試資料】我在實習時負責【請補充：工作內容】。', comment: t.a.length < 30 ? '回答太短。' : '方向正確。', better: '先講結論，再用一個實際例子支持。' })),
    next: ['準備三個能重複使用的具體經驗。', '每題最後連回應徵的職務。'],
  };
}

export function mockOpening(): Record<string, unknown> {
  return { say: '測試：你好，謝謝你今天過來。先請你簡單介紹一下自己。' };
}
