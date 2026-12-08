import { createLocalStore } from '../../core/storage';

/** 每種任務的成績（只存在這個瀏覽器） */
const store = createLocalStore('worksim');
export interface TaskStat { best: number; last: number; count: number; at: number }

export const loadStats = (): Record<string, TaskStat> => store.get('stats', {});
export function saveScore(task: string, score: number) {
  const all = loadStats();
  const prev = all[task];
  all[task] = { best: Math.max(prev?.best ?? 0, score), last: score, count: (prev?.count ?? 0) + 1, at: Date.now() };
  store.set('stats', all);
}
