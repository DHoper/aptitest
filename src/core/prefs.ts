import { createLocalStore } from './storage';

/** 使用者上次的選擇（考卷難度、練習難度、練習項目），下次打開時沿用 */
const store = createLocalStore('prefs');
export const prefs = {
  get: <T,>(key: string, fallback: T): T => store.get<T>(key, fallback),
  set: <T,>(key: string, value: T) => store.set(key, value),
};
