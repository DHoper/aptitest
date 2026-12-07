import { LIMITS, type InterviewStyle, type TurnRequest } from '../../shared/ai';
import { AREAS, type Task } from './prompts';

/** 模擬面試的流程規則。全部由程式決定，不交給模型 */

export interface Judge { type: 'clear' | 'vague' | 'offtopic' | 'clarify' | 'none'; hook: string }
const TYPES = ['clear', 'vague', 'offtopic', 'clarify', 'none'];
export function toJudge(raw: Record<string, unknown>): Judge {
  const type = TYPES.includes(raw.type as string) ? (raw.type as Judge['type']) : 'clear';
  return { type, hook: typeof raw.hook === 'string' ? raw.hook.trim().slice(0, 40) : '' };
}

/** 整場可以追問幾次 */
const budget = (style: InterviewStyle, total: number) => ({ easy: Math.ceil(total / 3), normal: Math.ceil(total / 2), strict: total })[style];

/** 這份職缺一定要問到的面向 */
export function mustAreas(r: TurnRequest): string[] {
  const n = r.setup.total - 1;
  const areas = AREAS[r.setup.kind].map((a) => a.key);
  // 職缺有寫特殊工作條件時，主管面試也要優先確認
  const special = r.profile.track === 'fab' || /輪班|夜班|大夜|做二休二|無塵|加班|出差|外派|假日|排班/.test(r.profile.job);
  const order = r.setup.kind === 'manager' && special ? ['experience', 'conditions', ...areas] : areas;
  return [...new Set(order)].slice(0, Math.min(n, 3));
}

/** 整理模型排的提問方向：面向不重複、必問的一定有、數量剛好 total - 1 */
export function buildPlan(r: TurnRequest, raw: unknown): string[] {
  const areas = AREAS[r.setup.kind];
  const got = new Map<string, string>();
  for (const x of Array.isArray(raw) ? (raw as Record<string, unknown>[]) : []) {
    const key = String(x?.area ?? '');
    const ask = typeof x?.ask === 'string' ? x.ask.trim() : '';
    if (ask && areas.some((a) => a.key === key) && !got.has(key)) got.set(key, ask);
  }
  const must = mustAreas(r);
  const keys = [...new Set([...must, ...got.keys(), ...areas.map((a) => a.key)])].slice(0, r.setup.total - 1);
  // 必問的先決定要不要留，順序則照模型排的
  const order = [...got.keys()];
  const at = (k: string) => (order.includes(k) ? order.indexOf(k) : 99);
  keys.sort((a, b) => at(a) - at(b));
  return keys.map((k) => {
    const a = areas.find((x) => x.key === k)!;
    return `${a.name}：${got.get(k) ?? a.ask}`.slice(0, 80);
  });
}

/** 依判讀結果決定面試官這一輪要做什麼 */
export function decide(r: TurnRequest, j: Judge): Task {
  const style = r.setup.style ?? 'normal';
  const main = r.turns.filter((t) => !t.followUp && !t.reverse).length;
  const follows = r.turns.filter((t) => t.followUp).length;
  // 目前這一題已經連續追問幾次
  let streak = 0;
  for (let i = r.turns.length - 1; i >= 0 && r.turns[i].followUp; i--) streak++;

  // 追問不能佔掉剩下的主問題與兩輪反問
  const room = r.turns.length + Math.max(0, r.setup.total - main) + 2 < LIMITS.turns;
  if (room && j.type === 'clarify' && streak < 2) return { kind: 'rephrase' };
  const can = room && streak < (style === 'strict' ? 2 : 1) && follows < budget(style, r.setup.total);
  if (can) {
    // 連續離題就不再糾纏，直接換題
    if (j.type === 'vague' || (j.type === 'offtopic' && streak === 0)) return { kind: 'follow', why: j.type, hook: j.hook };
    // 第一題是自我介紹，內容夠就直接往下；親切風格不特別深挖
    if (j.type === 'clear' && j.hook && streak === 0 && main > 1 && style !== 'easy') return { kind: 'follow', why: 'deeper', hook: j.hook };
  }
  if (main < r.setup.total) {
    const fallback = AREAS[r.setup.kind];
    const topic = r.plan?.[main - 1] ?? fallback[(main - 1) % fallback.length].ask;
    return { kind: 'next', topic, why: j.type };
  }
  return { kind: 'reverse' };
}

/** 面試官回答反問時，出現職缺沒寫的數字或承諾就不採用 */
export function inventsFacts(say: string, job: string): boolean {
  if (/通常|大概|大約|左右/.test(say)) return true;
  const nums = say.match(/[0-9０-９]+|[一二三四五六七八九十兩半幾]+(?:個)?(?:天|週|周|月|年|萬|千|小時|人|成|次)/g) ?? [];
  return nums.some((x) => !job.includes(x));
}
