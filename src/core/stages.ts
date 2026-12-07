/**
 * 求職階段。功能模組依階段歸類，導覽列和首頁都照這個順序排列。
 * 新增功能時在 FeatureModule.stage 指定所屬階段即可。
 */
export type StageKey = 'resume' | 'written' | 'interview';

export interface Stage {
  key: StageKey;
  name: string;
  summary: string;
}

export const STAGES: Stage[] = [
  { key: 'resume', name: '履歷', summary: '把經歷寫清楚，通過書面審查' },
  { key: 'written', name: '筆試', summary: '企業常考的能力測驗與實作題' },
  { key: 'interview', name: '面試', summary: '練習回答常見問題，再上場模擬' },
];
