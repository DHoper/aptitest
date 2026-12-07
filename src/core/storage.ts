/**
 * 本機資料存取。現在只有訪客，資料存在瀏覽器；之後有會員時，
 * 換成實作同一個介面的雲端版本即可，各功能的程式不用改。
 */
export interface KeyValueStore {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
}

const PREFIX = 'career-ready:v1:';

export function createLocalStore(namespace: string): KeyValueStore {
  const k = (key: string) => `${PREFIX}${namespace}:${key}`;
  return {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(k(key));
        return raw === null ? fallback : (JSON.parse(raw) as typeof fallback);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(k(key), JSON.stringify(value));
      } catch {
        /* 無痕模式或空間不足時略過 */
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(k(key));
      } catch {
        /* 略過 */
      }
    },
  };
}
