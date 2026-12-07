import { assemble, qid, type Question, type Rng } from '../../engine/core';
import { VOCAB, type VocabItem } from './vocab-bank';

/** 英文單字：英翻中或中翻英，四選一。干擾選項取自同一難度的其他單字。 */
export function vocabQ(rng: Rng, item: VocabItem): Question {
  const toZh = rng.next() < 0.5;
  const others = rng.sample(VOCAB.filter((v) => v.level === item.level && v !== item), 3);
  const show = (v: VocabItem) => (toZh ? v.zh : v.en);
  const { items, answer } = assemble(rng, item, others, show);
  return {
    id: qid('vocab'), dim: 'vocab', type: toZh ? '英翻中' : '中翻英', level: item.level, layout: 'row',
    prompt: toZh ? `「${item.en}」的中文意思是哪一個？` : `「${item.zh}」的英文是哪一個？`,
    options: items.map(show), optionKeys: items.map(show), answer,
    explain: `${item.en}＝${item.zh}。`,
  };
}
