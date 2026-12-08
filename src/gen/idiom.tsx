import { assemble, qid, Rng, type Question } from '../engine/core';
import { CORRECT, MEANINGS, PROVERBS, TYPOS } from './idiom-bank';

/* 中文詞語：成語意義、錯字辨識、俗諺接句（題庫人工撰寫，選項順序隨機） */

const lines = (t: string) => t.trim().split('\n').map((l) => l.trim()).filter(Boolean);
export const MEANING_ITEMS = lines(MEANINGS).map((l) => { const [w, a, d] = l.split('|'); return { w, a, d: d.split('；') }; });
export const TYPO_ITEMS = lines(TYPOS).map((l) => { const [bad, good] = l.split('|'); return { bad, good }; });
export const CORRECT_ITEMS = CORRECT.trim().split(/\s+/);
export const PROVERB_ITEMS = lines(PROVERBS).map((l) => { const [a, b] = l.split('|'); return { a, b }; });

export function meaningQ(rng: Rng, it: (typeof MEANING_ITEMS)[number]): Question {
  const { items, answer } = assemble(rng, it.a, it.d, (s) => s);
  return {
    id: qid('idm'), dim: 'idiom', type: '成語意義', level: 2, tag: 'idiom-meaning',
    prompt: `「${it.w}」的意思最接近下列哪一個？`, layout: 'list',
    options: items, optionKeys: items, answer,
    explain: `「${it.w}」的意思是${it.a}。`,
  };
}

export function typoQ(rng: Rng, it: (typeof TYPO_ITEMS)[number]): Question {
  const others = rng.sample(CORRECT_ITEMS.filter((w) => w !== it.good), 3);
  const { items, answer } = assemble(rng, it.bad, others, (s) => s);
  return {
    id: qid('idm'), dim: 'idiom', type: '錯字辨識', level: 2, tag: 'idiom-typo',
    prompt: '下列哪一個成語有錯字？', layout: 'row',
    options: items, optionKeys: items, answer,
    explain: `「${it.bad}」應寫作「${it.good}」。其他三個的寫法都正確。`,
  };
}

export function proverbQ(rng: Rng, it: (typeof PROVERB_ITEMS)[number]): Question {
  const others = rng.sample(PROVERB_ITEMS.filter((p) => p.b !== it.b), 3).map((p) => p.b);
  const { items, answer } = assemble(rng, it.b, others, (s) => s);
  return {
    id: qid('idm'), dim: 'idiom', type: '俗諺接句', level: 2, tag: 'idiom-proverb',
    prompt: `「${it.a}，＿＿＿＿」空格處應接哪一句？`, layout: 'list',
    options: items, optionKeys: items, answer,
    explain: `完整的句子是「${it.a}，${it.b}」。`,
  };
}

/** 三種題型輪流，從整個題庫不重複抽題 */
export function buildIdioms(rng: Rng, n: number): Question[] {
  const m = rng.shuffle(MEANING_ITEMS), t = rng.shuffle(TYPO_ITEMS), p = rng.shuffle(PROVERB_ITEMS);
  const out: Question[] = [];
  for (let i = 0; out.length < n; i++) {
    const k = i % 3;
    if (k === 0) out.push(meaningQ(rng, m[Math.floor(i / 3) % m.length]));
    if (k === 1) out.push(typoQ(rng, t[Math.floor(i / 3) % t.length]));
    if (k === 2) out.push(proverbQ(rng, p[Math.floor(i / 3) % p.length]));
  }
  return out;
}
