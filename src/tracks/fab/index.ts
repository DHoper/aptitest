import type { TrackModule } from '../../core/types';
import { byGroups, eachLevel, fromBank } from '../../gen/sections';
import { seriesQ, triangleQ } from '../../gen/numeric';
import { dialQ, inductionQ, matrixQ, oddOneQ, orderQ, syllogismQ } from '../../gen/logic';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';
import { termsQ } from './terms';
import { matchQ } from './care';


const vocab: ExamSection = {
  key: 'vocab', name: '英文單字', summary: '工作與廠區常用英文單字的中英對照。', types: ['英翻中', '中翻英'], count: 20, minutes: 8, practice: 20,
  build: (rng, levels) => fromBank(rng, VOCAB, levels, vocabQ),
};
const prodmath: ExamSection = {
  key: 'prodmath', name: '數理計算', summary: '產量、良率、工時與行程等應用計算。', types: ['應用計算'], count: 10, minutes: 12, practice: 10,
  build: (rng, levels) => eachLevel(rng, levels, prodMathQ),
};
const terms: ExamSection = {
  key: 'terms', name: '名詞記憶', summary: '記憶一組中英文專有名詞後，辨認出現過的詞與正確拼法。', types: ['名詞記憶'], count: 8, minutes: 6, practice: 8, noBack: true,
  build: (rng, levels) => eachLevel(rng, levels, termsQ),
};

/** 邏輯推理：數字、圖形、文字三類各約三分之一 */
const pattern: ExamSection = {
  key: 'pattern', name: '邏輯推理', summary: '數字、圖形與文字的規律推理。', types: ['數字推理', '圖形推理', '歸納推理', '演繹推理'], count: 30, minutes: 20, practice: 12,
  build: (rng, levels) => byGroups(rng, levels, [[5, seriesQ], [4, triangleQ], [5, matrixQ], [4, dialQ], [2, oddOneQ], [4, inductionQ], [3, orderQ], [3, syllogismQ]]),
};
/** 細心度：找出與題目完全相同的選項。題數多於多數人能完成的量，測的是速度與正確率 */
const care: ExamSection = {
  key: 'care', name: '細心度', summary: '從選項中找出與題目完全相同的一組數字或英文。題數多、時間短。', types: ['比對作業'], count: 100, minutes: 10, practice: 30, autoAdvance: true,
  build: (rng, levels) => eachLevel(rng, levels, matchQ, false),
};

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '科技廠筆試', status: 'available',
      summary: '工作英文、應用計算、邏輯推理與細心度四項，涵蓋半導體、封測、面板等科技廠筆試所測的能力。',
      basis: '設計規格見 docs/exam-standards.md。',
      sections: [vocab, prodmath, pattern, care],
    },
  ],
  practice: [vocab, prodmath, care, terms],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
