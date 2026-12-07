import type { AnswerFeedbackRequest, ReportRequest, TurnRequest } from '../../shared/ai';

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

const MAIN = ['為什麼想應徵這個職務？', '說一次你遇到困難、最後解決的經驗。', '你能接受輪班或加班嗎？', '和同事意見不合時你會怎麼處理？', '未來三到五年有什麼規劃？', '你最大的缺點是什麼？', '你還有什麼問題想問我們？'];

export function mockTurnText(r: TurnRequest, stage: string, mayFollow: boolean): string {
  const mainAsked = r.turns.filter((t) => !t.followUp && !t.reverse).length;
  const last = r.turns[r.turns.length - 1];
  if (stage === 'closing') return '【測試】好，今天就先到這邊，謝謝你過來，一週內會通知你結果。\n#結束';
  if (mayFollow && last.a.length < 30) return '【測試】你剛剛講得比較簡短，可以舉一個實際的例子嗎？\n#追問';
  if (stage !== 'main') return '【測試】好，我這邊想了解的差不多了。你有沒有什麼想問我們的？\n#反問';
  return `【測試】嗯，那我們換個方向。${MAIN[(mainAsked - 1) % MAIN.length]}\n#下一題`;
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
    questions: r.turns.map((t) => ({ comment: t.a.length < 30 ? '回答太短。' : '方向正確。', better: '先講結論，再用一個實際例子支持。' })),
    next: ['準備三個能重複使用的具體經驗。', '每題最後連回應徵的職務。'],
  };
}

export function mockOpening(r: TurnRequest): Record<string, unknown> {
  return {
    opening: `【測試】你好，謝謝你今天過來，我是這個部門的主管。先請你簡單介紹一下自己${r.profile.role ? `，特別是跟${r.profile.role}相關的經驗` : ''}。`,
    plan: MAIN.slice(0, r.setup.total - 1),
  };
}
