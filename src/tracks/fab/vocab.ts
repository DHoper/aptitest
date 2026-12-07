import { assemble, qid, type Question, type Rng } from '../../engine/core';
import { VOCAB, type VocabItem } from './vocab-bank';

/** 意思相近、放在一起會有兩個說得通的答案的單字，不會同時出現在選項裡 */
const NEAR: string[][] = [
  ['check', 'inspection', 'confirm'], ['repair', 'maintenance', 'replace', 'adjust'], ['output', 'capacity', 'quantity', 'efficiency'],
  ['warning', 'alarm', 'danger', 'emergency'], ['error', 'problem', 'abnormal'], ['record', 'report', 'label'],
  ['standard', 'procedure', 'instruction', 'manual'], ['defect', 'deviation', 'scrap', 'rework'], ['throughput', 'utilization', 'downtime'],
  ['contamination', 'particle'], ['toxic', 'corrosive', 'flammable'], ['leakage', 'exhaust'], ['chemical', 'solvent', 'acid'],
  ['supervisor', 'operator', 'engineer'], ['delivery', 'shipment', 'order'], ['storage', 'inventory'],
  ['open', 'start'], ['close', 'stop'], ['big', 'heavy', 'full'], ['small', 'empty'], ['time', 'date'], ['light', 'power'],
];
const near = (a: string, b: string) => NEAR.some((g) => g.includes(a) && g.includes(b));

/** 英文單字：英翻中或中翻英，四選一。干擾選項取自同一難度、意思不相近的其他單字。 */
export function vocabQ(rng: Rng, item: VocabItem): Question {
  const toZh = rng.next() < 0.5;
  const others = rng.sample(VOCAB.filter((v) => v.level === item.level && v !== item && !near(v.en, item.en)), 3);
  const show = (v: VocabItem) => (toZh ? v.zh : v.en);
  const { items, answer } = assemble(rng, item, others, show);
  return {
    id: qid('vocab'), dim: 'vocab', type: toZh ? '英翻中' : '中翻英', level: item.level, layout: 'row',
    prompt: toZh ? `「${item.en}」的中文意思是哪一個？` : `「${item.zh}」的英文是哪一個？`,
    options: items.map(show), optionKeys: items.map(show), answer,
    explain: `${item.en}＝${item.zh}。`,
  };
}
