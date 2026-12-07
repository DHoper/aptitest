import type { TrackModule } from './types';

/**
 * 職業模組登記處。第一版只有通用內容。
 * 新增職業模組：在 src/tracks/<id>/ 建立模組，再加到這個陣列。
 */
export const GENERAL_TRACK: TrackModule = {
  id: 'general',
  name: '通用',
  summary: '各行各業都適用的內容',
  status: 'available',
  contributes: {},
};

export const TRACKS: TrackModule[] = [GENERAL_TRACK];

/** 預計加入的職業模組，顯示在首頁，讓使用者知道之後會有 */
export const PLANNED_TRACKS = ['業務', '行政', '客服', '行銷', '軟體工程', '製造業技術職'];

export const trackOf = (id: string) => TRACKS.find((t) => t.id === id) ?? GENERAL_TRACK;
