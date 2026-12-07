import { assemble, qid, Rng, type Question } from '../engine/core';
import { ANALOGY_BANK, SYNONYM_BANK, type AnalogyItem, type SynonymItem } from './verbal-bank';

export const ANALOGIES = ANALOGY_BANK;
export const SYNONYMS = SYNONYM_BANK;

export function analogyQ(rng: Rng, item: AnalogyItem): Question {
  const { a, b, c, ans, wrong, why, level } = item;
  const { items, answer } = assemble(rng, ans, wrong, (s) => s);
  return {
    id: qid('analogy'), tag: `analogy-${why}`, dim: 'verbal', type: '類比推理', level, prompt: '空格處應填入下列哪一個詞語？', layout: items.some((x) => x.length > 4) ? 'list' : 'row',
    stem: (
      <div className="analogy">
        <span>{a}</span><i>：</i><span>{b}</span><b>＝</b><span>{c}</span><i>：</i><span className="analogy-blank" aria-label="空格" />
      </div>
    ),
    options: items, optionKeys: items, answer,
    explain: `「${a}」和「${b}」的關係：${why}。「${c}」和「${ans}」也是這樣的關係。`,
  };
}

export function synonymQ(rng: Rng, item: SynonymItem): Question {
  const { w, ans, wrong, level } = item;
  const { items, answer } = assemble(rng, ans, wrong, (s) => s);
  return {
    id: qid('syn'), dim: 'verbal', type: '同義推理', level, prompt: `下列哪一個詞語的意思與「${w}」最接近？`, layout: 'row',
    options: items, optionKeys: items, answer,
    explain: `「${w}」和「${ans}」意思相近。`,
  };
}
