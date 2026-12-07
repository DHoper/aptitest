import type { Question, Rng, SectionDef } from '../engine/core';
import { ANALOGIES, analogyQ, SYNONYMS, synonymQ } from './verbal';
import { seriesQ, triangleQ } from './numeric';
import { cubeFoldQ, cubeUnfoldQ, punchQ } from './spatial';
import { compareQ, proofQ } from './speed';
import { dialQ, inductionQ, matrixQ, oddOneQ, orderQ, syllogismQ } from './logic';
import { digitQ, imageQ } from './memory';
import verbalIcon from '../assets/icons/verbal.webp';
import numericIcon from '../assets/icons/numeric.webp';
import spatialIcon from '../assets/icons/spatial.webp';
import speedIcon from '../assets/icons/speed.webp';
import logicIcon from '../assets/icons/logic.webp';
import memoryIcon from '../assets/icons/memory.webp';

const times = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

/** 題數與時間參考 104 職業智力測驗公布的結構 */
export const SECTIONS: SectionDef[] = [
  {
    key: 'verbal', icon: verbalIcon, name: '語文理解', summary: '看懂詞語之間的關係，找出意思相近的詞。', types: ['類比推理', '同義推理'], count: 20, minutes: 6,
    build: (rng: Rng) => [
      ...rng.sample(ANALOGIES, 10).map((it) => analogyQ(rng, it)),
      ...rng.sample(SYNONYMS, 10).map((it) => synonymQ(rng, it)),
    ],
  },
  {
    key: 'numeric', icon: numericIcon, name: '數理概念', summary: '從一串數字或圖形中的數字找出規律。', types: ['數字推理', '圖形推理'], count: 10, minutes: 15,
    build: (rng) => rng.shuffle([...times(6, () => seriesQ(rng)), ...times(4, () => triangleQ(rng))]),
  },
  {
    key: 'spatial', icon: spatialIcon, name: '空間概念', summary: '在腦中把紙摺起來、把正方體攤開。', types: ['空間摺疊', '空間展開'], count: 20, minutes: 15,
    build: (rng) => [...times(6, () => punchQ(rng)), ...times(7, () => cubeFoldQ(rng)), ...times(7, () => cubeUnfoldQ(rng))],
  },
  {
    key: 'speed', icon: speedIcon, name: '知覺速度', summary: '又快又準地比對數字和文字。題數多、時間短，不必全部做完。', types: ['比較作業', '校對作業'], count: 80, minutes: 5, autoAdvance: true,
    build: (rng) => rng.shuffle([...times(40, () => proofQ(rng)), ...times(40, () => compareQ(rng))]),
  },
  {
    key: 'logic', icon: logicIcon, name: '邏輯推理', summary: '從圖形和文字條件推出結論。', types: ['圖形推理', '歸納推理', '演繹推理'], count: 11, minutes: 15,
    build: (rng) => [
      matrixQ(rng, 1), matrixQ(rng, 2), dialQ(rng), oddOneQ(rng),
      ...times(3, () => inductionQ(rng)),
      syllogismQ(rng), syllogismQ(rng), orderQ(rng), syllogismQ(rng),
    ],
  },
  {
    key: 'memory', icon: memoryIcon, name: '記憶能力', summary: '短時間看過數字或圖形後，選出剛才看到的內容。', types: ['數字記憶', '圖像記憶'], count: 19, minutes: 9, noBack: true,
    build: (rng) => [...times(10, (i) => digitQ(rng, 5 + Math.floor(i / 2))), ...times(9, (i) => imageQ(rng, 3 + Math.floor(i / 3)))],
  },
];

export const TOTAL_MINUTES = SECTIONS.reduce((s, x) => s + x.minutes, 0);
export const sectionOf = (k: string) => SECTIONS.find((s) => s.key === k);
export function buildSection(def: SectionDef, rng: Rng): Question[] {
  const qs = def.build(rng);
  if (qs.length !== def.count) throw new Error(`${def.name} 題數 ${qs.length} ≠ ${def.count}`);
  return qs;
}
