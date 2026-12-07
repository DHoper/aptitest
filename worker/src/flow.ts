import { LIMITS, type TurnRequest } from '../../shared/ai';
import type { Pace } from './prompts';

/**
 * 模擬面試是自由對話，聊什麼由模型依對方的話決定；
 * 這裡只管三件事：不要太早或太晚收尾、一定會結束、不要重複問同樣的話。
 */
export function paceOf(r: TurnRequest): Pace {
  if (r.turns[r.turns.length - 1].reverse) return 'reverse';
  if (r.turns.length >= LIMITS.turns - 8) return 'wrap';
  return r.turns.length >= 9 ? 'free' : 'talk';
}

export type State = 'talk' | 'wrap' | 'end';
export function stateOf(r: TurnRequest, pace: Pace, raw: unknown): State {
  if (raw === 'end' || r.turns.length >= LIMITS.turns) return 'end';
  if (pace === 'reverse') return r.turns.filter((t) => t.reverse).length >= 5 ? 'end' : 'wrap';
  if (pace === 'wrap') return 'wrap';
  return pace === 'free' && raw === 'wrap' ? 'wrap' : 'talk';
}

/** 和面試無關的話，連續 3 次或累計 5 次就結束，避免浪費額度。now：這一次是不是 */
export function wandering(r: TurnRequest, now: boolean): boolean {
  if (!now) return false;
  const off = [...r.turns.slice(0, -1).map((t) => !!t.off), true];
  return off.slice(-3).filter(Boolean).length === 3 || off.filter(Boolean).length >= 5;
}

const pairs = (t: string) => new Set([...t.replace(/[^\p{L}\p{N}]/gu, '')].map((c, i, a) => c + (a[i + 1] ?? '')));
/** 和前面說過的話幾乎一樣 */
export function repeats(say: string, r: TurnRequest): boolean {
  const a = pairs(say);
  return r.turns.some((t) => {
    const b = pairs(t.q);
    let same = 0;
    a.forEach((x) => { if (b.has(x)) same++; });
    return same / Math.max(1, Math.min(a.size, b.size)) > 0.65;
  });
}

/** 收尾時，直述句裡出現職缺沒寫的數字或承諾 */
export function inventsFacts(say: string, job: string): boolean {
  const facts = (say.match(/[^。！？!?]+[。！？!?]*/g) ?? []).filter((x) => !/[？?]/.test(x)).join('');
  const nums = facts.match(/[0-9０-９]+|[一二三四五六七八九十兩半幾]+(?:個)?(?:天|週|周|月|年|萬|千|小時|人|成)/g) ?? [];
  return nums.some((x) => !job.includes(x));
}
