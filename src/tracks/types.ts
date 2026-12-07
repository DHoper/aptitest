import type { SectionDef } from '../engine/core';
import type { FeatureStatus } from '../core/types';

export type ExamSection = SectionDef & { practice: number };

/**
 * 一份模擬考卷。sections 是考試項目，依序作答；考卷內容固定，考生不能自行增減。
 * basis 記錄這份考卷是依據哪些實際考試整理的（內部紀錄，不顯示給使用者）。
 */
export interface ExamRole {
  id: string;
  name: string;
  summary: string;
  basis: string;
  status: FeatureStatus;
  sections: ExamSection[];
}

/** 產業模組提供給「職能測驗」的內容：有哪些職務的考卷、自己帶來哪些分項練習 */
export interface TestsContribution {
  roles: ExamRole[];
  practice: ExamSection[];
}
