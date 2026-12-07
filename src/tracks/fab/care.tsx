import { assemble, qid, Rng, type Level, type Question } from '../../engine/core';
import { alter } from '../../gen/speed';

const DIG = '0123456789', LET = 'ABCDEFGHKMNPRTUVWXY';

/** 細心度：從四個選項中找出與題目完全相同的一組。字數隨難度增加。 */
export function matchQ(rng: Rng, level: Level = 2): Question {
  for (;;) {
    const len = level === 1 ? 5 : level === 2 ? rng.int(6, 7) : rng.int(8, 9);
    const kind = rng.int(0, 2); // 純數字、純英文、混合
    const src = kind === 0 ? DIG : kind === 1 ? LET : DIG + LET;
    const a = Array.from({ length: len }, () => rng.pick([...src])).join('');
    const wrong = new Set<string>();
    try { for (let t = 0; t < 30 && wrong.size < 3; t++) { const b = alter(rng, a, level); if (b !== a) wrong.add(b); } } catch { continue; }
    if (wrong.size < 3) continue;
    const { items, answer } = assemble(rng, a, [...wrong], String);
    return {
      id: qid('match'), dim: 'speed', type: '比對作業', level, prompt: '下列哪一個選項與題目完全相同？', layout: 'list',
      stem: <div className="pairs pairs-one"><span>{a}</span></div>,
      options: items.map((x) => <span key={x} className="code-text">{x}</span>), optionKeys: items.map(String), answer,
      explain: `題目是「${a}」，其餘選項各有一個字不同或順序對調。`,
    };
  }
}
