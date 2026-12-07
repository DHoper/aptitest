import type { SectionDef } from '../engine/core';
import type { FeatureStatus } from '../core/types';

export type ExamSection = SectionDef & { practice: number };

/**
 * 一種職務的模擬考卷。sections 是必考項目，optional 是可以加考的項目。
 * basis 記錄這份考卷是依據哪些實際考試整理的（內部紀錄，不顯示給使用者）。
 */
export interface ExamRole {
  id: string;
  name: string;
  summary: string;
  basis: string;
  status: FeatureStatus;
  sections: ExamSection[];
  optional: { section: ExamSection; note: string }[];
}

/** 產業模組提供給「職能測驗」的內容：有哪些職務的考卷、自己帶來哪些分項練習 */
export interface TestsContribution {
  roles: ExamRole[];
  practice: ExamSection[];
}
