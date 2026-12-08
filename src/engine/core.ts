import type { ReactNode } from 'react';

/** 分測驗代號。前七個是通用項目，後面是產業模組帶來的項目 */
export type DimKey = 'verbal' | 'numeric' | 'spatial' | 'speed' | 'logic' | 'memory' | 'judgment' | 'mech' | 'idiom' | 'vocab' | 'prodmath' | 'pattern' | 'terms' | 'care' | 'reading';

/** 難度：1 基礎、2 標準、3 進階 */
export type Level = 1 | 2 | 3;
export const LEVEL_NAME: Record<Level, string> = { 1: '基礎', 2: '標準', 3: '進階' };

/** 一題題目。圖形題的題幹與選項都是由程式畫出的 SVG。 */
export interface Question {
  id: string;
  dim: DimKey;
  /** 題型名稱，例如「類比推理」 */
  type: string;
  level: Level;
  prompt: string;
  note?: string;
  stem?: ReactNode;
  /** 記憶題：先顯示幾秒，再遮住作答 */
  study?: { node: ReactNode; seconds: number; hint: string };
  options: ReactNode[];
  /** 每個選項的文字代號，用來檢查選項不重複 */
  optionKeys: string[];
  answer: number;
  explain: string;
  /** 題目模板代號：同一份考卷的同一項裡，盡量不出現同一種模板（沒有設定時由解析文字推得） */
  tag?: string;
  /** 選項排列：grid 用於圖形，list 用於文字，row 用於很短的文字 */
  layout: 'grid' | 'list' | 'row';
}

export interface SectionDef {
  key: DimKey;
  name: string;
  summary: string;
  types: string[];
  count: number;
  minutes: number;
  /** 作答後自動跳下一題（速度型測驗） */
  autoAdvance?: boolean;
  /** 只有一種難度的項目（例如比對速度：實際測驗每題難度相同，測的是速度與正確率），練習時不提供難度選擇 */
  fixedLevel?: Level;
  /** 記憶題不能回頭 */
  noBack?: boolean;
  /** levels 長度等於題數，依序指定每一題的難度 */
  build: (rng: Rng, levels: Level[]) => Question[];
}

// ---------- 可重現的亂數 ----------
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    // mulberry32
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[Math.floor(this.next() * xs.length)];
  }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  sample<T>(xs: readonly T[], n: number): T[] {
    return this.shuffle(xs).slice(0, n);
  }
}

let counter = 0;
export const qid = (p: string) => `${p}-${++counter}`;

/**
 * 把「正確答案 + 干擾選項」洗牌成一題。會檢查選項不重複，重複就丟出錯誤，
 * 讓產生器重新出題，確保不會出現兩個一樣的選項。
 */
export function assemble<T>(rng: Rng, correct: T, distractors: T[], key: (t: T) => string): { items: T[]; answer: number } {
  const all = [correct, ...distractors];
  const keys = all.map(key);
  if (new Set(keys).size !== keys.length) throw new Error('duplicate options');
  const order = rng.shuffle(all.map((_, i) => i));
  return { items: order.map((i) => all[i]), answer: order.indexOf(0) };
}

/** 重試到產生出合格題目為止 */
export function retry<T>(fn: () => T, tries = 200): T {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return fn();
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('generator failed');
}

export const LETTERS = 'ABCDEF';
