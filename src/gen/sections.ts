import type { Level, Question, Rng, SectionDef } from '../engine/core';
import { analogyQ, synonymQ, ANALOGIES, SYNONYMS } from './verbal';
import { appliedQ, chartQ, seriesQ, triangleQ } from './numeric';
import { cubeFoldQ, cubeUnfoldQ, punchQ } from './spatial';
import { blocksQ } from './blocks';
import { rotateQ } from './rotate';
import { mechQ } from './mech';
import { buildIdioms } from './idiom';
import { compareQ, proofQ } from './speed';
import { dialQ, inductionQ, matrixQ, oddOneQ, orderQ, scheduleQ, syllogismQ } from './logic';
import { digitQ, imageQ } from './memory';
import { judgmentQ, JUDGMENTS } from './judgment';

type Gen = (rng: Rng, level: Level) => Question;
/** 一個分測驗由幾種題型組成，數字是比重 */
export type Group = [weight: number, gen: Gen];

/** 依比重把 n 題分給各題型（最大餘數法），每一種至少一題 */
function split(n: number, weights: number[]): number[] {
  const total = weights.reduce((s, w) => s + w, 0);
  const raw = weights.map((w) => (w * n) / total);
  const out = raw.map((x) => Math.max(1, Math.floor(x)));
  while (out.reduce((s, x) => s + x, 0) > n) out[out.indexOf(Math.max(...out))]--;
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  for (let k = 0; out.reduce((s, x) => s + x, 0) < n; k++) out[order[k % order.length]]++;
  return out;
}

/**
 * 依題型分組出題。levels 已由易到難排好；每一組從整體難度分布中等距取樣，
 * 所以每種題型都有相同的難易比例，而且組內也是由易到難。
 */
export function byGroups(rng: Rng, levels: Level[], groups: Group[]): Question[] {
  const sorted = [...levels].sort((a, b) => a - b);
  const sizes = split(levels.length, groups.map(([w]) => w));
  const out: Question[] = [];
  const seen = new Uniq();
  groups.forEach(([, gen], g) => {
    const k = sizes[g];
    for (let j = 0; j < k; j++) { const lv = sorted[Math.min(sorted.length - 1, Math.floor(((j + 0.5) * sorted.length) / k))]; out.push(seen.take(() => gen(rng, lv))); }
  });
  return out;
}

// ---------- 避免重複 ----------
/** 題目模板：有設定 tag 就用 tag，否則用去掉數字後的解析文字（同一種算法、同一種規則會得到同一個模板） */
export const tagOf = (q: Question) => q.tag ?? `${q.type}|${q.explain.replace(/[0-9０-９,，.．、＋－×÷＝%％()（）:：/／≈~～ -]+/g, '#')}`;
/** 完全相同的題目 */
const sigOf = (q: Question) => `${q.prompt}|${[...q.optionKeys].sort().join(',')}|${q.optionKeys[q.answer]}|${q.explain}`;

/**
 * 同一項測驗裡：完全相同的題目一定不出現；同一種模板盡量不重複，
 * 模板不夠用時（例如題數比模板多），才允許重複，且重複次數平均分散。
 */
export class Uniq {
  private sigs = new Set<string>();
  private tags = new Map<string, number>();
  constructor(private byTag = true) {}
  take(make: () => Question, tries = 80): Question {
    let best: Question | null = null, bestUse = Infinity;
    for (let i = 0; i < tries; i++) {
      const q = make();
      if (this.sigs.has(sigOf(q))) continue;
      const use = this.byTag ? this.tags.get(tagOf(q)) ?? 0 : 0;
      if (use < bestUse) { best = q; bestUse = use; }
      if (use === 0) break;
    }
    if (!best) throw new Error('無法產生不重複的題目');
    this.sigs.add(sigOf(best));
    this.tags.set(tagOf(best), (this.tags.get(tagOf(best)) ?? 0) + 1);
    return best;
  }
}

/** 依難度逐題產生（同一項只有一種出題程式時用） */
export const eachLevel = (rng: Rng, levels: Level[], gen: Gen, byTag = true): Question[] => {
  const u = new Uniq(byTag);
  return [...levels].sort((a, b) => a - b).map((lv) => u.take(() => gen(rng, lv)));
};

/** 語文題從人工題庫依難度抽題，同一份測驗不會重複 */
export function fromBank<T extends { level: Level }>(rng: Rng, bank: T[], levels: Level[], make: (rng: Rng, item: T) => Question, tag?: (item: T) => string): Question[] {
  const used = new Set<T>();
  const tags = new Map<string, number>();
  return [...levels].sort((a, b) => a - b).map((lv) => {
    let pool = bank.filter((it) => it.level === lv && !used.has(it));
    if (!pool.length) pool = bank.filter((it) => !used.has(it));
    // 同一種關係（例如「兩者意思相反」）盡量不重複出現
    if (tag) { const min = Math.min(...pool.map((it) => tags.get(tag(it)) ?? 0)); pool = pool.filter((it) => (tags.get(tag(it)) ?? 0) === min); }
    const item = rng.pick(pool);
    used.add(item);
    if (tag) tags.set(tag(item), (tags.get(tag(item)) ?? 0) + 1);
    return make(rng, item);
  });
}

/** 題數與時間參考 104 職業智力測驗公布的結構；practice 是練習模式的題數 */
export const SECTIONS: (SectionDef & { practice: number })[] = [
  {
    key: 'verbal', name: '語文理解', summary: '判斷詞語之間的關係與詞義。', types: ['類比推理', '同義推理'], count: 20, minutes: 6, practice: 20,
    build: (rng, levels) => {
      const [a, s] = split(levels.length, [1, 1]);
      const sorted = [...levels].sort((x, y) => x - y);
      const pickLv = (k: number) => Array.from({ length: k }, (_, j) => sorted[Math.floor(((j + 0.5) * sorted.length) / k)]);
      return [...fromBank(rng, ANALOGIES, pickLv(a), analogyQ, (x) => x.why), ...fromBank(rng, SYNONYMS, pickLv(s), synonymQ)];
    },
  },
  {
    key: 'numeric', name: '數理概念', summary: '數字規律、應用計算與圖表判讀。', types: ['數字推理', '圖形推理', '應用計算', '圖表判讀'], count: 10, minutes: 15, practice: 10,
    build: (rng, levels) => byGroups(rng, levels, [[4, seriesQ], [2, triangleQ], [2, appliedQ], [2, chartQ]]),
  },
  {
    key: 'spatial', name: '空間概念', summary: '紙張摺疊、正方體展開、立體積木與平面旋轉的空間判斷。', types: ['空間摺疊', '空間展開', '立體積木', '平面旋轉'], count: 20, minutes: 15, practice: 12,
    build: (rng, levels) => byGroups(rng, levels, [[4, punchQ], [5, cubeFoldQ], [4, cubeUnfoldQ], [4, blocksQ], [3, rotateQ]]),
  },
  {
    key: 'speed', name: '知覺速度', summary: '快速比對數字與文字的異同，又稱細心度測驗。題數多、時間短。', types: ['比較作業', '校對作業'], count: 80, minutes: 5, practice: 30, autoAdvance: true, fixedLevel: 2,
    build: (rng, levels) => eachLevel(rng, levels, (r, lv) => (r.next() < 0.5 ? proofQ(r, lv) : compareQ(r, lv)), false),
  },
  {
    key: 'logic', name: '邏輯推理', summary: '依圖形、文字條件與時間表進行推理。', types: ['圖形推理', '歸納推理', '演繹推理', '條件排程'], count: 11, minutes: 15, practice: 11,
    build: (rng, levels) => byGroups(rng, levels, [[2, matrixQ], [1, dialQ], [1, oddOneQ], [2, inductionQ], [2, syllogismQ], [1, orderQ], [2, scheduleQ]]),
  },
  {
    key: 'memory', name: '記憶能力', summary: '記憶數字或圖形後，選出正確內容。', types: ['數字記憶', '圖像記憶'], count: 19, minutes: 9, practice: 10, noBack: true,
    build: (rng, levels) => byGroups(rng, levels, [[10, digitQ], [9, imageQ]]),
  },
];

export const TOTAL_MINUTES = SECTIONS.reduce((s, x) => s + x.minutes, 0);
export const TOTAL_COUNT = SECTIONS.reduce((s, x) => s + x.count, 0);

/** 情境判斷：104 職業智力測驗沒有這一項，但管理、行政、客服等職缺常考，放在分項練習 */
export const JUDGMENT_SECTION: SectionDef & { practice: number } = {
  key: 'judgment', name: '情境判斷', summary: '依工作情境選出最適當或最不適當的做法。', types: ['情境判斷'], count: 10, minutes: 10, practice: 10,
  // 情境判斷沒有難易之分：從整個題庫不重複抽題，一律標為同一難度
  fixedLevel: 2,
  build: (rng, levels) => rng.sample(JUDGMENTS, levels.length).map((it) => ({ ...judgmentQ(rng, it), level: 2 as const })),
};
/** 機械推理：齒輪、皮帶、槓桿、滑輪。性向測驗與部分技術職缺會考，放在分項練習 */
export const MECH_SECTION: SectionDef & { practice: number } = {
  key: 'mech', name: '機械推理', summary: '齒輪轉向與轉速、皮帶、槓桿平衡、滑輪省力的判斷。', types: ['齒輪', '槓桿', '滑輪'], count: 12, minutes: 12, practice: 12,
  build: (rng, levels) => eachLevel(rng, levels, (r, lv) => mechQ(r, lv), true),
};
/** 中文詞語：成語意義、錯字、俗諺。多元性向測驗與部分行政、文書職缺會考 */
export const IDIOM_SECTION: SectionDef & { practice: number } = {
  key: 'idiom', name: '中文詞語', summary: '成語的意思、成語錯字與俗諺接句。', types: ['成語意義', '錯字辨識', '俗諺接句'], count: 15, minutes: 8, practice: 15,
  fixedLevel: 2,
  build: (rng, levels) => buildIdioms(rng, levels.length),
};
export const ALL_SECTIONS = [...SECTIONS, JUDGMENT_SECTION, MECH_SECTION, IDIOM_SECTION];
export const sectionOf = (k: string) => ALL_SECTIONS.find((s) => s.key === k);

// ---------- 難度組合 ----------
export type Mix = Record<Level, number>;
/** 模擬考難度：和分項練習一樣分三級，每級是基礎／標準／進階題的比例 */
export const TARGETS = {
  basic: { name: '基礎', summary: '入門職缺的筆試程度。', mix: { 1: 0.6, 2: 0.4, 3: 0 } as Mix },
  general: { name: '標準', summary: '多數企業的筆試程度。', mix: { 1: 0.3, 2: 0.55, 3: 0.15 } as Mix },
  advanced: { name: '進階', summary: '競爭較激烈的職缺，進階題比例較高。', mix: { 1: 0.1, 2: 0.5, 3: 0.4 } as Mix },
} as const;
export type TargetKey = keyof typeof TARGETS;

/** 依比例產生 n 題的難度，由易到難（最大餘數法，比例是 0 的難度不會出現） */
export function levelsFor(n: number, mix: Mix): Level[] {
  const lv: Level[] = [1, 2, 3];
  const total = mix[1] + mix[2] + mix[3];
  const raw = lv.map((l) => (mix[l] * n) / total);
  const counts = raw.map(Math.floor);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  for (let k = 0; counts.reduce((s, x) => s + x, 0) < n; k++) counts[order[k % 3]]++;
  return lv.flatMap((l, i) => Array<Level>(counts[i]).fill(l));
}
export const single = (lv: Level): Mix => ({ 1: lv === 1 ? 1 : 0, 2: lv === 2 ? 1 : 0, 3: lv === 3 ? 1 : 0 });

/**
 * 練習用的出題順序：打散題型，同一種題型最多連續 maxRun 題（題型不夠多時才會超過）。
 * 模擬考維持各題型分段、由易到難，和實際考試相同。
 */
/** 題型的細分：同一個題型名稱下，不同出題程式（例如打洞摺紙與正方體摺疊）視為不同種 */
export const kindOf = (q: Question) => `${q.type}:${q.id.split('-')[0]}`;
export function mixTypes(rng: Rng, qs: Question[], maxRun = 2): Question[] {
  const left = rng.shuffle(qs);
  const out: Question[] = [];
  while (left.length) {
    const tail = out.slice(-maxRun).map((q) => kindOf(q));
    const blocked = tail.length === maxRun && tail.every((t) => t === tail[0]) ? tail[0] : null;
    // 隨機挑一題（剩越多的題型越容易被挑到，避免最後只剩同一種而連續出現）
    const ok = left.filter((q) => kindOf(q) !== blocked);
    // 挑了之後，剩下的題目還要排得開：某一種題型的數量不能多到只能連續出現
    const safe = ok.filter((q) => {
      const rest = left.filter((x) => x !== q);
      const counts = new Map<string, number>();
      for (const x of rest) counts.set(kindOf(x), (counts.get(kindOf(x)) ?? 0) + 1);
      const run = [...out, q].reverse().findIndex((x) => kindOf(x) !== kindOf(q));
      for (const [k, m] of counts) {
        const others = rest.length - m;
        const slots = 2 * (others + 1) - (k === kindOf(q) ? (run < 0 ? out.length + 1 : run) : 0);
        if (m > slots) return false;
      }
      return true;
    });
    const pool = safe.length ? safe : ok.length ? ok : left;
    const q = pool[Math.floor(rng.next() * pool.length)];
    out.push(left.splice(left.indexOf(q), 1)[0]);
  }
  return out;
}

export function buildSection(def: SectionDef, rng: Rng, levels: Level[]): Question[] {
  if (def.fixedLevel) levels = levels.map(() => def.fixedLevel!);
  const qs = def.build(rng, levels);
  if (qs.length !== levels.length) throw new Error(`${def.name} 題數 ${qs.length} ≠ ${levels.length}`);
  return qs;
}
