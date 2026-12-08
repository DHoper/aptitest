import { createLocalStore } from '../../core/storage';

/** 每個技能答對幾題（只存在這個瀏覽器） */
const store = createLocalStore('excel');
export const loadDone = (): Record<string, number> => store.get('done', {});
export function addDone(skill: string) {
  const all = loadDone();
  all[skill] = (all[skill] ?? 0) + 1;
  store.set('done', all);
}
