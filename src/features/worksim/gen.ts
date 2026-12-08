import { Rng, retry } from '../../engine/core';

/* =====================================================================
 * 工作實作的題目產生器。全部由程式依亂數產生、由程式評分，不呼叫 AI。
 * 每個產生器都要能用同一個種子重現同一份題目，答案也一定唯一。
 * ===================================================================== */

// ---------- 1. 資料核對：採購單和廠商出貨明細逐格比對 ----------
export interface CheckRow { code: string; name: string; qty: number; price: number }
export type CheckField = 'code' | 'name' | 'qty' | 'price';
export interface CheckTask { po: CheckRow[]; ship: CheckRow[]; diffs: { row: number; field: CheckField }[] }

const ITEMS = ['A4 影印紙', '原子筆（藍）', '釘書針', '資料夾', '便利貼', '透明膠帶', '碳粉匣', '計算機', '修正帶', '收據簿', '橡皮筋', '迴紋針', '標籤貼紙', '牛皮紙袋', '白板筆', '剪刀', '美工刀', '公文夾', '名片盒', '螢光筆'];
const NEAR: Record<string, string> = { '原子筆（藍）': '原子筆（紅）', '白板筆': '白板擦', '資料夾': '資料架', '公文夾': '公文袋', '便利貼': '便條紙', '標籤貼紙': '標籤機', '螢光筆': '螢光貼', '透明膠帶': '雙面膠帶' };

/** 一個數字裡相鄰兩位交換，例如 2041 → 2014；兩位相同就換別的位置 */
function swapDigits(rng: Rng, s: string): string {
  const pos = rng.shuffle([...Array(s.length - 1).keys()]).find((i) => /\d/.test(s[i]) && /\d/.test(s[i + 1]) && s[i] !== s[i + 1]);
  if (pos === undefined) throw new Error('no swap');
  return s.slice(0, pos) + s[pos + 1] + s[pos] + s.slice(pos + 2);
}

export function makeCheck(rng: Rng): CheckTask {
  const n = 8;
  const names = rng.sample(ITEMS, n);
  const po: CheckRow[] = names.map((name) => ({
    code: `${rng.pick(['OF', 'ST', 'PP', 'TN'])}-${rng.int(1000, 9899)}`,
    name,
    qty: rng.pick([5, 10, 12, 20, 24, 30, 36, 40, 48, 50, 60, 100]),
    price: rng.pick([12, 15, 18, 25, 35, 45, 60, 85, 120, 150, 280, 450, 1250]),
  }));
  const ship = po.map((r) => ({ ...r }));
  const count = rng.int(3, 4);
  const rows = rng.sample([...Array(n).keys()], count);
  const diffs: CheckTask['diffs'] = [];
  for (const row of rows) {
    const fields: CheckField[] = ['code', 'qty', 'price', ...(NEAR[po[row].name] ? ['name' as const] : [])];
    const field = rng.pick(fields);
    const r = ship[row];
    if (field === 'code') r.code = r.code.slice(0, 3) + swapDigits(rng, r.code.slice(3));
    if (field === 'name') r.name = NEAR[r.name];
    if (field === 'qty') r.qty = Number(swapDigits(rng, String(r.qty).padStart(2, '0'))) || r.qty + rng.pick([-2, 2, 10]);
    if (field === 'price') r.price = String(r.price).length > 1 && rng.next() < 0.6 ? Number(swapDigits(rng, String(r.price))) : r.price + rng.pick([5, 10, -5]);
    if (r[field] === po[row][field]) throw new Error('no change');
    diffs.push({ row, field });
  }
  return { po, ship, diffs };
}

// ---------- 2. 工作排序：依規則排出今天的工作順序 ----------
export interface Job { id: number; name: string; minutes: number; due: number; after?: number }
export interface OrderTask { jobs: Job[]; order: number[]; start: number }

/** 有先後關係的工作：前一件做完才能做下一件 */
const CHAINS: [string, string][] = [
  ['彙整各部門的報價資料', '製作報價單並寄給客戶'],
  ['盤點倉庫的影印紙存量', '向廠商下單訂購影印紙'],
  ['整理上午會議的錄音重點', '寄出會議紀錄給與會者'],
  ['核對本月的請款單據', '送交主管簽核請款單'],
  ['向各組收齊下週的排班意願', '排出下週的值班表'],
];
const SINGLES = ['回覆人資詢問的加班時數', '更新客戶聯絡資料表', '安排下週訪客的停車位', '新進人員資料建檔', '預約會議室與視訊設備', '分發早上送到的郵件包裹', '整理檔案櫃的過期文件', '回覆廠商的交貨日期確認信'];

export const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

/**
 * 一件工作「最晚什麼時候要做完」：自己的截止時間；
 * 如果有後續工作要等它，還要留時間給後續工作（後續的截止時間減掉後續需要的時間），兩者取早的。
 */
export function latestFinish(jobs: Job[], id: number): number {
  const next = jobs.find((j) => j.after === id);
  const own = jobs.find((j) => j.id === id)!.due;
  return next ? Math.min(own, latestFinish(jobs, next.id) - next.minutes) : own;
}

/** 規則：依「最晚要做完的時間」由早到晚 */
export const solveOrder = (jobs: Job[]) => [...jobs].sort((a, b) => latestFinish(jobs, a.id) - latestFinish(jobs, b.id)).map((j) => j.id);

/** 照某個順序做，每件工作的完成時間與是否趕得上（前置工作還沒做完就開始也算沒做好） */
export function runOrder(jobs: Job[], ord: number[], start: number) {
  let t = start;
  const done = new Set<number>();
  return ord.map((id) => {
    const j = jobs.find((x) => x.id === id)!;
    t += j.minutes;
    const blocked = j.after !== undefined && !done.has(j.after);
    done.add(id);
    return { id, end: t, late: t > j.due, blocked, ok: t <= j.due && !blocked };
  });
}

const perms = (a: number[]): number[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

export function makeOrder(rng: Rng): OrderTask {
  const start = 9 * 60;
  const chains = rng.sample(CHAINS, 2);
  const names = [...chains.flat(), ...rng.sample(SINGLES, 2)];
  const jobs: Job[] = names.map((name, id) => ({ id, name, minutes: rng.pick([15, 30, 30, 45, 45, 60]), due: 0 }));
  jobs[1].after = 0; jobs[3].after = 2;
  const total = jobs.reduce((s, j) => s + j.minutes, 0);
  // 截止時間排得緊：最晚那件剛好在全部做完的時間，其餘落在上午到全部做完之間（15 分鐘為單位）
  const slots: number[] = [];
  for (let m = start + 30; m < start + total; m += 15) slots.push(m);
  const dues = [start + total, ...rng.sample(slots, jobs.length - 1)];
  rng.shuffle(jobs).forEach((j, i) => { j.due = dues[i]; });
  const order = solveOrder(jobs);
  // 只有一種排法能讓每件都趕上，答案才唯一
  const ok = perms(jobs.map((j) => j.id)).filter((p) => runOrder(jobs, p, start).every((x) => x.ok));
  if (ok.length !== 1 || ok[0].join() !== order.join()) throw new Error('not unique');
  // 只看截止時間排會排錯：要想到前置工作得提早做
  const byDue = [...jobs].sort((a, b) => a.due - b.due).map((j) => j.id);
  if (order.join() === byDue.join()) throw new Error('trivial');
  const shown = rng.shuffle(jobs);
  if (shown.map((j) => j.id).join() === order.join()) throw new Error('shown sorted');
  return { jobs: shown, order, start };
}

// ---------- 3. 報表計算：庫存表 ----------
export interface StockRow { name: string; open: number; inn: number; out: number; safe: number }
export interface StockTask {
  rows: StockRow[];
  /** 問期末庫存的那一列 */
  ask: number;
  closing: number;
  /** 期末低於安全存量、要補貨的列 */
  low: number[];
  totalOut: number;
}

const STOCK = ['A4 影印紙（箱）', '碳粉匣（個）', '原子筆（盒）', '資料夾（包）', '便利貼（包）', '釘書針（盒）', '牛皮紙袋（包）', '白板筆（盒）'];
export const closingOf = (r: StockRow) => r.open + r.inn - r.out;

export function makeStock(rng: Rng): StockTask {
  const rows: StockRow[] = rng.sample(STOCK, 6).map((name) => {
    const open = rng.int(8, 60);
    const inn = rng.pick([0, 0, 10, 12, 20, 24, 30]);
    const out = rng.int(3, open + inn - 1);
    return { name, open, inn, out, safe: rng.pick([5, 8, 10, 12, 15, 20]) };
  });
  const low = rows.map((r, i) => (closingOf(r) < r.safe ? i : -1)).filter((i) => i >= 0);
  if (low.length < 1 || low.length > 3) throw new Error('low count');
  // 期末剛好等於安全存量的不出，避免「低於」與「不高於」的爭議
  if (rows.some((r) => closingOf(r) === r.safe)) throw new Error('edge');
  const ask = rng.int(0, rows.length - 1);
  if (rows[ask].inn === 0) throw new Error('ask needs inbound');
  return { rows, ask, closing: closingOf(rows[ask]), low, totalOut: rows.reduce((s, r) => s + r.out, 0) };
}

// ---------- 出題入口：同一個種子一定得到同一份題目 ----------
export const newCheck = (seed: number) => { const r = new Rng(seed); return retry(() => makeCheck(r)); };
export const newOrder = (seed: number) => { const r = new Rng(seed); return retry(() => makeOrder(r), 4000); };
export const newStock = (seed: number) => { const r = new Rng(seed); return retry(() => makeStock(r)); };
