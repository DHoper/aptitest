import type { TrackModule } from '../../core/types';
import { byGroups, fromBank, SECTIONS } from '../../gen/sections';
import { seriesQ } from '../../gen/numeric';
import { dialQ, inductionQ, matrixQ, oddOneQ } from '../../gen/logic';
import type { ExamSection, TestsContribution } from '../types';
import { VOCAB } from './vocab-bank';
import { vocabQ } from './vocab';
import { prodMathQ } from './prodmath';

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
  key: 'pattern', name: '規律推理', summary: '從數列和圖形的變化找出規則。', types: ['數字推理', '圖形推理', '歸納推理'], count: 15, minutes: 20, practice: 12,
  build: (rng, levels) => byGroups(rng, levels, [[5, seriesQ], [4, matrixQ], [2, dialQ], [2, oddOneQ], [2, inductionQ]]),
};
/** 細心度測驗就是通用的知覺速度，名稱換成廠商的叫法 */
const care: ExamSection = { ...sec('speed'), name: '細心度', summary: '從選項中找出和題目完全相同的資料。題數多、時間短。' };

const tests: TestsContribution = {
  roles: [
    {
      id: 'operator', name: '技術員、作業員', status: 'available',
      summary: '產線操作、設備操作、包裝檢驗等輪班職缺。',
      basis: '依台積電、美光、日月光技術員與作業員筆試的考生回憶整理：英文單字加基本計算，部分廠區加考邏輯或記憶。',
      sections: [vocab, prodmath, care],
      optional: [
        { section: pattern, note: '日月光等廠商會考' },
        { section: sec('memory'), note: '部分廠區加考' },
      ],
    },
    {
      id: 'engineer', name: '工程師', status: 'available',
      summary: '製程、設備、整合、品保等工程師職缺。',
      basis: '依聯電、日月光工程師筆試的考生回憶整理：邏輯測驗加細心度測驗。各家另外會考英文閱讀與聽力，這裡沒有。',
      sections: [pattern, care],
      optional: [],
    },
    { id: 'qc', name: '品管', status: 'building', summary: '進料、製程、出貨檢驗。', basis: '還沒有找到足夠的實際考題，先不提供。', sections: [], optional: [] },
    { id: 'pc', name: '生管', status: 'building', summary: '生產排程與物料管控。', basis: '還沒有找到足夠的實際考題，先不提供。', sections: [], optional: [] },
    { id: 'lead', name: '組長、儲備幹部', status: 'building', summary: '帶線與現場管理。', basis: '已知會考英文、邏輯和管理相關題目，管理題還沒有找到實際內容。', sections: [], optional: [] },
  ],
  practice: [vocab, prodmath, pattern],
};

/** 產業模組：科技製造業（半導體、封測、面板等） */
export const fabTrack: TrackModule = {
  id: 'fab', name: '科技製造業', summary: '半導體、封測、面板等科技廠', status: 'available',
  contributes: { tests },
};
