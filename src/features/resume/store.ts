import { createLocalStore } from '../../core/storage';
import type { Profile, ResumeCheck } from '../../../shared/ai';

/** 履歷健檢的結果存在瀏覽器：同一份履歷與職缺不必再花一次 AI */
const store = createLocalStore('resume');

export interface ResumeRecord { id: string; at: number; profile: Profile; result: ResumeCheck }

/** 會影響結果的欄位都一樣，才算同一份 */
export const sameInput = (a: Profile, b: Profile) =>
  a.role.trim() === b.role.trim() && a.track === b.track && a.seniority === b.seniority && a.resume.trim() === b.resume.trim() && a.job.trim() === b.job.trim();

export const loadChecks = (): ResumeRecord[] => store.get<ResumeRecord[]>('records', []);
export function saveCheck(r: ResumeRecord) {
  store.set('records', [r, ...loadChecks().filter((x) => x.id !== r.id)].slice(0, 5));
}
