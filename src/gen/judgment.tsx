import { assemble, qid, Rng, type Question } from '../engine/core';
import { JUDGMENT_BANK, type JudgmentItem } from './judgment-bank';

export const JUDGMENTS = JUDGMENT_BANK;

export function judgmentQ(rng: Rng, item: JudgmentItem): Question {
  const { scene, ans, wrong, why, worst, level } = item;
  const { items, answer } = assemble(rng, ans, wrong, (s) => s);
  return {
    id: qid('sjt'), dim: 'judgment', type: '情境判斷', level,
    prompt: worst ? '在這個情況下，下列哪一種做法最不適當？' : '在這個情況下，最適當的做法是什麼？',
    note: worst ? '注意：這題要選「最不適當」的做法。' : undefined,
    layout: 'list',
    stem: <div className="stem">{scene}</div>,
    options: items, optionKeys: items, answer,
    explain: worst ? `「${ans}」最不適當。${why}其他三個做法都合理。` : `最適當的是「${ans}」。${why}`,
  };
}
