import type { TrackModule } from '../../core/types';
import { ALL_SECTIONS, JUDGMENT_SECTION, SECTIONS } from '../../gen/sections';
import type { TestsContribution } from '../types';

const tests: TestsContribution = {
  roles: [
    {
      id: 'common', name: '通用', status: 'available',
      summary: '語文、數理、空間、知覺速度、邏輯、記憶六項，適用多數職缺。',
      basis: '題數與時間依 104 職業智力測驗公布的結構：六項、160 題、65 分鐘。',
      sections: SECTIONS,
      optional: [{ section: JUDGMENT_SECTION, note: '管理、行政、客服等職缺常見' }],
    },
  ],
  practice: ALL_SECTIONS,
};

/** 通用內容：不分產業都適用，是所有人的預設 */
export const generalTrack: TrackModule = {
  id: 'general', name: '通用', summary: '不分產業都適用的內容', status: 'available',
  contributes: { tests },
};
