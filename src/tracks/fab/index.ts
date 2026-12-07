import type { TrackModule } from '../../core/types';
import { byGroups, eachLevel, fromBank } from '../../gen/sections';
import { chartQ, seriesQ, triangleQ } from '../../gen/numeric';
import { cubeUnfoldQ } from '../../gen/spatial';
import { proofQ } from '../../gen/speed';
import { dialQ, inductionQ, matrixQ, oddOneQ, orderQ, syllogismQ } from '../../gen/logic';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';
import { termsQ } from './terms';
import { matchQ } from './care';
import { passageQ, sentenceQ } from './reading';


const vocab: ExamSection = {
  key: 'vocab', name: '英文單字', summary: '工作與廠區常用英文單字的中英對照。', types: ['英翻中', '中翻英'], count: 20, minutes: 8, practice: 20,
  build: (rng, levels) => fromBank(rng, VOCAB, levels, vocabQ),
};
const prodmath: ExamSection = {
  key: 'prodmath', name: '數理計算', summary: '產量、良率、工時與行程等應用計算，以及圖表判讀。', types: ['應用計算', '圖表判讀'], count: 12, minutes: 15, practice: 10,
  build: (rng, levels) => byGroups(rng, levels, [[9, prodMathQ], [3, chartQ]]),
};
/** 英文閱讀：單句填空與短文閱讀，仿企業英文測驗的閱讀部分 */
const reading: ExamSection = {
  key: 'reading', name: '英文閱讀', summary: '工廠與辦公室情境的英文：單句文法用字與短文閱讀。', types: ['單句填空', '短文閱讀'], count: 20, minutes: 15, practice: 12,
  build: (rng, levels) => byGroups(rng, levels, [[10, sentenceQ], [10, passageQ]]),
};
const terms: ExamSection = {
  key: 'terms', name: '名詞記憶', summary: '先記 5 個少見的中英文專有名詞，再選出正確的英文拼法。', types: ['名詞記憶'], count: 8, minutes: 6, practice: 8, noBack: true, fixedLevel: 2,
  build: (rng, levels) => eachLevel(rng, levels, termsQ),
};

/** 邏輯推理：數字、圖形（含展開圖）、文字三類各約三分之一 */
const pattern: ExamSection = {
  key: 'pattern', name: '邏輯推理', summary: '數字、圖形與文字的規律推理，含立體展開圖。', types: ['數字推理', '圖形推理', '空間展開', '歸納推理', '演繹推理'], count: 30, minutes: 20, practice: 12,
  build: (rng, levels) => byGroups(rng, levels, [[5, seriesQ], [3, triangleQ], [5, matrixQ], [3, dialQ], [2, oddOneQ], [3, cubeUnfoldQ], [3, inductionQ], [3, orderQ], [3, syllogismQ]]),
};
/** 細心度：找出與題目完全相同的選項。題數多於多數人能完成的量，測的是速度與正確率 */
const care: ExamSection = {
  key: 'care', name: '細心度', summary: '找出與題目完全相同的一組，並校對兩筆資料是否一致。題數多、時間短。', types: ['比對作業', '校對作業'], count: 100, minutes: 10, practice: 30, autoAdvance: true, fixedLevel: 2,
  build: (rng, levels) => byGroups(rng, levels, [[7, matchQ], [3, proofQ]]),
};

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '科技廠筆試', status: 'available',
      summary: '英文單字與閱讀、數理、邏輯推理、細心度與記憶六項，完整涵蓋半導體、封測、面板等科技廠筆試所測的能力。',
      basis: '設計規格見 docs/exam-standards.md。',
      sections: [vocab, reading, prodmath, pattern, care, terms],
    },
  ],
  practice: [vocab, reading, prodmath, care, terms],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
