import type { TrackModule } from '../../core/types';
import { byGroups, eachLevel, fromBank, SECTIONS } from '../../gen/sections';
import { seriesQ } from '../../gen/numeric';
import { dialQ, inductionQ, matrixQ, oddOneQ } from '../../gen/logic';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';
import { termsQ } from './terms';
import { digitQ } from '../../gen/memory';


const vocab: ExamSection = {
  key: 'vocab', name: '英文單字', summary: '工作與廠區常用英文單字的中英對照。', types: ['英翻中', '中翻英'], count: 20, minutes: 8, practice: 20,
  build: (rng, levels) => fromBank(rng, VOCAB, levels, vocabQ),
};
const prodmath: ExamSection = {
  key: 'prodmath', name: '數理計算', summary: '產量、良率、工時與行程等應用計算。', types: ['應用計算'], count: 7, minutes: 12, practice: 10,
  build: (rng, levels) => eachLevel(rng, levels, prodMathQ),
};
const terms: ExamSection = {
  key: 'terms', name: '名詞記憶', summary: '記憶一組中英文專有名詞後，辨認出現過的詞與正確拼法。', types: ['名詞記憶'], count: 8, minutes: 6, practice: 8, noBack: true,
  build: (rng, levels) => eachLevel(rng, levels, termsQ),
};

const sec = (k: string) => SECTIONS.find((x) => x.key === k)!;
/** 邏輯推理：科技廠的邏輯測驗以圖形推理和數列為主 */
const pattern: ExamSection = {
  key: 'pattern', name: '邏輯推理', summary: '圖形與數列的規律推理。', types: ['數字推理', '圖形推理', '歸納推理'], count: 10, minutes: 12, practice: 10,
  build: (rng, levels) => byGroups(rng, levels, [[3, seriesQ], [3, matrixQ], [1, dialQ], [1, oddOneQ], [2, inductionQ]]),
};
/** 記憶測驗：數字記憶與中英文名詞記憶 */
const fabMemory: ExamSection = {
  key: 'fabmemory', name: '記憶測驗', summary: '記憶數字或中英文專有名詞後，選出正確內容。', types: ['數字記憶', '名詞記憶'], count: 10, minutes: 6, practice: 10, noBack: true,
  build: (rng, levels) => byGroups(rng, levels, [[5, digitQ], [5, termsQ]]),
};
/** 細心度：比對資料是否相同，就是通用的知覺速度 */
const care: ExamSection = { ...sec('speed'), name: '細心度', summary: '快速比對數字與文字的異同。題數多、時間短。' };

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '科技製造業通用', status: 'available',
      summary: '英文單字、數理計算、邏輯推理、細心度與記憶測驗，適用半導體、封測、面板等科技廠。',
      basis: '台積電技術員：英文單字 20 題＋數學 7 題，20 分鐘，部分廠區加考記憶；美光技術員：英文＋數學 5 題；日月光作業員：英文＋邏輯（圖形、基本數學）；聯電：細心度＋邏輯（20 分鐘）。',
      // 涵蓋科技廠筆試出現過的所有項目：英文單字、數理計算、邏輯推理、細心度、記憶
      sections: [vocab, prodmath, pattern, care, fabMemory],
    },
  ],
  practice: [vocab, prodmath, pattern, terms],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
