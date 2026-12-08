import { Rng } from '../../engine/core';
import { addr, functionsIn, isErr, parseAddr, rangeCells, Sheet, shiftFormula, type Fmt, type Value } from './sheet/engine';

/* =====================================================================
 * Excel 實作試題。題目資料每次依亂數產生，評分完全由程式進行：
 *   每一題的作答格必須是公式（直接輸入數字不給分），且算出的值要和參考公式一致。
 *   參考答案是把「參考公式」放進考生自己的工作表計算出來的，
 *   所以前一題算錯，後面的題目只要公式正確仍然給分，不會一錯錯到底。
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
  code: string;
  title: string;
  /** 這份試題考的函數與操作 */
  focus: string[];
  minutes: number;
  /** 試題說明（情境與資料來源） */
  intro: string;
  build: (seed: number) => BuiltPaper;
}

// ---------- 出題工具 ----------
class Builder {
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
  /** 一列標題 */
  head(row: number, startCol: number, labels: string[]) { labels.forEach((l, i) => this.put(addr(startCol + i, row - 1), l, { bold: true })); }
  /** 一題：range 是作答範圍，formula 是第一格的參考公式，其餘格依相對位置平移 */
  item(text: string, points: number, range: string | string[], formula: string, opt: { mustUse?: string[][]; fmt?: Fmt } = {}) {
    const cells = (Array.isArray(range) ? range : [range]).flatMap(rangeCells);
    const first = parseAddr(cells[0])!;
    const refs: Record<string, string> = {};
    for (const a of cells) { const p = parseAddr(a)!; refs[a] = shiftFormula(formula, p.c - first.c, p.r - first.r); this.answer.add(a); if (opt.fmt) this.fmt[a] = opt.fmt; }
    this.items.push({ no: this.items.length + 1, text, points, cells, refs, mustUse: opt.mustUse });
  }
  /** 一題裡有兩組不同公式的作答區（例如最高、最低） */
  itemMulti(text: string, points: number, parts: [string, string][], opt: { mustUse?: string[][]; fmt?: Fmt } = {}) {
    const refs: Record<string, string> = {};
    const cells: string[] = [];
    for (const [range, formula] of parts) {
      const cs = rangeCells(range);
      const first = parseAddr(cs[0])!;
      for (const a of cs) { const p = parseAddr(a)!; refs[a] = shiftFormula(formula, p.c - first.c, p.r - first.r); cells.push(a); this.answer.add(a); if (opt.fmt) this.fmt[a] = opt.fmt; }
    }
    this.items.push({ no: this.items.length + 1, text, points, cells, refs, mustUse: opt.mustUse });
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

const SURNAMES = ['陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾'];
const GIVEN = ['怡君', '家豪', '雅婷', '冠宇', '佩珊', '志明', '淑芬', '宗翰', '詩涵', '建宏', '欣怡', '俊傑', '靜宜', '承恩', '美玲', '柏翰'];
const people = (rng: Rng, n: number) => { const s = rng.sample(SURNAMES, n), g = rng.sample(GIVEN, n); return s.map((x, i) => x + g[i]); };

// ---------- EX-01 業績統計 ----------
const sales: Paper = {
  id: 'sales', code: 'EX-01', title: '業務業績統計表', minutes: 20,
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
  id: 'orders', code: 'EX-02', title: '訂單金額計算', minutes: 20,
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
  id: 'expenses', code: 'EX-03', title: '部門費用分類統計', minutes: 20,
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

export const PAPERS: Paper[] = [sales, orders, expenses];
export const paperOf = (id: string | undefined) => PAPERS.find((p) => p.id === id);

// ---------- 評分 ----------
export interface CellResult { a: string; ok: boolean; got: Value; want: Value; raw: string; ref: string }
export interface ItemResult { item: PaperItem; score: number; cells: CellResult[]; notes: string[] }

const same = (x: Value, y: Value) => {
  if (isErr(x) || isErr(y)) return isErr(x) && isErr(y) && x.code === y.code;
  if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y));
  if (typeof x === 'string' && typeof y === 'string') return x.trim() === y.trim();
  return x === y;
};

export function grade(b: BuiltPaper, user: Sheet): ItemResult[] {
  return b.items.map((item) => {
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
        const used = functionsIn(raw);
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
