/**
 * 求職階段。功能模組依階段歸類，導覽列和首頁都照這個順序排列。
 * 新增功能時在 FeatureModule.stage 指定所屬階段即可。
 */
export type StageKey = 'resume' | 'written' | 'interview' | 'skills';

export interface Stage {
  key: StageKey;
  name: string;
  summary: string;
}

export const STAGES: Stage[] = [
  { key: 'resume', name: '履歷', summary: '整理經歷，通過書面審查' },
  { key: 'written', name: '筆試', summary: '能力測驗與實作題' },
  { key: 'interview', name: '面試', summary: '面試問答與模擬' },
  { key: 'skills', name: '文書技能', summary: '上班用得到的電腦技能' },
];
