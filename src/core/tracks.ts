import type { TrackModule } from './types';
import { generalTrack } from '../tracks/general';
import { fabTrack } from '../tracks/fab';

/**
 * 產業模組登記處。「通用」是所有人的預設；其他產業是外掛模組，
 * 各自放在 src/tracks/<id>/，在這裡加一行就會出現在各功能裡。
 */
export const GENERAL_TRACK = generalTrack;
export const TRACKS: TrackModule[] = [generalTrack, fabTrack];

/** 預計加入的產業模組，顯示在首頁 */
export const PLANNED_TRACKS = ['傳統製造業', '金融業', '零售與服務業', '資訊軟體業'];

export const trackOf = (id: string) => TRACKS.find((t) => t.id === id) ?? GENERAL_TRACK;
