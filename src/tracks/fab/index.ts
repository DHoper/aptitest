import type { TrackModule } from '../../core/types';
import { byGroups, fromBank, SECTIONS } from '../../gen/sections';
import { seriesQ } from '../../gen/numeric';
import { dialQ, inductionQ, matrixQ, oddOneQ } from '../../gen/logic';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';
import { termsQ } from './terms';

const sec = (k: string) => SECTIONS.find((s) => s.key === k)!;

const vocab: ExamSection = {
  key: 'vocab', name: '英文單字', summary: '廠區標示、工作用語和產線單字的中英對照。', types: ['英翻中', '中翻英'], count: 20, minutes: 8, practice: 20,
  build: (rng, levels) => fromBank(rng, VOCAB, levels, vocabQ),
};
const prodmath: ExamSection = {
  key: 'prodmath', name: '產線計算', summary: '產量與目標、不良率與良率、折扣、行程與時差的計算。', types: ['產線計算'], count: 7, minutes: 12, practice: 10,
  build: (rng, levels) => [...levels].sort((a, b) => a - b).map((lv) => prodMathQ(rng, lv)),
};
const pattern: ExamSection = {
  key: 'pattern', name: '規律推理', summary: '從數列和圖形的變化找出規則。', types: ['數字推理', '圖形推理', '歸納推理'], count: 12, minutes: 15, practice: 12,
  build: (rng, levels) => byGroups(rng, levels, [[5, seriesQ], [4, matrixQ], [2, dialQ], [2, oddOneQ], [2, inductionQ]]),
};
const terms: ExamSection = {
  key: 'terms', name: '名詞記憶', summary: '先記住一組又長又少見的中英文名詞，遮住後選出出現過的詞或正確拼法。', types: ['名詞記憶'], count: 8, minutes: 6, practice: 8, noBack: true,
  build: (rng, levels) => [...levels].sort((a, b) => a - b).map((lv) => termsQ(rng, lv)),
};
/** 細心度測驗就是通用的知覺速度，名稱換成廠商的叫法 */
const care: ExamSection = { ...sec('speed'), name: '細心度', summary: '從選項中找出和題目完全相同的資料。題數多、時間短。' };

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '科技製造業通用', status: 'available',
      summary: '半導體、封測、面板等科技廠的技術員、作業員、工程師與管理職都適用。',
      basis: '依台積電、美光、日月光、聯電筆試的考生回憶整理：多數廠考英文單字和基本計算，也有廠考邏輯規律和細心度，部分廠區加考記憶。',
      sections: [vocab, prodmath, pattern, care],
      optional: [
        { section: terms, note: '台積電部分廠區加考' },
        { section: sec('memory'), note: '部分廠區加考數字或圖像記憶' },
      ],
    },
  ],
  practice: [vocab, prodmath, pattern, terms],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
