import { Rng } from '../../../engine/core';
import { createLocalStore } from '../../../core/storage';
import { DIMS, IDEAL, ITEMS, PAIRS, type DimKey } from './bank';

export interface Shown { id: string; text: string }

/** 題目順序：一般題和「太完美」題洗牌；對照題放在原題之後至少 20 題的位置 */
export function buildOrder(seed: number): Shown[] {
  const rng = new Rng(seed);
  const base: Shown[] = rng.shuffle([...ITEMS.map((x) => ({ id: x.id, text: x.text })), ...IDEAL]);
  const out = [...base];
  for (const p of rng.shuffle([...PAIRS])) {
    const at = out.findIndex((x) => x.id === p.of);
    const from = Math.min(out.length, at + 20);
    out.splice(rng.int(from, out.length), 0, { id: p.id, text: p.text });
  }
  return out;
}

/** answers：題目代號 → 1～5（非常不同意～非常同意） */
export type Answers = Record<string, number>;

export interface AptitudeResult {
  at: number;
  seconds: number;
  dims: { key: DimKey; score: number }[];
  /** 對照題中前後差不超過 1 的比例 */
  consistency: number;
  /** 「太完美」題的平均（1～5） */
  ideal: number;
  /** 選「普通」的比例 */
  neutral: number;
  /** 選兩端（非常同意、非常不同意）的比例 */
  extreme: number;
  /** 平均每題秒數 */
  pace: number;
}

const itemOf = (id: string) => ITEMS.find((x) => x.id === id);
/** 依計分方向換算：同意代表分數高時維持原值，反向題倒過來 */
const keyed = (id: string, v: number) => (itemOf(id)?.r ? 6 - v : v);

export function score(a: Answers, seconds: number): AptitudeResult {
  const dims = DIMS.map((d) => {
    const vals = ITEMS.filter((x) => x.dim === d.key && a[x.id]).map((x) => keyed(x.id, a[x.id]));
    const mean = vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
    return { key: d.key, score: Math.round(((mean - 1) / 4) * 100) };
  });
  // 對照題和原題同方向（例如原題是反向題，對照題也是同一個意思），直接比較原始作答
  const pairs = PAIRS.filter((p) => a[p.id] && a[p.of]);
  const consistency = pairs.length ? pairs.filter((p) => Math.abs(a[p.id] - a[p.of]) <= 1).length / pairs.length : 1;
  const idealVals = IDEAL.map((x) => a[x.id]).filter(Boolean);
  const all = Object.values(a);
  return {
    at: Date.now(), seconds: Math.round(seconds), dims, consistency,
    ideal: idealVals.reduce((s, v) => s + v, 0) / Math.max(1, idealVals.length),
    neutral: all.filter((v) => v === 3).length / Math.max(1, all.length),
    extreme: all.filter((v) => v === 1 || v === 5).length / Math.max(1, all.length),
    pace: seconds / Math.max(1, all.length),
  };
}

export type Flag = { tone: 'ok' | 'warn'; title: string; text: string };

/** 作答方式的提醒：企業的量表通常也會檢查這幾項 */
export function flagsOf(r: AptitudeResult): Flag[] {
  const f: Flag[] = [];
  f.push(r.consistency >= 0.75
    ? { tone: 'ok', title: '前後一致', text: `意思相同的題目中，${Math.round(r.consistency * 100)}% 作答一致。` }
    : { tone: 'warn', title: '前後不一致', text: `意思相同的題目中，僅 ${Math.round(r.consistency * 100)}% 作答一致。前後矛盾的作答可能被判定為不可信。` });
  f.push(r.ideal < 3.5
    ? { tone: 'ok', title: '未過度美化', text: '對「從未說謊」等極端敘述，沒有大量表示同意。' }
    : { tone: 'warn', title: '過度美化', text: '對「從未說謊」「從未生氣」等極端敘述多表示同意，可能被判定為刻意美化。' });
  if (r.neutral > 0.4) f.push({ tone: 'warn', title: '「普通」比例過高', text: `${Math.round(r.neutral * 100)}% 的題目選擇「普通」，傾向不明確。` });
  if (r.extreme > 0.75) f.push({ tone: 'warn', title: '極端選項比例過高', text: `${Math.round(r.extreme * 100)}% 的題目選擇「非常」，可能被認為未仔細閱讀題目。` });
  if (r.pace < 1.5) f.push({ tone: 'warn', title: '作答太快', text: `平均每題 ${r.pace.toFixed(1)} 秒，作答速度過快。` });
  return f;
}

export const levelOf = (score: number) => (score >= 70 ? 'high' : score >= 45 ? 'mid' : 'low') as 'high' | 'mid' | 'low';

const store = createLocalStore('tests');
export const loadAptitude = () => store.get<AptitudeResult | null>('aptitude', null);
export const saveAptitude = (r: AptitudeResult) => store.set('aptitude', r);
