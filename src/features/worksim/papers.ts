import { Rng } from '../../engine/core';
import { addr, compareValues, FMT_LABEL, functionsIn, isErr, parseAddr, rangeCells, Sheet, shiftFormula, sortChanges, type Fmt, type SortKey, type Value } from './sheet/engine';

/* =====================================================================
 * Excel 實作試題。題目資料每次依亂數產生，評分完全由程式進行：
 *   每一題的作答格必須是公式（直接輸入數字不給分），且算出的值要和參考公式一致。
 *   參考答案是把「參考公式」放進考生自己的工作表計算出來的，
 *   所以前一題算錯，後面的題目只要公式正確仍然給分，不會一錯錯到底。
 * 另外有兩種不用公式的題目：
 *   格式題：指定範圍的數值格式要設定成題目要求的格式（逐格給分）
 *   排序題：每一列的資料不能錯位，且順序符合題目要求的排序條件（全對才給分）
 * ===================================================================== */

export interface PaperItem {
  no: number;
  /** 題目敘述 */
  text: string;
  points: number;
  /** 作答格 */
  cells: string[];
  /** 每一格的參考公式 */
  refs: Record<string, string>;
  /** 必須用到的函數；每一組裡用到其中一個就可以 */
  mustUse?: string[][];
  kind?: 'formula' | 'format' | 'sort';
  /** 交卷後顯示的實務小技巧（更快或更穩的做法） */
  tip?: string;
  /** 格式題要求的格式 */
  want?: Fmt;
  /** 排序題：資料範圍（不含標題列）、排序條件、排序前每一列的內容 */
  sort?: { c1: number; c2: number; r1: number; r2: number; keys: SortKey[]; rows: string[][]; key2?: (row: Value[]) => number };
}
export interface BuiltPaper {
  cols: number;
  rows: number;
  widths: number[];
  cells: Record<string, string>;
  locked: Set<string>;
  answer: Set<string>;
  fmt: Record<string, Fmt>;
  bold: Set<string>;
  items: PaperItem[];
}
export interface Paper {
  id: string;
  /** work：職場實務情境；exam：檢定、筆試型的實作題 */
  track?: 'work' | 'exam';
  code: string;
  title: string;
  /** 這份試題考的函數與操作 */
  focus: string[];
  /** 清單上的一句話說明 */
  summary: string;
  minutes: number;
  /** 試題說明（情境與資料來源） */
  intro: string;
  build: (seed: number) => BuiltPaper;
}

// ---------- 出題工具 ----------
export class Builder {
  cells: Record<string, string> = {};
  locked = new Set<string>();
  answer = new Set<string>();
  fmt: Record<string, Fmt> = {};
  bold = new Set<string>();
  items: PaperItem[] = [];
  constructor(public cols: number, public rows: number, public widths: number[]) {}
  /** 題目給的資料（不能改） */
  put(a: string, v: string | number, opt: { bold?: boolean; fmt?: Fmt } = {}) {
    this.cells[a] = String(v); this.locked.add(a);
    if (opt.bold) this.bold.add(a);
    if (opt.fmt) this.fmt[a] = opt.fmt;
  }
  /** 題目給的資料，但可以移動（排序題用） */
  data(a: string, v: string | number) { this.cells[a] = String(v); }
  /** 格式題 */
  formatItem(text: string, points: number, ranges: string[], want: Fmt) {
    const cells = ranges.flatMap(rangeCells);
    this.items.push({ no: this.items.length + 1, text, points, cells, refs: {}, kind: 'format', want });
  }
  /** 排序題：range 是不含標題列的資料範圍；keys 的欄位用欄號（A=0）；key2 是第二層的排序值（從該列的值算出，選填） */
  sortItem(text: string, points: number, range: string, keys: SortKey[], key2?: (row: Value[]) => number) {
    const [a, b] = range.split(':').map((x) => parseAddr(x)!);
    const rows: string[][] = [];
    for (let r = a.r; r <= b.r; r++) { const row: string[] = []; for (let c = a.c; c <= b.c; c++) row.push(this.cells[addr(c, r)] ?? ''); rows.push(row); }
    this.items.push({ no: this.items.length + 1, text, points, cells: [], refs: {}, kind: 'sort', sort: { c1: a.c, c2: b.c, r1: a.r, r2: b.r, keys, rows, key2 } });
  }
  /** 一列標題 */
  head(row: number, startCol: number, labels: string[]) { labels.forEach((l, i) => this.put(addr(startCol + i, row - 1), l, { bold: true })); }
  /** 一題：range 是作答範圍，formula 是第一格的參考公式，其餘格依相對位置平移 */
  item(text: string, points: number, range: string | string[], formula: string, opt: { mustUse?: string[][]; fmt?: Fmt; tip?: string } = {}) {
    const cells = (Array.isArray(range) ? range : [range]).flatMap(rangeCells);
    const first = parseAddr(cells[0])!;
    const refs: Record<string, string> = {};
    for (const a of cells) { const p = parseAddr(a)!; refs[a] = shiftFormula(formula, p.c - first.c, p.r - first.r); this.answer.add(a); if (opt.fmt) this.fmt[a] = opt.fmt; }
    this.items.push({ no: this.items.length + 1, text, points, cells, refs, mustUse: opt.mustUse, tip: opt.tip });
  }
  /** 一題裡有兩組不同公式的作答區（例如最高、最低） */
  itemMulti(text: string, points: number, parts: [string, string][], opt: { mustUse?: string[][]; fmt?: Fmt; tip?: string } = {}) {
    const refs: Record<string, string> = {};
    const cells: string[] = [];
    for (const [range, formula] of parts) {
      const cs = rangeCells(range);
      const first = parseAddr(cs[0])!;
      for (const a of cs) { const p = parseAddr(a)!; refs[a] = shiftFormula(formula, p.c - first.c, p.r - first.r); cells.push(a); this.answer.add(a); if (opt.fmt) this.fmt[a] = opt.fmt; }
    }
    this.items.push({ no: this.items.length + 1, text, points, cells, refs, mustUse: opt.mustUse, tip: opt.tip });
  }
  /** 不檢查配分（技能練習的單題用） */
  build(): BuiltPaper {
    return { cols: this.cols, rows: this.rows, widths: this.widths, cells: this.cells, locked: this.locked, answer: this.answer, fmt: this.fmt, bold: this.bold, items: this.items };
  }
  done(): BuiltPaper {
    if (this.items.reduce((s, i) => s + i.points, 0) !== 100) throw new Error('配分合計不是 100');
    return { cols: this.cols, rows: this.rows, widths: this.widths, cells: this.cells, locked: this.locked, answer: this.answer, fmt: this.fmt, bold: this.bold, items: this.items };
  }
}

/** 把參考公式全部填進去計算，用來驗證題目本身沒問題 */
export function solved(b: BuiltPaper): Sheet {
  const s = new Sheet(b.cols, b.rows, b.cells);
  for (const it of b.items) for (const [a, f] of Object.entries(it.refs)) s.set(a, f);
  return s;
}
/** 全部做對：公式、排序、格式 */
export function solvedAll(b: BuiltPaper): { sheet: Sheet; fmt: Record<string, Fmt> } {
  const s = solved(b);
  const fmt = { ...b.fmt };
  for (const it of b.items) {
    if (it.kind === 'sort') for (const [a, raw] of sortChanges(s, it.sort!, it.sort!.keys)) s.set(a, raw);
    if (it.kind === 'format') for (const a of it.cells) fmt[a] = it.want!;
  }
  return { sheet: s, fmt };
}

const SURNAMES = ['陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾'];
const GIVEN = ['怡君', '家豪', '雅婷', '冠宇', '佩珊', '志明', '淑芬', '宗翰', '詩涵', '建宏', '欣怡', '俊傑', '靜宜', '承恩', '美玲', '柏翰'];
export const people = (rng: Rng, n: number) => { const s = rng.sample(SURNAMES, n), g = rng.sample(GIVEN, n); return s.map((x, i) => x + g[i]); };

// ---------- EX-01 業績統計 ----------
const sales: Paper = {
  id: 'sales', summary: '算合計、平均、排名，判斷是否達標', code: 'EX-01', title: '業務業績統計表', minutes: 20,
  focus: ['SUM', 'AVERAGE', 'ROUND', 'MAX', 'MIN', 'IF', 'RANK', 'COUNTIF', '絕對參照'],
  intro: '工作表為業務部 8 位業務員的全年各季業績（單位：千元），以及年度目標。請依各題說明，在淡黃色的作答區輸入公式完成統計表。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 16, [84, 70, 70, 70, 70, 84, 70, 72, 56, 20, 96, 70]);
      b.put('A1', '業務部全年業績統計表（單位：千元）', { bold: true });
      b.head(2, 0, ['業務員', '第一季', '第二季', '第三季', '第四季', '全年合計', '季平均', '達成', '排名']);
      const names = people(rng, 8);
      const data = names.map(() => [0, 0, 0, 0].map(() => rng.int(150, 480)));
      names.forEach((n, i) => { b.put(`A${i + 3}`, n); data[i].forEach((v, j) => b.put(addr(1 + j, i + 2), v, { fmt: 'int' })); });
      b.put('A11', '合計', { bold: true }); b.put('A12', '最高', { bold: true }); b.put('A13', '最低', { bold: true });
      const totals = data.map((d) => d.reduce((x, y) => x + y, 0));
      const target = rng.pick([1150, 1200, 1250, 1300, 1350]);
      const hit = totals.filter((x) => x >= target).length;
      // 達成人數要介於 2～6 人、全年合計不能有人同分（排名才清楚）、不能有人剛好等於目標以外的模糊情況
      if (hit < 2 || hit > 6 || new Set(totals).size !== 8) continue;
      b.put('K2', '年度目標', { bold: true }); b.put('L2', target, { fmt: 'int' });
      b.put('K4', '達成人數', { bold: true });
      b.item('在 F3:F10 計算每位業務員的「全年合計」（四季業績加總）。', 15, 'F3:F10', '=SUM(B3:E3)', { mustUse: [['SUM']], fmt: 'int' });
      b.item('在 G3:G10 計算「季平均」，結果四捨五入到整數。', 15, 'G3:G10', '=ROUND(AVERAGE(B3:E3),0)', { mustUse: [['ROUND'], ['AVERAGE']], fmt: 'int' });
      b.item('在 H3:H10 判斷是否「達成」：全年合計大於或等於年度目標（L2）顯示「達成」，否則顯示「未達成」。公式要能直接往下複製。', 15, 'H3:H10', '=IF(F3>=$L$2,"達成","未達成")', { mustUse: [['IF']] });
      b.item('在 I3:I10 依全年合計由高到低排出「排名」（最高為第 1 名）。', 15, 'I3:I10', '=RANK(F3,$F$3:$F$10)', { mustUse: [['RANK', 'RANK.EQ']] });
      b.item('在 B11:F11 計算各欄的「合計」。', 10, 'B11:F11', '=SUM(B3:B10)', { mustUse: [['SUM']], fmt: 'int' });
      b.itemMulti('在 B12:F12 找出各欄的「最高」值，在 B13:F13 找出各欄的「最低」值。', 15, [['B12:F12', '=MAX(B3:B10)'], ['B13:F13', '=MIN(B3:B10)']], { mustUse: [['MAX', 'MIN']], fmt: 'int' });
      b.item('在 L4 計算「達成人數」（H 欄為「達成」的人數）。', 15, 'L4', '=COUNTIF(H3:H10,"達成")', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-02 訂單計算 ----------
const PRODUCTS = ['A4 影印紙', '碳粉匣', '原子筆', '資料夾', '便利貼', '釘書機', '計算機', '白板筆', '收據簿', '牛皮紙袋', '透明膠帶', '標籤貼紙'];
const orders: Paper = {
  id: 'orders', summary: '從價目表查品名單價，算折扣與稅額', code: 'EX-02', title: '訂單金額計算', minutes: 20,
  focus: ['VLOOKUP', 'IF', 'ROUND', 'SUM', '絕對參照'],
  intro: '工作表左邊是本週的訂單，右邊是產品價目表與折扣規則。請用公式從價目表查出品名與單價，並計算各筆金額、折扣後的實收金額與稅額。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(11, 20, [76, 60, 92, 64, 52, 76, 84, 20, 92, 92, 64]);
      b.put('A1', '本週訂單明細', { bold: true });
      b.head(2, 0, ['訂單編號', '品號', '品名', '單價', '數量', '金額', '實收金額']);
      b.put('I1', '產品價目表', { bold: true });
      b.head(2, 8, ['品號', '品名', '單價']);
      const prods = rng.sample(PRODUCTS, 8).map((name, i) => ({ code: `P${String(101 + i * rng.int(1, 3) + i)}`, name, price: rng.pick([35, 45, 60, 85, 120, 150, 180, 240, 320, 450, 680, 890]) }));
      if (new Set(prods.map((p) => p.code)).size !== 8) continue;
      prods.forEach((p, i) => { b.put(`I${i + 3}`, p.code); b.put(`J${i + 3}`, p.name); b.put(`K${i + 3}`, p.price, { fmt: 'int' }); });
      const threshold = rng.pick([3000, 4000, 5000]);
      const rate = rng.pick([0.9, 0.95]);
      b.put('I12', '滿額門檻', { bold: true }); b.put('J12', threshold, { fmt: 'int' });
      b.put('I13', '折扣', { bold: true }); b.put('J13', rate, { fmt: 'pct' });
      b.put('I15', '營業稅（5%）', { bold: true });
      b.put('I16', '含稅總額', { bold: true });
      const os = Array.from({ length: 12 }, (_, i) => ({ id: `SO-${String(2401 + i)}`, p: rng.pick(prods), q: rng.int(2, 36) }));
      const amounts = os.map((o) => o.p.price * o.q);
      const over = amounts.filter((a) => a >= threshold).length;
      // 有打折與沒打折的訂單都要至少 3 筆；折後金額不能剛好遇到 .5（避免四捨五入爭議）
      if (over < 3 || over > 9 || amounts.some((a) => Math.abs((a * rate * 10) % 10 - 5) < 1e-6)) continue;
      os.forEach((o, i) => { b.put(`A${i + 3}`, o.id); b.put(`B${i + 3}`, o.p.code); b.put(`E${i + 3}`, o.q, { fmt: 'int' }); });
      b.put('A15', '合計', { bold: true });
      const lk = '$I$3:$K$10';
      b.item('在 C3:C14 用價目表查出每筆訂單的「品名」。', 15, 'C3:C14', `=VLOOKUP(B3,${lk},2,FALSE)`, { mustUse: [['VLOOKUP', 'INDEX']] });
      b.item('在 D3:D14 用價目表查出每筆訂單的「單價」。', 15, 'D3:D14', `=VLOOKUP(B3,${lk},3,FALSE)`, { mustUse: [['VLOOKUP', 'INDEX']], fmt: 'int' });
      b.item('在 F3:F14 計算「金額」（單價 × 數量）。', 10, 'F3:F14', '=D3*E3', { fmt: 'int' });
      b.item('在 G3:G14 計算「實收金額」：金額達到滿額門檻（J12，含）以上時，金額乘以折扣（J13）並四捨五入到整數；未達門檻則照原金額。', 20, 'G3:G14', '=IF(F3>=$J$12,ROUND(F3*$J$13,0),F3)', { mustUse: [['IF'], ['ROUND']], fmt: 'int' });
      b.item('在 F15、G15 分別計算金額與實收金額的「合計」。', 10, 'F15:G15', '=SUM(F3:F14)', { mustUse: [['SUM']], fmt: 'int' });
      b.item('在 J15 計算「營業稅」：實收金額合計的 5%，四捨五入到整數。', 15, 'J15', '=ROUND(G15*5%,0)', { mustUse: [['ROUND']], fmt: 'int' });
      b.item('在 J16 計算「含稅總額」（實收金額合計加營業稅）。', 15, 'J16', '=G15+J15', { fmt: 'int' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-03 費用分類統計 ----------
const DEPTS = ['業務部', '行政部', '生產部', '研發部'];
const KINDS = ['交通費', '文具費', '餐費', '郵電費'];
const expenses: Paper = {
  id: 'expenses', summary: '依部門、類別做條件加總與占比', code: 'EX-03', title: '部門費用分類統計', minutes: 20,
  focus: ['SUMIF', 'COUNTIF', 'SUM', 'MAX', '百分比', '絕對參照'],
  intro: '工作表為本月 20 筆費用報支紀錄。請用條件函數依部門與類別統計金額與筆數，並計算各部門占總費用的比例。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 24, [64, 72, 72, 72, 20, 72, 84, 56, 64, 20, 112, 76]);
      b.put('A1', '本月費用報支明細', { bold: true });
      b.head(2, 0, ['日期', '部門', '類別', '金額']);
      const recs = Array.from({ length: 20 }, () => ({ day: rng.int(1, 28), d: rng.pick(DEPTS), k: rng.pick(KINDS), amt: rng.pick([120, 180, 250, 320, 450, 560, 680, 850, 1200, 1500, 2300, 3200, 3800, 4500]) }));
      recs.sort((x, y) => x.day - y.day);
      // 每個部門都要有資料、大額筆數要有幾筆
      if (DEPTS.some((d) => recs.filter((r) => r.d === d).length < 3)) continue;
      const big = rng.pick([2000, 3000]);
      const nBig = recs.filter((r) => r.amt >= big).length;
      if (nBig < 2 || nBig > 7) continue;
      recs.forEach((r, i) => { b.put(`A${i + 3}`, `12/${String(r.day).padStart(2, '0')}`); b.put(`B${i + 3}`, r.d); b.put(`C${i + 3}`, r.k); b.put(`D${i + 3}`, r.amt, { fmt: 'int' }); });
      b.head(2, 5, ['部門', '費用合計', '筆數', '占比']);
      DEPTS.forEach((d, i) => b.put(`F${i + 3}`, d));
      b.put('F7', '總計', { bold: true });
      const kind = rng.pick(KINDS);
      if (recs.filter((r) => r.k === kind).length < 2) continue;
      b.put('K2', '單筆最高金額', { bold: true });
      b.put('K3', '大額門檻', { bold: true }); b.put('L3', big, { fmt: 'int' });
      b.put('K4', '大額筆數', { bold: true });
      b.put('K5', `${kind}合計`, { bold: true });
      b.item('在 G3:G6 計算各部門的「費用合計」，公式要能直接往下複製。', 20, 'G3:G6', '=SUMIF($B$3:$B$22,F3,$D$3:$D$22)', { mustUse: [['SUMIF', 'SUMIFS']], fmt: 'int' });
      b.item('在 H3:H6 計算各部門的報支「筆數」。', 15, 'H3:H6', '=COUNTIF($B$3:$B$22,F3)', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item('在 G7、H7 計算「總計」。', 10, 'G7:H7', '=SUM(G3:G6)', { mustUse: [['SUM']], fmt: 'int' });
      b.item('在 I3:I6 計算各部門費用占總計的「占比」（部門合計 ÷ 總計）。儲存格已設定百分比格式，不需要四捨五入。', 15, 'I3:I6', '=G3/$G$7', { fmt: 'pct1' });
      b.item('在 L2 找出「單筆最高金額」。', 10, 'L2', '=MAX(D3:D22)', { mustUse: [['MAX']], fmt: 'int' });
      b.item('在 L4 計算金額大於或等於大額門檻（L3）的「大額筆數」。', 15, 'L4', '=COUNTIF(D3:D22,">="&L3)', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item(`在 L5 計算「${kind}」的金額合計。`, 15, 'L5', `=SUMIF(C3:C22,"${kind}",D3:D22)`, { mustUse: [['SUMIF', 'SUMIFS']], fmt: 'int' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-04 兼職人員薪資計算 ----------
const payroll: Paper = {
  id: 'payroll', summary: '算時薪、加班費、全勤獎金', code: 'EX-04', title: '兼職人員薪資計算', minutes: 20,
  focus: ['IF', 'ROUND', 'AVERAGE', 'COUNTIF', 'MAX', '絕對參照'],
  intro: '工作表為門市 10 位兼職人員本月的時薪、工時與請假紀錄，右邊是加班費倍率與全勤獎金。請計算每個人的薪資、加班費、全勤獎金與實領金額，並完成右邊的統計。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 16, [72, 56, 64, 64, 64, 72, 68, 68, 76, 20, 104, 72]);
      b.put('A1', '本月兼職人員薪資表', { bold: true });
      b.head(2, 0, ['姓名', '時薪', '正常工時', '加班工時', '請假天數', '薪資', '加班費', '全勤獎金', '實領金額']);
      const rate = rng.pick([1.34, 1.34, 1.67]);
      const bonus = rng.pick([800, 1000, 1200, 1500]);
      const names = people(rng, 10);
      const rows = names.map((n) => ({ n, w: rng.pick([196, 200, 205, 210, 220, 230, 240]), h: rng.int(48, 160), ot: rng.pick([0, 0, 2, 4, 5, 6, 8, 10, 12]), off: rng.pick([0, 0, 0, 1, 1, 2, 3]) }));
      const offN = rows.filter((r) => r.off > 0).length;
      if (offN < 2 || offN > 7) continue;
      if (rows.some((r) => Math.abs(((r.w * r.ot * rate * 10) % 10) - 5) < 1e-6)) continue;
      rows.forEach((r, i) => { b.put(`A${i + 3}`, r.n); b.put(`B${i + 3}`, r.w, { fmt: 'int' }); b.put(`C${i + 3}`, r.h); b.put(`D${i + 3}`, r.ot); b.put(`E${i + 3}`, r.off); });
      b.put('K2', '加班費倍率', { bold: true }); b.put('L2', rate, { fmt: 'dec2' });
      b.put('K3', '全勤獎金', { bold: true }); b.put('L3', bonus, { fmt: 'int' });
      b.put('K5', '平均實領金額', { bold: true }); b.put('K6', '有請假的人數', { bold: true }); b.put('K7', '最高實領金額', { bold: true });
      b.item('在 F3:F12 計算「薪資」（時薪 × 正常工時）。', 10, 'F3:F12', '=B3*C3', { fmt: 'int' });
      b.item('在 G3:G12 計算「加班費」：時薪 × 加班工時 × 加班費倍率（L2），四捨五入到整數。', 20, 'G3:G12', '=ROUND(B3*D3*$L$2,0)', { mustUse: [['ROUND']], fmt: 'int' });
      b.item('在 H3:H12 計算「全勤獎金」：請假天數為 0 的人發給 L3 的金額，其他人為 0。', 15, 'H3:H12', '=IF(E3=0,$L$3,0)', { mustUse: [['IF']], fmt: 'int' });
      b.item('在 I3:I12 計算「實領金額」（薪資、加班費、全勤獎金的合計）。', 10, 'I3:I12', '=F3+G3+H3', { fmt: 'int' });
      b.item('在 L5 計算全部人員的「平均實領金額」，四捨五入到整數。', 15, 'L5', '=ROUND(AVERAGE(I3:I12),0)', { mustUse: [['ROUND'], ['AVERAGE']], fmt: 'int' });
      b.item('在 L6 計算「有請假的人數」（請假天數大於 0）。', 15, 'L6', '=COUNTIF(E3:E12,">0")', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item('在 L7 找出「最高實領金額」。', 15, 'L7', '=MAX(I3:I12)', { mustUse: [['MAX']], fmt: 'int' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-05 年度考核等第 ----------
const GRADES: [number, string, number][] = [[0, '丁', 0], [60, '丙', 2000], [70, '乙', 5000], [80, '甲', 8000], [90, '優', 12000]];
const appraisal: Paper = {
  id: 'appraisal', summary: '加權總分、級距查表、找出最高分', code: 'EX-05', title: '年度考核等第與獎金', minutes: 25,
  focus: ['加權計算', 'ROUND', 'VLOOKUP 級距查詢', 'COUNTIF', 'INDEX', 'MATCH'],
  intro: '工作表為 10 位員工的三項考核分數、各項權重，以及依總分決定等第與獎金的對照表。請算出加權總分，用對照表查出等第與獎金，並完成統計。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(11, 24, [72, 72, 72, 72, 64, 52, 76, 20, 84, 56, 72]);
      b.put('A1', '年度考核表', { bold: true });
      b.head(2, 0, ['姓名', '工作績效', '專業能力', '出勤態度', '總分', '等第', '考核獎金']);
      const w = rng.pick([[0.5, 0.3, 0.2], [0.4, 0.4, 0.2], [0.6, 0.2, 0.2]]);
      const names = people(rng, 10);
      const sc = names.map(() => [0, 0, 0].map(() => rng.int(52, 98)));
      const tot = sc.map((x) => Math.round((x[0] * w[0] + x[1] * w[1] + x[2] * w[2]) * 10) / 10);
      const grade = (v: number) => [...GRADES].reverse().find((g) => v >= g[0])![1];
      // 至少出現 4 種等第；最高分只有一位（才能查出姓名）
      const gs = tot.map(grade);
      if (new Set(gs).size < 4 || tot.filter((x) => x === Math.max(...tot)).length !== 1) continue;
      names.forEach((n, i) => { b.put(`A${i + 3}`, n); sc[i].forEach((v, j) => b.put(addr(1 + j, i + 2), v)); });
      b.head(2, 8, ['考核項目', '權重']);
      ['工作績效', '專業能力', '出勤態度'].forEach((x, i) => { b.put(`I${i + 3}`, x); b.put(`J${i + 3}`, w[i], { fmt: 'pct' }); });
      b.put('I7', '等第對照表', { bold: true });
      b.head(8, 8, ['總分下限', '等第', '獎金']);
      GRADES.forEach(([lo, g, m], i) => { b.put(`I${i + 9}`, lo); b.put(`J${i + 9}`, g); b.put(`K${i + 9}`, m, { fmt: 'int' }); });
      b.head(15, 8, ['等第', '人數']);
      ['優', '甲', '乙', '丙', '丁'].forEach((g, i) => b.put(`I${i + 16}`, g));
      b.put('I22', '平均總分', { bold: true }); b.put('I23', '最高分者', { bold: true });
      b.item('在 E3:E12 計算「總分」：三項分數各乘上權重（J3:J5）後相加，四捨五入到小數第 1 位。', 20, 'E3:E12', '=ROUND(B3*$J$3+C3*$J$4+D3*$J$5,1)', { mustUse: [['ROUND']], fmt: 'dec1' });
      b.item('在 F3:F12 依總分用「等第對照表」查出「等第」（總分大於或等於下限就屬於該等第）。', 20, 'F3:F12', '=VLOOKUP(E3,$I$9:$K$13,2,TRUE)', { mustUse: [['VLOOKUP', 'LOOKUP', 'INDEX', 'HLOOKUP']] });
      b.item('在 G3:G12 依總分用「等第對照表」查出「考核獎金」。', 15, 'G3:G12', '=VLOOKUP(E3,$I$9:$K$13,3,TRUE)', { mustUse: [['VLOOKUP', 'LOOKUP', 'INDEX', 'HLOOKUP']], fmt: 'int' });
      b.item('在 J16:J20 計算各等第的「人數」，公式要能直接往下複製。', 15, 'J16:J20', '=COUNTIF($F$3:$F$12,I16)', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item('在 J22 計算全部員工的「平均總分」，四捨五入到小數第 1 位。', 10, 'J22', '=ROUND(AVERAGE(E3:E12),1)', { mustUse: [['ROUND'], ['AVERAGE']], fmt: 'dec1' });
      b.item('在 J23 用公式找出總分最高的員工「姓名」（提示：MATCH 找出最高分在第幾列，再用 INDEX 取出姓名）。', 20, 'J23', '=INDEX(A3:A12,MATCH(MAX(E3:E12),E3:E12,0))', { mustUse: [['INDEX', 'LOOKUP', 'XLOOKUP'], ['MATCH', 'LOOKUP', 'XLOOKUP']] });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-06 員工資料整理（文字函數） ----------
const REGIONS: [string, string][] = [['TP', '台北'], ['TY', '桃園'], ['TC', '台中'], ['KH', '高雄']];
const ACCOUNTS = ['amy', 'ben', 'cindy', 'david', 'emma', 'frank', 'grace', 'henry', 'ivy', 'jack', 'kelly', 'leo', 'mia', 'nick', 'olivia', 'peter'];
const roster: Paper = {
  id: 'roster', summary: '從員工代碼拆出地區、年份、序號', code: 'EX-06', title: '員工資料整理', minutes: 20,
  focus: ['LEFT', 'MID', 'RIGHT', '文字串接 &', 'VLOOKUP', 'COUNTIF'],
  intro: '員工代碼的格式是「地區代碼-到職年-序號」，例如 TP-2019-037。請用文字函數從代碼拆出各欄資料，查出地區名稱，並組出公司電子郵件。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 18, [108, 64, 60, 64, 60, 52, 52, 56, 160, 20, 132, 92]);
      b.put('A1', '員工資料表', { bold: true });
      b.head(2, 0, ['員工代碼', '姓名', '帳號', '地區代碼', '到職年', '序號', '年資', '地區', '電子郵件']);
      const year = 2026;
      const names = people(rng, 12);
      const acc = rng.sample(ACCOUNTS, 12);
      const rows = names.map((n, i) => ({ n, a: acc[i], r: rng.pick(REGIONS)[0], y: rng.int(2012, 2025), s: rng.int(1, 240) }));
      const senior = rows.filter((r) => year - r.y >= 5).length;
      const region = rng.pick(REGIONS);
      const inRegion = rows.filter((r) => r.r === region[0]).length;
      if (senior < 3 || senior > 9 || inRegion < 2) continue;
      rows.forEach((r, i) => { b.put(`A${i + 3}`, `${r.r}-${r.y}-${String(r.s).padStart(3, '0')}`); b.put(`B${i + 3}`, r.n); b.put(`C${i + 3}`, r.a); });
      b.put('K2', '統計年度', { bold: true }); b.put('L2', year);
      b.put('K3', '郵件網域', { bold: true }); b.put('L3', '@abc.com.tw');
      b.put('K5', '地區代碼', { bold: true }); b.put('L5', '地區', { bold: true });
      REGIONS.forEach(([c, n], i) => { b.put(`K${i + 6}`, c); b.put(`L${i + 6}`, n); });
      b.put('K11', '年資 5 年以上人數', { bold: true });
      b.put('K12', `${region[1]}人數`, { bold: true });
      b.item('在 D3:D14 取出「地區代碼」（員工代碼的前 2 個字）。', 15, 'D3:D14', '=LEFT(A3,2)', { mustUse: [['LEFT', 'MID']] });
      b.item('在 E3:E14 取出「到職年」（員工代碼第 4 個字開始的 4 個字）。', 15, 'E3:E14', '=MID(A3,4,4)', { mustUse: [['MID']] });
      b.item('在 F3:F14 取出「序號」（員工代碼最後 3 個字）。', 10, 'F3:F14', '=RIGHT(A3,3)', { mustUse: [['RIGHT', 'MID']] });
      b.item('在 G3:G14 計算「年資」：統計年度（L2）減去到職年。', 15, 'G3:G14', '=$L$2-E3');
      b.item('在 H3:H14 用右邊的對照表查出「地區」名稱。', 15, 'H3:H14', '=VLOOKUP(D3,$K$6:$L$9,2,FALSE)', { mustUse: [['VLOOKUP', 'INDEX', 'LOOKUP']] });
      b.item('在 I3:I14 組出「電子郵件」：帳號接上郵件網域（L3），例如 amy@abc.com.tw。', 15, 'I3:I14', '=C3&$L$3', { mustUse: [['&', 'CONCATENATE', 'CONCAT']] });
      b.itemMulti(`在 L11 計算年資 5 年以上的人數，在 L12 計算地區為「${region[1]}」的人數。`, 15, [['L11', '=COUNTIF(G3:G14,">=5")'], ['L12', `=COUNTIF(H3:H14,"${region[1]}")`]], { mustUse: [['COUNTIF', 'COUNTIFS']] });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- EX-07 庫存資料排序與格式設定 ----------
const STOCK: [string, string[]][] = [
  ['文具', ['原子筆', '資料夾', '便利貼', '釘書機', '白板筆', '透明膠帶', '修正帶', '螢光筆']],
  ['紙品', ['A4 影印紙', '收據簿', '牛皮紙袋', '標籤貼紙', '名片紙', '便條紙', '信封', '傳真紙']],
  ['耗材', ['碳粉匣', '墨水匣', '護貝膠膜', '電池', '光碟片', '色帶', '隨身碟', '滑鼠墊']],
];
const stock: Paper = {
  id: 'stock', summary: '兩層排序、數值格式、占比', code: 'EX-07', title: '庫存資料排序與格式設定', minutes: 20,
  focus: ['排序（兩層）', '儲存格格式', 'SUM', 'SUMIF', '百分比', '絕對參照'],
  intro: '工作表為倉庫 15 項商品的庫存資料。請計算庫存金額與占比，設定數值格式，並把資料依類別與庫存金額排序。排序與格式題不用公式，請用上方工具列或右鍵選單操作。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(10, 20, [64, 96, 56, 64, 56, 84, 64, 20, 64, 104]);
      b.put('A1', '倉庫庫存明細', { bold: true });
      b.head(2, 0, ['品號', '品名', '類別', '庫存量', '單價', '庫存金額', '占比']);
      const items = rng.shuffle(STOCK.flatMap(([k, names], ki) => rng.sample(names, 5).map((n, i) => ({ code: `${'WPC'[ki]}${String(rng.int(10, 99))}${i}`, n, k, q: rng.int(12, 640), p: rng.pick([12, 18, 25, 35, 48, 60, 85, 120, 180, 260, 390, 1250, 1680]) }))));
      // 同類別的庫存金額不能相同（排序結果才唯一）；品號不重複
      if (new Set(items.map((x) => x.code)).size !== 15) continue;
      if (STOCK.some(([k]) => { const v = items.filter((x) => x.k === k).map((x) => x.q * x.p); return new Set(v).size !== v.length; })) continue;
      items.forEach((x, i) => { const r = i + 3; b.data(`A${r}`, x.code); b.data(`B${r}`, x.n); b.data(`C${r}`, x.k); b.data(`D${r}`, x.q); b.data(`E${r}`, x.p); });
      b.put('A19', '合計', { bold: true });
      b.head(2, 8, ['類別', '庫存金額合計']);
      STOCK.forEach(([k], i) => b.put(`I${i + 3}`, k));
      b.item('在 F3:F17 計算「庫存金額」（庫存量 × 單價）。', 15, 'F3:F17', '=D3*E3');
      b.item('在 F19 計算庫存金額的「合計」。', 10, 'F19', '=SUM(F3:F17)', { mustUse: [['SUM']] });
      b.item('在 G3:G17 計算每項商品的「占比」（庫存金額 ÷ 合計 F19），公式要能直接往下複製。', 15, 'G3:G17', '=F3/$F$19');
      b.item('在 J3:J5 用 SUMIF 計算各類別的「庫存金額合計」。', 15, 'J3:J5', '=SUMIF($C$3:$C$17,I3,$F$3:$F$17)', { mustUse: [['SUMIF', 'SUMIFS']] });
      b.formatItem('把 E3:F17、F19、J3:J5 的數值格式設為「數值（千分位、0 位小數）」。', 10, ['E3:F17', 'F19', 'J3:J5'], 'int');
      b.formatItem('把 G3:G17 的數值格式設為「百分比（1 位小數）」。', 10, ['G3:G17'], 'pct1');
      b.sortItem('把 A2:G17 的資料排序：先依「類別」由小到大，同一類別再依「庫存金額」由大到小（提示：選取 A2:G17，用「自訂排序」新增第二層；第一列是標題）。', 25, 'A3:G17',
        [{ c: 2, desc: false }, { c: 5, desc: true }], (row) => (typeof row[3] === 'number' && typeof row[4] === 'number' ? row[3] * row[4] : NaN));
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// =====================================================================
// 職場實務情境
// =====================================================================

// ---------- WK-01 整理匯出的客戶名單 ----------
const clean: Paper = {
  id: 'clean', summary: '去空白、統一電話、文字轉數值與日期、標記重複', code: 'WK-01', track: 'work', title: '整理系統匯出的客戶名單', minutes: 20,
  focus: ['TRIM', 'SUBSTITUTE', 'VALUE', 'DATEVALUE', 'COUNTIF 標記重複'],
  intro: '業務從舊系統匯出了一份客戶名單，姓名前後有多餘空白、電話格式不一、金額和日期都是文字，還有同一位客戶被重複匯出。主管要你整理成可以統計的乾淨資料：左邊 A～D 是原始資料（不要改），整理結果寫在 E～I。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 18, [108, 120, 100, 90, 84, 104, 84, 96, 56, 20, 120, 96]);
      b.put('A1', '客戶名單（系統匯出原始資料）', { bold: true });
      b.head(2, 0, ['姓名', '電話', '消費金額', '首購日', '姓名', '電話', '消費金額', '首購日', '重複']);
      const base = people(rng, 12).map((n) => ({ n, ph: `09${rng.int(10, 99)}${String(rng.int(0, 999999)).padStart(6, '0')}`, amt: rng.int(3, 480) * 50, d: [2025, rng.int(1, 12), rng.int(1, 28)] as const }));
      const dupN = rng.int(2, 3);
      const rows = [...base, ...rng.sample(base, dupN)].slice(0, 15);
      while (rows.length < 15) rows.push(rng.pick(base));
      const order = rng.shuffle(rows);
      // 重複的人第一次出現要在前面（重複標在後出現的那一筆），每個重複人只出現兩次
      const seen = new Map<string, number>();
      order.forEach((x) => seen.set(x.n, (seen.get(x.n) ?? 0) + 1));
      if ([...seen.values()].some((c) => c > 2) || [...seen.values()].filter((c) => c === 2).length < 2) continue;
      const sp = () => rng.pick(['', '', ' ', '  ', '   ']);
      order.forEach((x, i) => {
        const r = i + 3;
        b.put(`A${r}`, `${sp()}${x.n}${sp()}`);
        const p = x.ph;
        b.put(`B${r}`, rng.pick([`${p.slice(0, 4)}-${p.slice(4, 7)}-${p.slice(7)}`, `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`, `${p.slice(0, 4)}-${p.slice(4)}`]));
        b.put(`C${r}`, `NT$${x.amt.toLocaleString('en-US')}`);
        b.put(`D${r}`, `${x.d[0]}.${x.d[1]}.${x.d[2]}`);
      });
      // 至少要有一筆前後有空白、一筆沒有，才看得出 TRIM 的作用
      if (!order.some((_, i) => /^\s|\s$/.test(b.cells[`A${i + 3}`]))) continue;
      b.put('K2', '統計', { bold: true });
      b.put('K3', '不重複客戶數', { bold: true }); b.put('K4', '消費總額', { bold: true }); b.put('K5', '最近的首購日', { bold: true });
      b.item('在 E3:E17 去掉姓名前後多餘的空白。', 15, 'E3:E17', '=TRIM(A3)', { mustUse: [['TRIM']],
        tip: '匯出資料最常見的問題就是看不見的空白，它會讓 VLOOKUP、COUNTIF 對不到資料。拿到別的系統匯出的名單，先 TRIM 一次是好習慣。' });
      b.item('在 F3:F17 把電話統一成「0912345678」這種沒有分隔符號的格式（結果要是文字，開頭的 0 不能不見）。', 15, 'F3:F17', '=SUBSTITUTE(SUBSTITUTE(B3,"-","")," ","")', { mustUse: [['SUBSTITUTE']],
        tip: '電話、統編、身分證字號這類「看起來像數字的代碼」不要轉成數值，開頭的 0 會消失。只需要一次性整理的話，也可以選取欄位後按 Ctrl+H「取代」把 - 換成空的。' });
      b.item('在 G3:G17 把「NT$1,200」這種文字轉成可以加總的數值。', 15, 'G3:G17', '=VALUE(SUBSTITUTE(SUBSTITUTE(C3,"NT$",""),",",""))', { mustUse: [['VALUE', 'SUBSTITUTE', 'NUMBERVALUE']], fmt: 'int',
        tip: '判斷是不是真的數值：數值預設靠右對齊，文字靠左；選取一段儲存格時狀態列有「加總」才是數值。文字型數字用 SUM 加起來會是 0。' });
      b.item('在 H3:H17 把「2025.3.5」這種文字轉成真正的日期（儲存格已設定日期格式）。', 15, 'H3:H17', '=DATEVALUE(SUBSTITUTE(D3,".","/"))', { fmt: 'date',
        tip: '日期是文字的話不能排序、不能相減算天數。用「.」分隔的日期 Excel 認不出來，換成「/」後就能轉成日期。也可以用 DATE(LEFT(…), MID(…), RIGHT(…)) 拆開來組。' });
      b.item('在 I3:I17 標記重複的客戶：同一個姓名（用 E 欄整理後的姓名）第二次以後出現時顯示「重複」，第一次出現顯示空白（""）。', 20, 'I3:I17', '=IF(COUNTIF($E$3:E3,E3)>1,"重複","")', { mustUse: [['COUNTIF', 'COUNTIFS']],
        tip: '關鍵是範圍 $E$3:E3：開頭鎖住、結尾不鎖，往下複製時範圍會越來越長，等於「算到目前這一列為止出現過幾次」。只想直接刪掉重複資料的話，可以用「資料 → 移除重複項」，但它不會告訴你刪了哪些。' });
      b.item('在 L3 計算「不重複客戶數」（總筆數減掉標記為重複的筆數）。', 10, 'L3', '=COUNTA(E3:E17)-COUNTIF(I3:I17,"重複")', { mustUse: [['COUNTIF', 'COUNTIFS', 'SUMPRODUCT']] });
      b.itemMulti('在 L4 計算「消費總額」（G 欄合計），在 L5 找出「最近的首購日」（H 欄最大的日期）。', 10, [['L4', '=SUM(G3:G17)'], ['L5', '=MAX(H3:H17)']], { mustUse: [['SUM', 'MAX']],
        tip: '日期在 Excel 裡其實是數字（從 1900/1/1 起算第幾天），所以 MAX 找得到最近的日期、MIN 找得到最早的日期。' });
      b.fmt.L4 = 'int'; b.fmt.L5 = 'date';
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- WK-02 廠商對帳 ----------
const recon: Paper = {
  id: 'recon', summary: '雙向比對兩份清單，找出漏列、多列、金額不符', code: 'WK-02', track: 'work', title: '核對廠商對帳單', minutes: 20,
  focus: ['XLOOKUP', 'IF', 'COUNTIF', '找出漏列與多列', 'SUM'],
  intro: '月底廠商寄來對帳單（右邊 G～H），要和我們自己的訂單紀錄（左邊 A～C）核對。對帳單的順序和我們不一樣，可能有漏列、多列或金額不符的訂單。請找出所有差異，讓會計知道要向廠商確認哪幾筆。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 20, [84, 84, 76, 84, 84, 20, 84, 76, 96, 20, 128, 84]);
      b.put('A1', '我方訂單紀錄', { bold: true });
      b.head(2, 0, ['訂單編號', '訂單日期', '我方金額', '廠商金額', '核對結果']);
      b.put('G1', '廠商對帳單', { bold: true });
      b.head(2, 6, ['訂單編號', '金額', '檢查']);
      const ids = rng.sample(Array.from({ length: 80 }, (_, i) => `PO${String(1101 + i)}`), 17).sort();
      const ours = ids.slice(0, 15).map((id) => ({ id, day: rng.int(1, 28), amt: rng.int(8, 600) * 25 }));
      const extra = ids.slice(15, 16).map((id) => ({ id, amt: rng.int(8, 600) * 25 }));
      const missing = rng.sample(ours, 1)[0];
      const wrong = rng.sample(ours.filter((o) => o !== missing), rng.int(2, 3));
      const vendor = rng.shuffle([
        ...ours.filter((o) => o !== missing).map((o) => ({ id: o.id, amt: wrong.includes(o) ? o.amt + rng.pick([-500, -250, -100, 100, 300, 1000]) : o.amt })),
        ...extra,
      ]);
      if (vendor.some((v) => v.amt <= 0)) continue;
      ours.forEach((o, i) => { b.put(`A${i + 3}`, o.id); b.put(`B${i + 3}`, `2026/11/${String(o.day).padStart(2, '0')}`, { fmt: 'date' }); b.put(`C${i + 3}`, o.amt, { fmt: 'int' }); });
      vendor.forEach((v, i) => { b.put(`G${i + 3}`, v.id); b.put(`H${i + 3}`, v.amt, { fmt: 'int' }); });
      const vEnd = vendor.length + 2; // 15 筆
      b.put('K2', '核對統計', { bold: true });
      b.put('K3', '相符筆數', { bold: true }); b.put('K4', '金額不符筆數', { bold: true }); b.put('K5', '廠商未列筆數', { bold: true });
      b.put('K7', '我方金額合計', { bold: true }); b.put('K8', '對帳單金額合計', { bold: true }); b.put('K9', '差額（對帳單－我方）', { bold: true });
      const vr = `$G$3:$G$${vEnd}`, vh = `$H$3:$H$${vEnd}`;
      b.item(`在 D3:D17 從對帳單查出每筆訂單的「廠商金額」；對帳單上找不到的訂單顯示「未列」。`, 20, 'D3:D17', `=XLOOKUP(A3,${vr},${vh},"未列")`, { mustUse: [['XLOOKUP', 'VLOOKUP', 'INDEX', 'LOOKUP']], fmt: 'int',
        tip: 'XLOOKUP 的第四個參數就是「找不到時顯示什麼」。用 VLOOKUP 的話要包一層 IFERROR(VLOOKUP(…),"未列")。兩份清單順序不同、筆數不同時，絕對不要用眼睛一筆一筆對。' });
      b.item('在 E3:E17 判斷「核對結果」：廠商金額是「未列」顯示「廠商未列」，和我方金額相同顯示「相符」，否則顯示「金額不符」。', 20, 'E3:E17', '=IF(D3="未列","廠商未列",IF(D3=C3,"相符","金額不符"))', { mustUse: [['IF', 'IFS']],
        tip: '先判斷「找不到」再判斷金額，順序反過來的話，拿「未列」這個文字和金額比較會出錯或誤判。' });
      b.item(`在 I3:I${vEnd} 檢查對帳單上有沒有「我方沒有的訂單」：在我方訂單編號中找不到的顯示「我方無此單」，找得到的顯示空白（""）。`, 20, `I3:I${vEnd}`, '=IF(COUNTIF($A$3:$A$17,G3)=0,"我方無此單","")', { mustUse: [['COUNTIF', 'COUNTIFS', 'MATCH', 'XLOOKUP', 'VLOOKUP', 'ISNA', 'ISERROR', 'IFERROR']],
        tip: '對帳一定要雙向檢查：從我方查廠商（漏列），也要從廠商查我方（多列）。只做單向，廠商多請的款就會被漏掉。' });
      b.itemMulti('在 L3:L5 分別計算「相符」「金額不符」「廠商未列」的筆數。', 15, [['L3', '=COUNTIF(E3:E17,"相符")'], ['L4', '=COUNTIF(E3:E17,"金額不符")'], ['L5', '=COUNTIF(E3:E17,"廠商未列")']], { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.itemMulti('在 L7 計算我方金額合計，在 L8 計算對帳單金額合計。', 10, [['L7', '=SUM(C3:C17)'], ['L8', `=SUM(H3:H${vEnd})`]], { mustUse: [['SUM']], fmt: 'int' });
      b.item('在 L9 計算差額（對帳單合計減我方合計）。', 15, 'L9', '=L8-L7', { fmt: 'int',
        tip: '總額差多少只是第一步，差額要能被逐筆解釋：漏列、多列、金額不符的差加起來，應該剛好等於這個數字。對不上就表示還有沒找到的差異。' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- WK-03 月報統計 ----------
const CHANNELS = ['門市', '網路', '批發'];
const monthly: Paper = {
  id: 'monthly', summary: '一個公式填滿月份 × 通路交叉表', code: 'WK-03', track: 'work', title: '第四季銷售月報', minutes: 25,
  focus: ['MONTH', 'SUMIFS 交叉表', '混合參照 $G3、H$2', 'COUNTIF', 'MAXIFS', '成長率'],
  intro: '左邊是第四季（10～12 月）30 筆銷售明細，主管要一張「月份 × 通路」的月報：每月各通路的業績、筆數、平均每筆金額、各通路最大單筆，以及 12 月比 11 月的成長率。請用公式做，下個月資料更新時報表要能自動跟著變。',
  build(seed) {
    const rng = new Rng(seed);
    for (let t = 0; t < 500; t++) {
      const b = new Builder(13, 32, [84, 56, 64, 72, 48, 20, 56, 76, 76, 76, 84, 48, 76]);
      b.put('A1', '第四季銷售明細', { bold: true });
      b.head(2, 0, ['日期', '通路', '經手人', '金額', '月份']);
      const staff = people(rng, 4);
      const rec = Array.from({ length: 30 }, () => ({ m: rng.int(10, 12), d: rng.int(1, 28), ch: rng.pick(CHANNELS), who: rng.pick(staff), amt: rng.int(12, 900) * 10 }));
      rec.sort((x, y) => x.m - y.m || x.d - y.d);
      if ([10, 11, 12].some((m) => CHANNELS.some((c) => !rec.some((r) => r.m === m && r.ch === c)))) continue;
      const tot = (m: number) => rec.filter((r) => r.m === m).reduce((s, r) => s + r.amt, 0);
      if (tot(11) === tot(12)) continue;
      rec.forEach((r, i) => { const row = i + 3; b.put(`A${row}`, `2026/${r.m}/${r.d}`, { fmt: 'date' }); b.put(`B${row}`, r.ch); b.put(`C${row}`, r.who); b.put(`D${row}`, r.amt, { fmt: 'int' }); });
      b.put('G1', '月報', { bold: true });
      b.head(2, 6, ['月份', ...CHANNELS, '合計', '筆數', '平均每筆']);
      [10, 11, 12].forEach((m, i) => b.put(`G${i + 3}`, m));
      b.put('G6', '合計', { bold: true });
      b.put('G8', '最大單筆', { bold: true });
      b.put('G10', '12 月成長率', { bold: true });
      b.item('在 E3:E32 用公式取出每筆交易的「月份」（1～12 的數字），當作統計用的輔助欄。', 10, 'E3:E32', '=MONTH(A3)', { mustUse: [['MONTH']],
        tip: '加一欄「月份」輔助欄，後面的條件統計就簡單很多。也可以不用輔助欄，直接在 SUMIFS 裡寫日期區間：">="&DATE(2026,10,1) 和 "<"&DATE(2026,11,1)。' });
      b.item('在 H3:J5 計算每個月、每個通路的業績（金額合計）。只寫 H3 一個公式，往右、往下複製就要能填滿整個表。', 25, 'H3:J5', '=SUMIFS($D$3:$D$32,$E$3:$E$32,$G3,$B$3:$B$32,H$2)', { mustUse: [['SUMIFS', 'SUMPRODUCT']], fmt: 'int',
        tip: '交叉表的關鍵是混合參照：$G3 鎖欄（往右複製時一直看 G 欄的月份），H$2 鎖列（往下複製時一直看第 2 列的通路）。寫一個公式填滿整張表，比一格一格改快，也不容易出錯。' });
      b.itemMulti('在 K3:K5 計算各月份的合計，在 H6:K6 計算各通路與全季的合計。', 10, [['K3:K5', '=SUM(H3:J3)'], ['H6:K6', '=SUM(H3:H5)']], { mustUse: [['SUM']], fmt: 'int' });
      b.item('在 L3:L5 計算各月份的交易「筆數」。', 15, 'L3:L5', '=COUNTIF($E$3:$E$32,G3)', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item('在 M3:M5 計算各月份的「平均每筆」金額（合計 ÷ 筆數），四捨五入到整數。', 10, 'M3:M5', '=ROUND(K3/L3,0)', { mustUse: [['ROUND']], fmt: 'int' });
      b.item('在 H8:J8 找出各通路整季的「最大單筆」金額。', 15, 'H8:J8', '=MAXIFS($D$3:$D$32,$B$3:$B$32,H$2)', { mustUse: [['MAXIFS', 'MAX', 'AGGREGATE']], fmt: 'int',
        tip: 'MAXIFS 是 Excel 2019 以後才有的函數。舊版 Excel 可以用 =MAX(IF(B3:B32=H2,D3:D32)) 這種陣列公式，但新版直接用 MAXIFS 就好。' });
      b.item('在 K10 計算 12 月合計比 11 月合計的「成長率」（(12 月 − 11 月) ÷ 11 月），儲存格已設定百分比格式。', 15, 'K10', '=(K5-K4)/K4', { fmt: 'pct1',
        tip: '成長率的分母是「比較的基準」，也就是上個月。常見的錯誤是除以這個月，或忘了加括號寫成 K5-K4/K4。' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

// ---------- WK-04 合約到期管理 ----------
const VENDORS = ['大安保全', '晨光清潔', '萬通影印', '宏達網路', '綠島飲水', '信義車隊', '永盛保險', '東方物流', '光華資訊', '和平停車', '安心消防', '佳美園藝', '台通電信', '金城文具'];
const contracts: Paper = {
  id: 'contracts', summary: '算到期日、到期提醒、續約通知日', code: 'WK-04', track: 'work', title: '廠商合約到期管理', minutes: 20,
  focus: ['EDATE', '日期相減', 'IF 到期提醒', 'WORKDAY', 'DATEDIF', 'MINIFS'],
  intro: '總務部門管理 12 份廠商合約。請依簽約日與合約期間算出到期日，標出已到期與快到期的合約，並排出「到期前 10 個工作天」的續約通知日，讓大家知道什麼時候要開始處理。今天的日期在 L2。',
  build(seed) {
    const rng = new Rng(seed);
    const today = '2026/12/08';
    for (let t = 0; t < 500; t++) {
      const b = new Builder(12, 18, [76, 96, 92, 60, 92, 68, 92, 100, 64, 20, 132, 92]);
      b.put('A1', '廠商合約清單', { bold: true });
      b.head(2, 0, ['合約編號', '廠商', '簽約日', '期間（月）', '到期日', '剩餘天數', '狀態', '續約通知日', '合作年資']);
      const vs = rng.sample(VENDORS, 12);
      // 先決定每份合約的狀態（已到期 2～3 份、30 天內 2～3 份，其他有效），再從到期日倒推簽約日
      const sn = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5);
      const now = sn(2026, 12, 8);
      const nExp = rng.int(2, 3), nSoon = rng.int(2, 3);
      const offs = vs.map((_, i) => (i < nExp ? -rng.int(3, 200) : i < nExp + nSoon ? rng.int(1, 29) : rng.int(35, 700)));
      const rows = rng.shuffle(offs).map((off, i) => {
        const e = new Date(Date.UTC(2026, 11, 8 + off));
        const n = rng.pick([6, 12, 12, 24, 24, 36]);
        let y = e.getUTCFullYear(), m = e.getUTCMonth() + 1 - n;
        const d = Math.min(e.getUTCDate(), 28);
        while (m < 1) { m += 12; y--; }
        return { id: `CT-${String(rng.int(100, 999))}${i}`, v: vs[i], y, m, d, n };
      });
      if (rows.some((r) => sn(r.y, r.m, r.d) > now)) continue;
      rows.forEach((r, i) => { const row = i + 3; b.put(`A${row}`, r.id); b.put(`B${row}`, r.v); b.put(`C${row}`, `${r.y}/${r.m}/${r.d}`, { fmt: 'date' }); b.put(`D${row}`, r.n); });
      b.put('K2', '今天', { bold: true }); b.put('L2', today, { fmt: 'date' });
      b.put('K4', '已到期份數', { bold: true }); b.put('K5', '30 天內到期份數', { bold: true }); b.put('K6', '下一份到期的日期', { bold: true });
      b.item('在 E3:E14 計算「到期日」：簽約日加上合約期間（月數）。', 20, 'E3:E14', '=EDATE(C3,D3)', { mustUse: [['EDATE', 'DATE']], fmt: 'date',
        tip: '加幾個月用 EDATE，不要用「簽約日 + 月數×30」，每個月天數不同會差好幾天。EDATE 遇到 1/31 加一個月，會自動變成 2 月底。' });
      b.item('在 F3:F14 計算「剩餘天數」：到期日減今天（L2），已經過期的會是負數。', 15, 'F3:F14', '=E3-$L$2',
        { tip: '日期相減就是相差的天數。結果如果顯示成日期，是因為儲存格被自動套了日期格式，改回「通用格式」或「數值」就好。' });
      b.item('在 G3:G14 判斷「狀態」：剩餘天數小於 0 顯示「已到期」，0～30 天顯示「30天內到期」，其他顯示「有效」。', 20, 'G3:G14', '=IF(F3<0,"已到期",IF(F3<=30,"30天內到期","有效"))', { mustUse: [['IF', 'IFS']],
        tip: '多層條件要從最嚴格的開始判斷。實務上也常搭配「條件式格式設定」把已到期的列標紅，打開檔案一眼就看得到。' });
      b.item('在 H3:H14 排出「續約通知日」：到期日往前推 10 個工作天（不算週六、週日）。', 15, 'H3:H14', '=WORKDAY(E3,-10)', { mustUse: [['WORKDAY', 'WORKDAY.INTL']], fmt: 'date',
        tip: 'WORKDAY 的第三個參數可以放一份國定假日清單，算出來的才是真正的工作天。行政、總務排程很常用到。' });
      b.item('在 I3:I14 計算到今天為止的「合作年資」（滿幾年）。', 10, 'I3:I14', '=DATEDIF(C3,$L$2,"Y")', { mustUse: [['DATEDIF', 'YEARFRAC', 'YEAR']],
        tip: 'DATEDIF 在 Excel 的函數清單裡找不到，但可以直接輸入使用；"Y" 是滿幾年、"M" 是滿幾個月、"D" 是幾天。算員工年資、特休天數也是用它。' });
      b.itemMulti('在 L4 計算「已到期」的份數，在 L5 計算「30天內到期」的份數。', 10, [['L4', '=COUNTIF(G3:G14,"已到期")'], ['L5', '=COUNTIF(G3:G14,"30天內到期")']], { mustUse: [['COUNTIF', 'COUNTIFS']] });
      b.item('在 L6 找出「下一份到期的日期」：還沒到期（到期日大於或等於今天）的合約中，最早的到期日。', 10, 'L6', '=MINIFS(E3:E14,E3:E14,">="&L2)', { mustUse: [['MINIFS', 'MIN', 'SMALL', 'AGGREGATE']], fmt: 'date',
        tip: '條件裡要用儲存格的值時，寫成 ">="&L2，用 & 把比較符號和儲存格接起來；寫成 ">=L2" 會被當成文字。' });
      return b.done();
    }
    throw new Error('出題失敗');
  },
};

export const PAPERS: Paper[] = [clean, recon, monthly, contracts, sales, orders, expenses, payroll, appraisal, roster, stock];
export const paperOf = (id: string | undefined) => PAPERS.find((p) => p.id === id);

// ---------- 評分 ----------
export interface CellResult { a: string; ok: boolean; got: Value; want: Value; raw: string; ref: string }
export interface ItemResult { item: PaperItem; score: number; cells: CellResult[]; notes: string[] }

const asNum = (v: Value) => (typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null);
const same = (x: Value, y: Value) => {
  if (isErr(x) || isErr(y)) return isErr(x) && isErr(y) && x.code === y.code;
  // 「2019」這種文字和數字 2019 視為相同（用 MID 取出的是文字、用 VALUE 轉過的是數字，都算對）；但序號 037 不能變成 37
  if (typeof x !== typeof y && asNum(x) !== null && asNum(y) !== null && String(x).length === String(y).length) return asNum(x) === asNum(y);
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y));
  // 文字要完全相同（多一個空白也算不同，整理資料的題目才有意義）
  if (typeof x === 'string' && typeof y === 'string') return x === y;
  return x === y;
};

/** 作答區是否都已經動過（顯示「已作答」用，不透露對錯） */
export function answered(item: PaperItem, user: Sheet, fmt: Record<string, Fmt>): boolean {
  if (item.kind === 'format') return item.cells.every((a) => (fmt[a] ?? 'general') !== 'general');
  if (item.kind === 'sort') return false;
  return item.cells.every((a) => user.raw(a));
}

function gradeSort(item: PaperItem, user: Sheet): ItemResult {
  const s = item.sort!;
  const now: string[][] = [], vals: Value[][] = [];
  for (let r = s.r1; r <= s.r2; r++) {
    const row: string[] = [], v: Value[] = [];
    for (let c = s.c1; c <= s.c2; c++) { row.push(user.raw(addr(c, r)) ?? ''); v.push(user.value(addr(c, r))); }
    now.push(row); vals.push(v);
  }
  // 只比對題目給的欄（原本有內容的欄），公式欄會隨排序改變寫法
  const given = s.rows[0].map((_, i) => s.rows.some((r) => r[i] !== ''));
  const key = (row: string[]) => row.filter((_, i) => given[i]).join('\u0001');
  const a = s.rows.map(key).sort(), bb = now.map(key).sort();
  const notes: string[] = [];
  if (a.join('\n') !== bb.join('\n')) notes.push('資料列的內容對不起來：排序時要選取整個表格（只排一欄會讓各欄資料錯位），也不能修改資料');
  else {
    const unchanged = now.every((r, i) => key(r) === key(s.rows[i]));
    // 第二層有自訂排序值時用它（例如庫存金額用 庫存量×單價 計算，F 欄還沒算也能判斷）
    const sortVal = (v: Value[], k: SortKey): Value => (k === s.keys[1] && s.key2 ? s.key2(v) : v[k.c - s.c1]);
    let ok = true;
    for (let i = 1; i < vals.length && ok; i++) {
      for (const k of s.keys) {
        const d = compareValues(sortVal(vals[i - 1], k), sortVal(vals[i], k), k.desc);
        if (d < 0) break;
        if (d > 0) { ok = false; break; }
      }
    }
    if (!ok) notes.push(unchanged ? '資料還沒有排序' : '排序結果不符合題目的條件（注意第一層、第二層的欄位與遞增／遞減）');
  }
  return { item, score: notes.length ? 0 : item.points, cells: [], notes };
}

function gradeFormat(item: PaperItem, fmt: Record<string, Fmt>): ItemResult {
  const cells = item.cells.map((a): CellResult => { const got = fmt[a] ?? 'general'; return { a, ok: got === item.want, got: FMT_LABEL[got], want: FMT_LABEL[item.want!], raw: FMT_LABEL[got], ref: FMT_LABEL[item.want!] }; });
  const n = cells.filter((c) => c.ok).length;
  return { item, score: Math.round((item.points * n) / cells.length), cells, notes: n === cells.length ? [] : ['有儲存格的格式不正確'] };
}

export function grade(b: BuiltPaper, user: Sheet, fmt: Record<string, Fmt> = b.fmt): ItemResult[] {
  return b.items.map((item) => {
    if (item.kind === 'sort') return gradeSort(item, user);
    if (item.kind === 'format') return gradeFormat(item, fmt);
    // 參考答案：在考生自己的工作表上，只把這一題換成參考公式來算
    const ref = user.clone();
    for (const [a, f] of Object.entries(item.refs)) ref.set(a, f);
    const notes = new Set<string>();
    const cells = item.cells.map((a): CellResult => {
      const raw = user.raw(a) ?? '';
      const got = user.value(a), want = ref.value(a);
      let ok = raw.startsWith('=') && same(got, want);
      if (!raw) { notes.add('有儲存格沒有作答'); ok = false; }
      else if (!raw.startsWith('=')) { notes.add('要用公式計算，直接輸入數值不給分'); ok = false; }
      else if (item.mustUse) {
        const used = [...functionsIn(raw), ...(raw.includes('&') ? ['&'] : [])];
        const miss = item.mustUse.filter((g) => !g.some((f) => used.includes(f)));
        if (miss.length) { notes.add(`這題要使用 ${miss.map((g) => g[0]).join('、')} 函數`); ok = false; }
      }
      if (raw.startsWith('=') && !ok && !notes.size) notes.add('計算結果不正確');
      return { a, ok, got, want, raw, ref: item.refs[a] };
    });
    const n = cells.filter((c) => c.ok).length;
    return { item, score: Math.round((item.points * n) / cells.length), cells, notes: [...notes] };
  });
}
