import type { TrackModule } from '../../core/types';
import { eachLevel, fromBank, JUDGMENT_SECTION, SECTIONS } from '../../gen/sections';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';
import { termsQ } from './terms';


const vocab: ExamSection = {
  key: 'vocab', name: '英文單字', summary: '工作與廠區常用英文單字的中英對照。', types: ['英翻中', '中翻英'], count: 20, minutes: 8, practice: 20,
  build: (rng, levels) => fromBank(rng, VOCAB, levels, vocabQ),
};
const prodmath: ExamSection = {
  key: 'prodmath', name: '產線計算', summary: '產量、良率、工時與行程等計算。', types: ['產線計算'], count: 7, minutes: 12, practice: 10,
  build: (rng, levels) => eachLevel(rng, levels, prodMathQ),
};
const terms: ExamSection = {
  key: 'terms', name: '名詞記憶', summary: '記憶一組中英文專有名詞後，辨認出現過的詞與正確拼法。', types: ['名詞記憶'], count: 8, minutes: 6, practice: 8, noBack: true,
  build: (rng, levels) => eachLevel(rng, levels, termsQ),
};

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '科技製造業通用', status: 'available',
      summary: '通用六項，另加英文單字與產線計算。適用半導體、封測、面板等科技廠。',
      basis: '依台積電、美光、日月光、聯電筆試的考生回憶整理：多數廠考英文單字和基本計算，也有廠考邏輯規律和細心度，部分廠區加考記憶。',
      // 完整考試：通用六項，再加上科技廠常考的英文單字與產線計算
      sections: [...SECTIONS, vocab, prodmath],
      optional: [
        { section: terms, note: '部分科技廠加考' },
        { section: JUDGMENT_SECTION, note: '管理、品管、生管等職缺常見' },
      ],
    },
  ],
  practice: [vocab, prodmath, terms],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
