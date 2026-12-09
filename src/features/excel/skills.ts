import { Rng } from '../../engine/core';
import { Builder, people, type BuiltPaper } from '../worksim/papers';
import { addr, type Fmt } from '../worksim/sheet/engine';

/* =====================================================================
 * Excel 技能練習：一個技能一個小題，資料每次依亂數產生，作答後馬上檢查。
 * 評分沿用工作實作的 grade()：公式算出的值要和參考公式一致，並要用到指定函數。
 * ===================================================================== */

export interface Skill {
  key: string;
  group: string;
  name: string;
  /** 清單上的一句話 */
  summary: string;
  /** 語法與說明 */
  syntax: [string, string][];
  /** 觀念說明 */
  explain: string;
  /** 卡關時的提示 */
  hint: string;
  build: (rng: Rng) => BuiltPaper;
}

export const SKILL_GROUPS: { key: string; name: string; icon: string }[] = [
  { key: 'basic', name: '基本計算', icon: 'xl-calc' },
  { key: 'ref', name: '儲存格參照', icon: 'xl-absref' },
  { key: 'if', name: '條件判斷', icon: 'xl-if' },
  { key: 'stat', name: '條件統計', icon: 'xl-countif' },
  { key: 'lookup', name: '查表', icon: 'xl-lookup' },
  { key: 'text', name: '文字處理', icon: 'xl-text' },
  { key: 'date', name: '日期與期限', icon: 'xl-date' },
  { key: 'rank', name: '排名與最大最小', icon: 'xl-rank' },
  { key: 'format', name: '格式與排序', icon: 'xl-format' },
];

const ITEMS = ['A4 影印紙', '原子筆', '資料夾', '便利貼', '碳粉匣', '白板筆', '釘書機', '牛皮紙袋', '透明膠帶', '標籤貼紙', '計算機', '收據簿'];
const DEPTS = ['業務部', '行政部', '倉儲部', '資訊部'];
const CITIES = ['台北', '台中', '高雄', '桃園'];

/** 一張「標題列＋資料列」的小表 */
function table(b: Builder, title: string, head: string[], rows: (string | number)[][], opt: { col?: number; row?: number; fmt?: Record<number, Fmt> } = {}) {
  const c0 = opt.col ?? 0, r0 = opt.row ?? 1;
  if (title) b.put(addr(c0, r0 - 1), title, { bold: true });
  head.forEach((h, j) => b.put(addr(c0 + j, r0), h, { bold: true }));
  rows.forEach((row, i) => row.forEach((v, j) => { if (v !== '') b.put(addr(c0 + j, r0 + 1 + i), v, { fmt: opt.fmt?.[j] }); }));
}
const pts = 100;

export const SKILLS: Skill[] = [
  // ---------------- 基本計算 ----------------
  {
    key: 'sum', group: 'basic', name: '加總與平均', summary: 'SUM、AVERAGE',
    syntax: [['=SUM(B3:D3)', '把範圍內的數字加起來'], ['=AVERAGE(B3:D3)', '平均（範圍內的文字和空白不算）']],
    explain: '範圍用「左上:右下」表示，B3:D3 是 B3、C3、D3 三格。寫好第一列的公式後，往下複製，列號會自動跟著變。',
    hint: '先在第一列寫好公式，再拖曳右下角的填滿控點，或選取整欄後按 Ctrl+D。',
    build(rng) {
      const b = new Builder(7, 10, [80, 64, 64, 64, 72, 72, 20]);
      const avg = rng.next() < 0.5;
      table(b, '各門市季度營收（萬元）', ['門市', '10 月', '11 月', '12 月', avg ? '月平均' : '季合計'], CITIES.map((c) => [c, rng.int(80, 400), rng.int(80, 400), rng.int(80, 400)]));
      b.item(avg ? '在 E3:E6 計算每家門市三個月的「月平均」。' : '在 E3:E6 計算每家門市三個月的「季合計」。', pts, 'E3:E6', avg ? '=AVERAGE(B3:D3)' : '=SUM(B3:D3)', { mustUse: [[avg ? 'AVERAGE' : 'SUM']], fmt: avg ? 'dec1' : 'int' });
      return b.build();
    },
  },
  {
    key: 'round', group: 'basic', name: '四捨五入與進位', summary: 'ROUND、ROUNDUP、ROUNDDOWN',
    syntax: [['=ROUND(數值, 0)', '四捨五入到整數；1 是小數 1 位'], ['=ROUNDUP(數值, 0)', '無條件進位'], ['=ROUNDDOWN(數值, 0)', '無條件捨去']],
    explain: '「顯示的小數位數」和「真正的值」不一樣：設定格式只改變看起來的樣子，加總時還是用原本的值。金額要真的捨入，必須用 ROUND。',
    hint: '把整個計算式放在 ROUND 的第一個參數，例如 =ROUND(B3*C3*0.85,0)。',
    build(rng) {
      const b = new Builder(6, 10, [96, 64, 56, 72, 84, 20]);
      const kind = rng.pick(['ROUND', 'ROUNDUP', 'ROUNDDOWN'] as const);
      const rate = rng.pick([0.85, 0.88, 0.9, 0.95]);
      const rows = rng.sample(ITEMS, 5).map((n) => [n, rng.pick([35, 48, 65, 128, 199, 245]), rng.int(3, 27)]);
      table(b, `訂購單（折扣 ${Math.round(rate * 100)} 折）`, ['品名', '單價', '數量', '', '折扣後金額'], rows);
      b.put('D2', '折扣', { bold: true }); b.put('D3', rate);
      const word = kind === 'ROUND' ? '四捨五入' : kind === 'ROUNDUP' ? '無條件進位' : '無條件捨去';
      b.item(`在 E3:E7 計算「折扣後金額」（單價 × 數量 × 折扣 D3），${word}到整數。`, pts, 'E3:E7', `=${kind}(B3*C3*$D$3,0)`, { mustUse: [[kind]], fmt: 'int' });
      return b.build();
    },
  },
  // ---------------- 儲存格參照 ----------------
  {
    key: 'absref', group: 'ref', name: '絕對參照 $', summary: '$B$9 複製時不會跑掉',
    syntax: [['B3', '相對參照：往下複製變 B4、B5…'], ['$B$9', '絕對參照：怎麼複製都固定指向 B9'], ['F4', '輸入公式時游標停在參照上按 F4，依序切換 $B$9 → B$9 → $B9 → B9']],
    explain: '算占比、乘匯率、乘稅率這類「每一列都要用到同一格」的公式，那一格要加 $ 鎖住，否則往下複製後會指到空白格，結果變成 0 或 #DIV/0!。',
    hint: '分母或匯率那一格要寫成 $B$9 這種形式（或在公式中點那一格後按 F4）。',
    build(rng) {
      const b = new Builder(5, 11, [84, 84, 84, 20, 20]);
      if (rng.next() < 0.5) {
        const rows = DEPTS.map((d) => [d, rng.int(12, 90) * 1000]);
        table(b, '各部門費用', ['部門', '費用', '占比'], rows, { fmt: { 1: 'int' } });
        b.put('A7', '合計', { bold: true }); b.put('B7', rows.reduce((s, r) => s + (r[1] as number), 0), { fmt: 'int' });
        b.item('在 C3:C6 計算各部門費用占合計（B7）的「占比」。只寫 C3 一個公式往下複製。', pts, 'C3:C6', '=B3/$B$7', { fmt: 'pct1', tip: '分母 B7 要鎖住成 $B$7，往下複製時才不會變成 B8、B9。' });
      } else {
        const rate = rng.pick([30.5, 31.2, 32.4, 29.8]);
        table(b, '美元報價換算', ['品名', '美元', '新台幣'], rng.sample(ITEMS, 5).map((n) => [n, rng.int(5, 400)]));
        b.put('A9', '匯率', { bold: true }); b.put('B9', rate);
        b.item('在 C3:C7 把美元換算成「新台幣」（美元 × 匯率 B9）。只寫 C3 一個公式往下複製。', pts, 'C3:C7', '=B3*$B$9', { fmt: 'dec1', tip: '匯率 B9 要鎖住成 $B$9。' });
      }
      return b.build();
    },
  },
  {
    key: 'mixref', group: 'ref', name: '混合參照', summary: '$A3、B$2 一個公式填滿整張表',
    syntax: [['$A3', '鎖欄不鎖列：往右複製一直是 A 欄，往下複製列號會變'], ['B$2', '鎖列不鎖欄：往下複製一直是第 2 列，往右複製欄會變']],
    explain: '交叉表（列是一種分類、欄是另一種分類）只要寫左上角一個公式，再往右、往下複製就能填滿。關鍵是：看左邊標題的那個參照鎖欄（$A3），看上方標題的那個參照鎖列（B$2）。',
    hint: '左邊的值寫 $A3，上面的值寫 B$2。',
    build(rng) {
      const b = new Builder(6, 9, [72, 72, 72, 72, 72, 20]);
      const qty = [rng.int(2, 6), rng.int(7, 12), rng.int(13, 20), rng.int(21, 30)];
      const prices = rng.sample([45, 60, 75, 90, 120, 150, 180], 4).sort((x, y) => x - y);
      b.put('A1', '數量 × 單價 速查表', { bold: true });
      b.put('A2', '數量＼單價', { bold: true });
      prices.forEach((p, j) => b.put(addr(1 + j, 1), p, { bold: true }));
      qty.forEach((q, i) => b.put(`A${i + 3}`, q, { bold: true }));
      b.item('在 B3:E6 計算「數量 × 單價」。只寫 B3 一個公式，往右、往下複製填滿整張表。', pts, 'B3:E6', '=$A3*B$2', { fmt: 'int', tip: '$A3 鎖住 A 欄（數量），B$2 鎖住第 2 列（單價）。' });
      return b.build();
    },
  },
  // ---------------- 條件判斷 ----------------
  {
    key: 'if', group: 'if', name: 'IF 判斷', summary: '條件成立顯示 A，否則顯示 B',
    syntax: [['=IF(條件, 成立時, 不成立時)', '例：=IF(B3>=60,"及格","不及格")'], ['比較符號', '= 等於、<> 不等於、>、<、>=、<=']],
    explain: '要顯示文字時，文字要用英文雙引號 "" 括起來；要顯示空白就寫 ""。條件裡比較的對象如果在別的儲存格（例如門檻值），記得加 $ 鎖住。',
    hint: '先想清楚條件（例如 B3<C3），成立時與不成立時各要顯示什麼。',
    build(rng) {
      const b = new Builder(5, 10, [96, 72, 72, 84, 20]);
      const rows = rng.sample(ITEMS, 6).map((n) => { const safe = rng.int(10, 50); return [n, rng.int(0, 80), safe]; });
      if (!rows.some((r) => (r[1] as number) < (r[2] as number)) || rows.every((r) => (r[1] as number) < (r[2] as number))) rows[0][1] = (rows[0][2] as number) - 3;
      table(b, '庫存檢查', ['品名', '庫存', '安全庫存', '處理'], rows);
      b.item('在 D3:D8 判斷：庫存低於安全庫存時顯示「補貨」，否則顯示空白（""）。', pts, 'D3:D8', '=IF(B3<C3,"補貨","")', { mustUse: [['IF']] });
      return b.build();
    },
  },
  {
    key: 'ifs', group: 'if', name: '多層條件', summary: 'IF 包 IF、IFS 分等級',
    syntax: [['=IF(B3>=90,"優",IF(B3>=80,"甲","乙"))', 'IF 裡面再放 IF'], ['=IFS(B3>=90,"優",B3>=80,"甲",TRUE,"乙")', 'IFS：依序判斷，最後用 TRUE 接住其他情況']],
    explain: '多層條件要從最嚴格（最高分）開始判斷。如果從低分開始寫 B3>=60，90 分也會符合，就永遠判斷不到「優」。',
    hint: '從最高等級開始寫：先判斷 >=90，再判斷 >=80…',
    build(rng) {
      const b = new Builder(4, 10, [84, 64, 64, 20]);
      const sc = Array.from({ length: 6 }, () => rng.int(55, 99));
      sc[0] = rng.int(90, 99); sc[1] = rng.int(80, 89); sc[2] = rng.int(55, 79);
      table(b, '考核等第（90 以上「優」、80～89「甲」、其他「乙」）', ['姓名', '分數', '等第'], people(rng, 6).map((n, i) => [n, sc[i]]));
      b.item('在 C3:C8 依分數判斷「等第」：90 分以上「優」，80～89 分「甲」，其他「乙」。', pts, 'C3:C8', '=IF(B3>=90,"優",IF(B3>=80,"甲","乙"))', { mustUse: [['IF', 'IFS']] });
      return b.build();
    },
  },
  {
    key: 'andor', group: 'if', name: 'AND 與 OR', summary: '兩個條件都要成立／成立一個就好',
    syntax: [['=AND(條件1, 條件2)', '全部成立才是 TRUE'], ['=OR(條件1, 條件2)', '任一個成立就是 TRUE'], ['=IF(AND(B3>=20,C3>=80),"發放","")', '和 IF 搭配使用']],
    explain: 'AND、OR 本身只會得到 TRUE 或 FALSE，通常放在 IF 的第一個參數裡，決定要顯示什麼。',
    hint: '把兩個條件都寫進 AND(…)，再把 AND 放進 IF 的條件位置。',
    build(rng) {
      const b = new Builder(5, 10, [84, 72, 72, 84, 20]);
      const rows = people(rng, 6).map((n) => [n, rng.int(16, 23), rng.int(60, 99)]);
      rows[0][1] = 22; rows[0][2] = 92; rows[1][1] = 18; rows[1][2] = 95;
      table(b, '全勤獎金（出勤 20 天以上且績效 80 分以上）', ['姓名', '出勤天數', '績效', '獎金'], rows);
      b.item('在 D3:D8 判斷：出勤天數 20 天以上「而且」績效 80 分以上，顯示 2000，否則顯示 0。', pts, 'D3:D8', '=IF(AND(B3>=20,C3>=80),2000,0)', { mustUse: [['AND', 'IFS', 'IF']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------------- 條件統計 ----------------
  {
    key: 'countif', group: 'stat', name: 'COUNTIF 計數', summary: '符合條件的有幾筆',
    syntax: [['=COUNTIF(B3:B14,"業務部")', '等於某個文字'], ['=COUNTIF(C3:C14,">=1000")', '數字條件要加引號'], ['=COUNTIF(B3:B14,E3)', '條件放在儲存格裡']],
    explain: '條件範圍要用絕對參照（$B$3:$B$14），往下複製時才不會位移。條件寫在儲存格裡，比直接打在公式裡好維護。',
    hint: '=COUNTIF($B$3:$B$14,E3)，範圍鎖住、條件指向左邊的部門名稱。',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 72, 64, 20]);
      const rows = Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]);
      table(b, '費用報支', ['日期', '部門', '金額'], rows, { fmt: { 2: 'int' } });
      b.put('E2', '部門', { bold: true }); b.put('F2', '筆數', { bold: true });
      DEPTS.forEach((d, i) => b.put(`E${i + 3}`, d));
      b.item('在 F3:F6 計算各部門的報支「筆數」。', pts, 'F3:F6', '=COUNTIF($B$3:$B$14,E3)', { mustUse: [['COUNTIF', 'COUNTIFS']] });
      return b.build();
    },
  },
  {
    key: 'sumif', group: 'stat', name: 'SUMIF 條件加總', summary: '符合條件的金額加起來',
    syntax: [['=SUMIF(條件範圍, 條件, 加總範圍)', '例：=SUMIF($B$3:$B$14,E3,$C$3:$C$14)']],
    explain: 'SUMIF 的參數順序是「先條件、後加總」；SUMIFS 則是「加總範圍放最前面」，兩個很容易搞混。',
    hint: '條件範圍是部門欄，加總範圍是金額欄，兩個都要鎖住。',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 72, 84, 20]);
      const rows = Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]);
      table(b, '費用報支', ['日期', '部門', '金額'], rows, { fmt: { 2: 'int' } });
      b.put('E2', '部門', { bold: true }); b.put('F2', '金額合計', { bold: true });
      DEPTS.forEach((d, i) => b.put(`E${i + 3}`, d));
      b.item('在 F3:F6 計算各部門的「金額合計」。', pts, 'F3:F6', '=SUMIF($B$3:$B$14,E3,$C$3:$C$14)', { mustUse: [['SUMIF', 'SUMIFS']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'sumifs', group: 'stat', name: '多條件統計', summary: 'SUMIFS、COUNTIFS',
    syntax: [['=SUMIFS(加總範圍, 條件範圍1, 條件1, 條件範圍2, 條件2)', '所有條件都符合才加'], ['=COUNTIFS(條件範圍1, 條件1, 條件範圍2, 條件2)', '所有條件都符合才算']],
    explain: '條件要跟儲存格比大小時，用 & 把比較符號和儲存格接起來：">="&F2。寫成 ">=F2" 會被當成文字 F2。',
    hint: '部門條件指向 E 欄，金額條件寫成 ">="&$F$1。',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 72, 84, 20]);
      const big = rng.pick([1000, 1500, 2000]);
      const rows = Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]);
      table(b, '費用報支', ['日期', '部門', '金額'], rows, { fmt: { 2: 'int' } });
      b.put('E1', '大額門檻', { bold: true }); b.put('F1', big, { fmt: 'int' });
      b.put('E2', '部門', { bold: true }); b.put('F2', '大額筆數', { bold: true });
      DEPTS.forEach((d, i) => b.put(`E${i + 3}`, d));
      b.item('在 F3:F6 計算各部門金額「大於或等於大額門檻（F1）」的筆數。', pts, 'F3:F6', '=COUNTIFS($B$3:$B$14,E3,$C$3:$C$14,">="&$F$1)', { mustUse: [['COUNTIFS', 'SUMPRODUCT']] });
      return b.build();
    },
  },
  // ---------------- 查表 ----------------
  {
    key: 'vlookup', group: 'lookup', name: 'VLOOKUP 查表', summary: '用代號查出名稱、價格',
    syntax: [['=VLOOKUP(查找值, 表格範圍, 第幾欄, FALSE)', 'FALSE 是完全符合，一般查代號都用 FALSE']],
    explain: 'VLOOKUP 只能在表格的「第一欄」找，再往右取第幾欄的值。表格範圍要鎖住（$），第四個參數忘了寫 FALSE，會用近似比對，可能查到錯的資料。',
    hint: '=VLOOKUP(A3,$F$3:$H$8,3,FALSE)，第幾欄是從表格範圍的第一欄開始數。',
    build(rng) {
      const b = new Builder(8, 12, [64, 96, 64, 20, 20, 64, 96, 64]);
      const codes = rng.sample(Array.from({ length: 40 }, (_, i) => 10 + i), 6).sort((x, y) => x - y);
      const prods = rng.sample(ITEMS, 6).map((n, i) => ({ code: `P${codes[i]}`, n, p: rng.pick([25, 35, 48, 60, 85, 120, 180, 250]) }));
      table(b, '價目表', ['品號', '品名', '單價'], prods.map((x) => [x.code, x.n, x.p]), { col: 5 });
      const picks = Array.from({ length: 6 }, () => rng.pick(prods));
      const want = rng.next() < 0.5 ? 'name' : 'price';
      table(b, '訂單', ['品號', want === 'name' ? '品名' : '', want === 'price' ? '單價' : ''], picks.map((x) => [x.code]));
      if (want === 'name') b.item('在 B3:B8 用右邊的價目表查出「品名」。', pts, 'B3:B8', '=VLOOKUP(A3,$F$3:$H$8,2,FALSE)', { mustUse: [['VLOOKUP', 'XLOOKUP', 'INDEX']] });
      else b.item('在 C3:C8 用右邊的價目表查出「單價」。', pts, 'C3:C8', '=VLOOKUP(A3,$F$3:$H$8,3,FALSE)', { mustUse: [['VLOOKUP', 'XLOOKUP', 'INDEX']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'vrange', group: 'lookup', name: '級距查表', summary: 'VLOOKUP 近似比對查等級、運費',
    syntax: [['=VLOOKUP(金額, 級距表, 2, TRUE)', 'TRUE（或省略）是近似比對：找「小於等於」查找值的最後一級']],
    explain: '級距表的第一欄放每一級的「下限」，而且必須由小到大排序。例如 0、1000、3000，金額 2500 會落在 1000 這一級。',
    hint: '第四個參數用 TRUE；級距表的第一欄是下限。',
    build(rng) {
      const b = new Builder(8, 12, [72, 72, 64, 20, 20, 72, 64, 20]);
      const tiers = [[0, rng.pick([100, 120, 150])], [1000, rng.pick([60, 80])], [3000, rng.pick([30, 40])], [5000, 0]];
      table(b, '運費級距', ['金額下限', '運費'], tiers, { col: 5, fmt: { 0: 'int', 1: 'int' } });
      const amts = [rng.int(1, 9) * 100, rng.int(11, 29) * 100, rng.int(31, 49) * 100, rng.int(51, 90) * 100, rng.int(1, 89) * 100, rng.int(1, 89) * 100];
      table(b, '訂單運費', ['訂單', '金額', '運費'], amts.map((a, i) => [`#${101 + i}`, a]), { fmt: { 1: 'int' } });
      b.item('在 C3:C8 依訂單金額，用右邊的運費級距查出「運費」。', pts, 'C3:C8', '=VLOOKUP(B3,$F$3:$G$6,2,TRUE)', { mustUse: [['VLOOKUP', 'LOOKUP', 'XLOOKUP', 'INDEX']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'xlookup', group: 'lookup', name: 'XLOOKUP', summary: '新版查表，找不到時可自訂顯示',
    syntax: [['=XLOOKUP(查找值, 查找範圍, 傳回範圍, "找不到時")', '查找範圍和傳回範圍各選一欄，不必數第幾欄']],
    explain: 'XLOOKUP 不受「只能找第一欄」的限制，傳回的欄位在左邊也可以；第四個參數直接處理找不到的情況，不必再包 IFERROR。Excel 2021、Microsoft 365 以後才有。',
    hint: '=XLOOKUP(A3,$F$3:$F$8,$G$3:$G$8,"查無")',
    build(rng) {
      const b = new Builder(8, 12, [72, 84, 20, 20, 20, 72, 84, 20]);
      const ids0 = rng.sample(Array.from({ length: 40 }, (_, i) => 101 + i), 6).sort((x, y) => x - y);
      const staff = people(rng, 6).map((n, i) => ({ id: `E${ids0[i]}`, n }));
      table(b, '員工名冊', ['員編', '姓名'], staff.map((s) => [s.id, s.n]), { col: 5 });
      const ids = [...rng.sample(staff, 5).map((s) => s.id), 'E999'];
      table(b, '刷卡紀錄', ['員編', '姓名'], rng.shuffle(ids).map((id) => [id]));
      b.item('在 B3:B8 用員工名冊查出「姓名」；名冊中找不到的員編顯示「查無」。', pts, 'B3:B8', '=XLOOKUP(A3,$F$3:$F$8,$G$3:$G$8,"查無")', { mustUse: [['XLOOKUP', 'VLOOKUP', 'INDEX', 'IFERROR', 'IFNA']] });
      return b.build();
    },
  },
  {
    key: 'indexmatch', group: 'lookup', name: 'INDEX + MATCH', summary: '往左查、舊版 Excel 也能用',
    syntax: [['=MATCH(查找值, 範圍, 0)', '找出在第幾個位置'], ['=INDEX(範圍, 第幾個)', '取出範圍中第幾個值'], ['=INDEX($F$3:$F$8, MATCH(A3,$G$3:$G$8,0))', '組合起來：在 G 欄找，傳回同一列 F 欄的值']],
    explain: 'VLOOKUP 無法往左查，INDEX + MATCH 可以。MATCH 的第三個參數 0 表示完全符合。',
    hint: '先用 MATCH 在姓名欄找出位置，再用 INDEX 從員編欄取出那個位置的值。',
    build(rng) {
      const b = new Builder(8, 12, [84, 72, 20, 20, 20, 72, 84, 20]);
      const ids0 = rng.sample(Array.from({ length: 40 }, (_, i) => 201 + i), 6).sort((x, y) => x - y);
      const staff = people(rng, 6).map((n, i) => ({ id: `E${ids0[i]}`, n }));
      table(b, '員工名冊', ['員編', '姓名'], staff.map((s) => [s.id, s.n]), { col: 5 });
      table(b, '請假單', ['姓名', '員編'], rng.sample(staff, 6).map((s) => [s.n]));
      b.item('在 B3:B8 依姓名查出「員編」（員編在名冊姓名的左邊，VLOOKUP 查不到）。', pts, 'B3:B8', '=INDEX($F$3:$F$8,MATCH(A3,$G$3:$G$8,0))', { mustUse: [['INDEX', 'XLOOKUP', 'LOOKUP'], ['MATCH', 'XLOOKUP', 'LOOKUP']] });
      return b.build();
    },
  },
  // ---------------- 文字處理 ----------------
  {
    key: 'extract', group: 'text', name: '擷取文字', summary: 'LEFT、MID、RIGHT、FIND',
    syntax: [['=LEFT(A3,2)', '左邊 2 個字'], ['=MID(A3,4,4)', '從第 4 個字開始取 4 個字'], ['=RIGHT(A3,3)', '右邊 3 個字'], ['=FIND("-",A3)', '「-」在第幾個字']],
    explain: '代碼長度固定時，直接用 LEFT、MID、RIGHT；長度不固定時，先用 FIND 找出分隔符號的位置，再決定要取幾個字。',
    hint: '先數清楚：要的那一段從第幾個字開始、有幾個字。',
    build(rng) {
      const b = new Builder(6, 10, [120, 72, 72, 72, 20, 20]);
      const codes = Array.from({ length: 6 }, () => `${rng.pick(['TP', 'TC', 'KH', 'TY'])}-${rng.int(2015, 2025)}-${String(rng.int(1, 999)).padStart(3, '0')}`);
      const part = rng.pick(['left', 'mid', 'right'] as const);
      table(b, '員工代碼（地區-到職年-序號）', ['員工代碼', part === 'left' ? '地區' : part === 'mid' ? '到職年' : '序號'], codes.map((c) => [c]));
      if (part === 'left') b.item('在 B3:B8 取出「地區」代碼（前 2 個字）。', pts, 'B3:B8', '=LEFT(A3,2)', { mustUse: [['LEFT', 'MID']] });
      else if (part === 'mid') b.item('在 B3:B8 取出「到職年」（第 4 個字開始的 4 個字）。', pts, 'B3:B8', '=MID(A3,4,4)', { mustUse: [['MID']] });
      else b.item('在 B3:B8 取出「序號」（最後 3 個字，開頭的 0 要保留）。', pts, 'B3:B8', '=RIGHT(A3,3)', { mustUse: [['RIGHT', 'MID']] });
      return b.build();
    },
  },
  {
    key: 'tidy', group: 'text', name: '整理與組合文字', summary: 'TRIM、SUBSTITUTE、&',
    syntax: [['=TRIM(A3)', '去掉前後多餘的空白'], ['=SUBSTITUTE(A3,"-","")', '把「-」換成空的（刪掉）'], ['=A3&"@abc.com"', '用 & 把文字接起來']],
    explain: '從別的系統匯出的資料常有看不見的空白，會讓 VLOOKUP、COUNTIF 對不到資料。電話、統編這類代碼整理完要維持文字，不要轉成數值，否則開頭的 0 會不見。',
    hint: '一次只處理一件事；需要取代兩種符號時，SUBSTITUTE 可以包兩層。',
    build(rng) {
      const b = new Builder(5, 10, [130, 120, 20, 20, 20]);
      const kind = rng.pick(['trim', 'phone', 'mail'] as const);
      if (kind === 'trim') {
        table(b, '匯出的姓名', ['原始姓名', '整理後'], people(rng, 6).map((n) => [`${rng.pick(['', ' ', '  '])}${n}${rng.pick([' ', '  ', ''])}`]));
        b.item('在 B3:B8 去掉姓名前後多餘的空白。', pts, 'B3:B8', '=TRIM(A3)', { mustUse: [['TRIM']] });
      } else if (kind === 'phone') {
        table(b, '電話整理', ['原始電話', '整理後'], Array.from({ length: 6 }, () => { const p = `09${rng.int(10, 99)}${String(rng.int(0, 999999)).padStart(6, '0')}`; return [`${p.slice(0, 4)}-${p.slice(4, 7)}-${p.slice(7)}`]; }));
        b.item('在 B3:B8 把電話中的「-」全部刪掉（結果要是文字，開頭的 0 要保留）。', pts, 'B3:B8', '=SUBSTITUTE(A3,"-","")', { mustUse: [['SUBSTITUTE']] });
      } else {
        const acc = rng.sample(['amy', 'ben', 'cindy', 'david', 'emma', 'frank', 'grace', 'henry'], 6);
        table(b, '公司信箱', ['帳號', '電子郵件'], acc.map((a) => [a]));
        b.put('A10', '網域', { bold: true }); b.put('B10', '@abc.com.tw');
        b.item('在 B3:B8 用帳號接上網域（B10）組出電子郵件，例如 amy@abc.com.tw。', pts, 'B3:B8', '=A3&$B$10', { mustUse: [['&', 'CONCATENATE', 'CONCAT', 'TEXTJOIN']] });
      }
      return b.build();
    },
  },
  // ---------------- 日期 ----------------
  {
    key: 'dates', group: 'date', name: '到期日與年資', summary: 'EDATE、DATEDIF、日期相減',
    syntax: [['=EDATE(開始日, 月數)', '幾個月後的同一天'], ['=結束日-開始日', '相差幾天'], ['=DATEDIF(開始日, 結束日, "Y")', '滿幾年；"M" 滿幾個月']],
    explain: 'Excel 的日期其實是數字（從 1900/1/1 起算第幾天），所以可以相減。加幾個月要用 EDATE，不要用「× 30 天」，每個月天數不同。',
    hint: '到期日：=EDATE(B3,C3)；年資：=DATEDIF(B3,$E$1,"Y")。',
    build(rng) {
      const b = new Builder(6, 10, [84, 92, 64, 92, 72, 92]);
      const kind = rng.pick(['edate', 'datedif', 'days'] as const);
      const names = people(rng, 6);
      if (kind === 'edate') {
        table(b, '試用期', ['姓名', '到職日', '試用(月)', '試用期滿'], names.map((n) => [n, `2026/${rng.int(1, 11)}/${rng.int(1, 28)}`, rng.pick([3, 3, 6])]), { fmt: { 1: 'date' } });
        b.item('在 D3:D8 計算「試用期滿」日期：到職日加上試用月數。', pts, 'D3:D8', '=EDATE(B3,C3)', { mustUse: [['EDATE', 'DATE']], fmt: 'date' });
      } else if (kind === 'datedif') {
        table(b, '年資', ['姓名', '到職日', '年資(年)'], names.map((n) => [n, `${rng.int(2008, 2025)}/${rng.int(1, 12)}/${rng.int(1, 28)}`]), { fmt: { 1: 'date' } });
        b.put('E1', '基準日', { bold: true }); b.put('F1', '2026/12/31', { fmt: 'date' });
        b.item('在 C3:C8 計算到基準日（F1）為止的「年資」（滿幾年）。', pts, 'C3:C8', '=DATEDIF(B3,$F$1,"Y")', { mustUse: [['DATEDIF', 'YEARFRAC', 'YEAR']] });
      } else {
        table(b, '請款追蹤', ['廠商', '發票日', '付款日', '經過天數'], names.map((n) => { const m = rng.int(1, 10), d = rng.int(1, 28); return [`${n.slice(0, 1)}記商行`, `2026/${m}/${d}`, `2026/${m + rng.int(0, 2)}/${rng.int(1, 28)}`]; }), { fmt: { 1: 'date', 2: 'date' } });
        b.item('在 D3:D8 計算從發票日到付款日「經過幾天」。', pts, 'D3:D8', '=C3-B3');
      }
      return b.build();
    },
  },
  {
    key: 'workday', group: 'date', name: '工作天', summary: 'NETWORKDAYS、WORKDAY',
    syntax: [['=NETWORKDAYS(開始日, 結束日, 假日)', '兩個日期之間有幾個工作天（含頭尾）'], ['=WORKDAY(開始日, 天數, 假日)', '往後數幾個工作天是哪一天；負數往前']],
    explain: '兩個函數都自動跳過週六、週日；第三個參數放國定假日清單，就會一併跳過。排出貨日、算處理天數都會用到。',
    hint: '假日清單的範圍要鎖住：$F$3:$F$5。',
    build(rng) {
      const b = new Builder(7, 10, [72, 92, 92, 84, 20, 92, 20]);
      const hol = ['2026/12/25', '2027/1/1', '2027/1/2'];
      table(b, '國定假日', ['日期'], hol.map((h) => [h]), { col: 5, fmt: { 0: 'date' } });
      const kind = rng.next() < 0.5 ? 'net' : 'wd';
      if (kind === 'net') {
        table(b, '案件處理天數', ['案件', '收件日', '結案日', '工作天數'], Array.from({ length: 5 }, (_, i) => [`#${301 + i}`, `2026/12/${rng.int(1, 18)}`, `2027/1/${rng.int(5, 20)}`]), { fmt: { 1: 'date', 2: 'date' } });
        b.item('在 D3:D7 計算每件案子從收件日到結案日的「工作天數」（扣掉週末與右邊的國定假日）。', pts, 'D3:D7', '=NETWORKDAYS(B3,C3,$F$3:$F$5)', { mustUse: [['NETWORKDAYS', 'NETWORKDAYS.INTL']] });
      } else {
        table(b, '出貨排程', ['訂單', '下單日', '備貨(工作天)', '出貨日'], Array.from({ length: 5 }, (_, i) => [`#${401 + i}`, `2026/12/${rng.int(15, 30)}`, rng.int(2, 7)]), { fmt: { 1: 'date' } });
        b.item('在 D3:D7 排出「出貨日」：下單日往後數備貨所需的工作天（跳過週末與右邊的國定假日）。', pts, 'D3:D7', '=WORKDAY(B3,C3,$F$3:$F$5)', { mustUse: [['WORKDAY', 'WORKDAY.INTL']], fmt: 'date' });
      }
      return b.build();
    },
  },
  // ---------------- 排名與最大最小 ----------------
  {
    key: 'rank', group: 'rank', name: '排名', summary: 'RANK：第幾名',
    syntax: [['=RANK(數值, 範圍)', '由大到小排第幾名（最大是第 1 名）'], ['=RANK(數值, 範圍, 1)', '由小到大（例如花費最少是第 1 名）']],
    explain: '範圍一定要鎖住（$C$3:$C$10），否則往下複製時，比較的範圍會越來越小，排名就錯了。',
    hint: '=RANK(C3,$C$3:$C$10)',
    build(rng) {
      const b = new Builder(4, 12, [84, 72, 64, 20]);
      const v = rng.sample(Array.from({ length: 90 }, (_, i) => (i + 10) * 10), 8);
      table(b, '業績排名', ['業務員', '業績', '名次'], people(rng, 8).map((n, i) => [n, v[i]]), { fmt: { 1: 'int' } });
      b.item('在 C3:C10 依業績由高到低排出「名次」。', pts, 'C3:C10', '=RANK(B3,$B$3:$B$10)', { mustUse: [['RANK', 'RANK.EQ']] });
      return b.build();
    },
  },
  {
    key: 'maxifs', group: 'rank', name: '條件下的最大最小', summary: 'MAXIFS、MINIFS',
    syntax: [['=MAX(範圍)、=MIN(範圍)', '整個範圍的最大、最小'], ['=MAXIFS(範圍, 條件範圍, 條件)', '符合條件的最大值；MINIFS 是最小值']],
    explain: 'MAXIFS、MINIFS 是 Excel 2019 以後的函數，用法和 SUMIFS 一樣：要找的範圍放第一個，後面接條件。',
    hint: '=MAXIFS($C$3:$C$14,$B$3:$B$14,E3)',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 72, 84, 20]);
      const mx = rng.next() < 0.5;
      const rows = Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]);
      DEPTS.forEach((d, i) => { rows[i][1] = d; });
      table(b, '費用報支', ['日期', '部門', '金額'], rows, { fmt: { 2: 'int' } });
      b.put('E2', '部門', { bold: true }); b.put('F2', mx ? '最高一筆' : '最低一筆', { bold: true });
      DEPTS.forEach((d, i) => b.put(`E${i + 3}`, d));
      b.item(`在 F3:F6 找出各部門金額${mx ? '最高' : '最低'}的一筆。`, pts, 'F3:F6', mx ? '=MAXIFS($C$3:$C$14,$B$3:$B$14,E3)' : '=MINIFS($C$3:$C$14,$B$3:$B$14,E3)', { mustUse: [[mx ? 'MAXIFS' : 'MINIFS', 'AGGREGATE']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------------- 格式與排序 ----------------
  {
    key: 'numfmt', group: 'format', name: '數值格式', summary: '千分位、百分比、日期',
    syntax: [['工具列「數值格式」', '選取範圍後選擇格式'], ['Ctrl+1', '開啟「儲存格格式」對話框']],
    explain: '格式只改變顯示的樣子，不會改變值：0.256 設成百分比顯示 25.6%，拿去計算時還是 0.256。金額用千分位、比例用百分比，報表會好讀很多。',
    hint: '先選取整個範圍，再到上方工具列的「數值格式」選擇。',
    build(rng) {
      const b = new Builder(5, 10, [84, 96, 84, 20, 20]);
      const rows = DEPTS.map((d) => [d, rng.int(120, 9800) * 100, Math.round(rng.next() * 1000) / 1000]);
      table(b, '部門預算', ['部門', '預算', '執行率'], rows);
      b.formatItem('把預算 B3:B6 設為「數值（千分位、0 位小數）」。', 50, ['B3:B6'], 'int');
      b.formatItem('把執行率 C3:C6 設為「百分比（1 位小數）」。', 50, ['C3:C6'], 'pct1');
      return b.build();
    },
  },
  {
    key: 'sort', group: 'format', name: '排序', summary: '依一欄或兩欄排序，資料不錯位',
    syntax: [['工具列「遞增／遞減排序」', '依目前那一欄排序整張表'], ['「自訂排序…」', '可設定第二層排序']],
    explain: '排序前要選取整張表（或只點表格裡的一格，讓程式自動抓範圍）。如果只選一欄排序，其他欄不會跟著移動，資料就全部錯位了。',
    hint: '點表格中任何一格，再用「自訂排序…」。',
    build(rng) {
      const b = new Builder(5, 12, [84, 72, 72, 20, 20]);
      const v = rng.sample(Array.from({ length: 90 }, (_, i) => (i + 10) * 10), 8);
      const rows = people(rng, 8).map((n, i) => [n, rng.pick(DEPTS), v[i]]);
      rows.forEach((r, i) => { b.data(`A${i + 3}`, r[0]); b.data(`B${i + 3}`, r[1]); b.data(`C${i + 3}`, r[2]); });
      b.put('A1', '業績表', { bold: true });
      ['姓名', '部門', '業績'].forEach((h, j) => b.put(addr(j, 1), h, { bold: true }));
      b.sortItem('把 A2:C10 依「業績」由大到小排序（第一列是標題）。', pts, 'A3:C10', [{ c: 2, desc: true }]);
      return b.build();
    },
  },

  // =================== 第二批：補齊教學書常見題型 ===================
  // ---------- 基本計算 ----------
  {
    key: 'arith', group: 'basic', name: '四則運算', summary: '+ − × ÷、括號、百分比',
    syntax: [['=B3*C3', '乘'], ['=(B3-C3)/C3', '先算括號'], ['=B3*5%', '可以直接寫百分比']],
    explain: '公式一定以 = 開頭。乘號是 *、除號是 /，運算順序和數學一樣：先乘除後加減，括號優先。',
    hint: '先把題目要算的式子用文字列出來，再換成儲存格位置。',
    build(rng) {
      const b = new Builder(6, 10, [96, 64, 56, 84, 84, 20]);
      const kind = rng.pick(['subtotal', 'tax', 'net'] as const);
      const rows = rng.sample(ITEMS, 6).map((n) => [n, rng.pick([12, 25, 35, 48, 65, 128, 199]), rng.int(2, 40)]);
      if (kind === 'subtotal') {
        table(b, '採購明細', ['品名', '單價', '數量', '小計'], rows);
        b.item('在 D3:D8 計算「小計」（單價 × 數量）。', pts, 'D3:D8', '=B3*C3', { fmt: 'int' });
      } else if (kind === 'tax') {
        table(b, '報價（含稅 5%）', ['品名', '單價', '數量', '含稅金額'], rows);
        b.item('在 D3:D8 計算「含稅金額」：單價 × 數量 × 1.05，四捨五入到整數。', pts, 'D3:D8', '=ROUND(B3*C3*1.05,0)', { mustUse: [['ROUND']], fmt: 'int' });
      } else {
        table(b, '出貨扣除退貨', ['品名', '出貨', '退貨', '實際銷量'], rows.map((r) => [r[0], (r[2] as number) + rng.int(10, 60), r[2]]));
        b.item('在 D3:D8 計算「實際銷量」（出貨減退貨）。', pts, 'D3:D8', '=B3-C3');
      }
      return b.build();
    },
  },
  {
    key: 'count', group: 'basic', name: '計算個數', summary: 'COUNT、COUNTA、COUNTBLANK',
    syntax: [['=COUNT(範圍)', '有幾格是「數字」'], ['=COUNTA(範圍)', '有幾格「不是空白」（文字也算）'], ['=COUNTBLANK(範圍)', '有幾格是空白']],
    explain: '名單總人數用 COUNTA 數姓名；已繳費人數用 COUNT 數金額欄；還沒繳的用 COUNTBLANK。三個常一起用來追蹤進度。',
    hint: '想清楚要數的是「數字」、「有東西」還是「空白」。',
    build(rng) {
      const b = new Builder(6, 16, [84, 84, 20, 96, 64, 20]);
      const rows = people(rng, 10).map((n) => [n, rng.next() < 0.6 ? rng.pick([300, 500, 800]) : '']);
      if (!rows.some((r) => r[1] === '')) rows[0][1] = '';
      if (rows.every((r) => r[1] === '')) rows[1][1] = 500;
      table(b, '聚餐費收款', ['姓名', '已繳金額'], rows, { fmt: { 1: 'int' } });
      b.put('D2', '統計', { bold: true }); b.put('D3', '總人數', { bold: true }); b.put('D4', '已繳人數', { bold: true }); b.put('D5', '未繳人數', { bold: true });
      b.itemMulti('在 E3 計算「總人數」，E4 計算「已繳人數」，E5 計算「未繳人數」。', pts, [['E3', '=COUNTA(A3:A12)'], ['E4', '=COUNT(B3:B12)'], ['E5', '=COUNTBLANK(B3:B12)']], { mustUse: [['COUNTA', 'COUNT', 'COUNTBLANK', 'COUNTIF']] });
      return b.build();
    },
  },
  {
    key: 'maxmin', group: 'basic', name: '最大、最小與差距', summary: 'MAX、MIN',
    syntax: [['=MAX(範圍)', '最大值'], ['=MIN(範圍)', '最小值'], ['=MAX(…)-MIN(…)', '最大和最小差多少']],
    explain: '比價、看業績高低常用。MAX、MIN 會略過空白和文字，只看數字。',
    hint: '每一列各自找最大最小，範圍是同一列的三家報價。',
    build(rng) {
      const b = new Builder(7, 10, [96, 64, 64, 64, 72, 72, 20]);
      const kind = rng.pick(['max', 'min', 'gap'] as const);
      const rows = rng.sample(ITEMS, 6).map((n) => { const base = rng.pick([30, 60, 120, 250]); return [n, base + rng.int(-10, 10), base + rng.int(-10, 10), base + rng.int(-10, 10)]; });
      table(b, '三家廠商報價', ['品名', '甲廠', '乙廠', '丙廠', kind === 'max' ? '最高價' : kind === 'min' ? '最低價' : '價差'], rows);
      if (kind === 'max') b.item('在 E3:E8 找出每項商品三家報價中的「最高價」。', pts, 'E3:E8', '=MAX(B3:D3)', { mustUse: [['MAX', 'LARGE']] });
      else if (kind === 'min') b.item('在 E3:E8 找出每項商品三家報價中的「最低價」。', pts, 'E3:E8', '=MIN(B3:D3)', { mustUse: [['MIN', 'SMALL']] });
      else b.item('在 E3:E8 計算每項商品的「價差」（最高價減最低價）。', pts, 'E3:E8', '=MAX(B3:D3)-MIN(B3:D3)', { mustUse: [['MAX', 'LARGE'], ['MIN', 'SMALL']] });
      return b.build();
    },
  },
  {
    key: 'pct', group: 'basic', name: '百分比與成長率', summary: '達成率、成長率、占比',
    syntax: [['=C3/B3', '達成率＝實際 ÷ 目標'], ['=(C3-B3)/B3', '成長率＝（今年 − 去年）÷ 去年']],
    explain: '算出來是小數（0.85），設成百分比格式就顯示 85%。成長率的分母是「比較的基準」（去年、上個月），括號不能漏。',
    hint: '儲存格已經設好百分比格式，公式只要算出小數就好。',
    build(rng) {
      const b = new Builder(5, 10, [84, 72, 72, 84, 20]);
      const kind = rng.pick(['rate', 'growth'] as const);
      if (kind === 'rate') {
        table(b, '業績達成', ['業務員', '目標', '實際', '達成率'], people(rng, 6).map((n) => { const t = rng.int(20, 80) * 10; return [n, t, Math.round(t * (0.6 + rng.next() * 0.7))]; }), { fmt: { 1: 'int', 2: 'int' } });
        b.item('在 D3:D8 計算「達成率」（實際 ÷ 目標）。', pts, 'D3:D8', '=C3/B3', { fmt: 'pct1' });
      } else {
        table(b, '年度營收比較', ['門市', '去年', '今年', '成長率'], CITIES.concat(['新竹', '台南']).map((c) => { const y = rng.int(200, 900); return [c, y, Math.round(y * (0.8 + rng.next() * 0.5))]; }), { fmt: { 1: 'int', 2: 'int' } });
        b.item('在 D3:D8 計算「成長率」（（今年 − 去年）÷ 去年）。', pts, 'D3:D8', '=(C3-B3)/B3', { fmt: 'pct1' });
      }
      return b.build();
    },
  },
  {
    key: 'cumsum', group: 'basic', name: '累計加總', summary: '=SUM($B$3:B3) 越加越多',
    syntax: [['=SUM($B$3:B3)', '開頭鎖住、結尾不鎖，往下複製會變成 $B$3:B4、$B$3:B5…']],
    explain: '累計（到目前為止的合計）是現金流、銷售進度表常用的欄位。關鍵是範圍的起點加 $ 鎖住、終點不鎖。',
    hint: '起點寫 $B$3，終點寫 B3。',
    build(rng) {
      const b = new Builder(4, 16, [72, 84, 96, 20]);
      table(b, '每月銷售與累計', ['月份', '銷售額', '累計銷售額'], Array.from({ length: 12 }, (_, i) => [`${i + 1} 月`, rng.int(30, 160) * 100]), { fmt: { 1: 'int' } });
      b.item('在 C3:C14 計算從 1 月到該月的「累計銷售額」。只寫 C3 一個公式往下複製。', pts, 'C3:C14', '=SUM($B$3:B3)', { mustUse: [['SUM']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'sumproduct', group: 'basic', name: '乘積加總', summary: 'SUMPRODUCT：不用小計欄直接算總額',
    syntax: [['=SUMPRODUCT(B3:B8,C3:C8)', '對應的每一格相乘後再加總，等於 B3*C3+B4*C4+…']],
    explain: '不想多開一欄小計時，用 SUMPRODUCT 一次算出總金額。兩個範圍的大小必須一樣。',
    hint: '一個範圍放單價、一個放數量。',
    build(rng) {
      const b = new Builder(5, 12, [96, 64, 56, 20, 20]);
      table(b, '訂單', ['品名', '單價', '數量'], rng.sample(ITEMS, 6).map((n) => [n, rng.pick([12, 25, 35, 48, 65, 128]), rng.int(2, 30)]));
      b.put('A10', '訂單總額', { bold: true });
      b.item('在 B10 用一個公式算出「訂單總額」（每項單價 × 數量的合計），不要另外加小計欄。', pts, 'B10', '=SUMPRODUCT(B3:B8,C3:C8)', { mustUse: [['SUMPRODUCT']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'modint', group: 'basic', name: '整除與餘數', summary: 'INT、MOD：幾箱又幾個',
    syntax: [['=INT(B3/12)', '取整數（無條件捨去小數）'], ['=MOD(B3,12)', '除完剩下的餘數']],
    explain: '出貨要知道「整箱幾箱、散裝幾個」，排班要知道「第幾週第幾天」，都用整除和餘數。',
    hint: '每箱數量在 E1，要鎖住成 $E$1。',
    build(rng) {
      const b = new Builder(6, 10, [96, 64, 64, 64, 72, 56]);
      const per = rng.pick([6, 10, 12, 24]);
      table(b, '出貨裝箱', ['品名', '出貨數量', '整箱', '散裝'], rng.sample(ITEMS, 6).map((n) => [n, rng.int(per + 1, per * 15)]));
      b.put('E1', '每箱', { bold: true }); b.put('F1', per);
      b.itemMulti('每箱可裝 F1 個。在 C3:C8 算出可以裝幾個「整箱」，在 D3:D8 算出剩下的「散裝」個數。', pts, [['C3:C8', '=INT(B3/$F$1)'], ['D3:D8', '=MOD(B3,$F$1)']], { mustUse: [['INT', 'ROUNDDOWN', 'QUOTIENT', 'TRUNC', 'MOD']] });
      return b.build();
    },
  },
  {
    key: 'ceiling', group: 'basic', name: '進位到倍數', summary: 'CEILING、MROUND',
    syntax: [['=CEILING(B3,5)', '往上進位到 5 的倍數'], ['=FLOOR(B3,5)', '往下捨到 5 的倍數'], ['=MROUND(B3,5)', '四捨五入到 5 的倍數']],
    explain: '訂價常取到 5 或 10 的倍數、叫貨要湊滿一包的數量，都會用到進位到倍數。',
    hint: '第二個參數就是「倍數」。',
    build(rng) {
      const b = new Builder(5, 10, [96, 72, 84, 20, 20]);
      if (rng.next() < 0.5) {
        const pack = rng.pick([10, 12, 20, 50]);
        table(b, `叫貨（每包 ${pack} 個，只能整包叫）`, ['品名', '需要數量', '叫貨數量'], rng.sample(ITEMS, 6).map((n) => [n, rng.int(3, 180)]));
        b.put('E1', pack);
        b.item(`在 C3:C8 算出「叫貨數量」：需要數量往上進位到每包數量（E1）的倍數。`, pts, 'C3:C8', '=CEILING(B3,$E$1)', { mustUse: [['CEILING', 'CEILING.MATH', 'ROUNDUP']] });
      } else {
        table(b, '售價取整（四捨五入到 5 元）', ['品名', '成本加成價', '售價'], rng.sample(ITEMS, 6).map((n) => [n, rng.int(20, 400) + rng.pick([0.3, 0.6, 0.8, 0.2])]));
        b.item('在 C3:C8 把成本加成價「四捨五入到 5 元的倍數」當作售價。', pts, 'C3:C8', '=MROUND(B3,5)', { mustUse: [['MROUND', 'ROUND']] });
      }
      return b.build();
    },
  },
  // ---------- 條件判斷 ----------
  {
    key: 'iferror', group: 'if', name: '錯誤處理 IFERROR', summary: '#DIV/0!、#N/A 改成想要的顯示',
    syntax: [['=IFERROR(公式, 出錯時顯示)', '公式出錯（除以 0、查不到…）就改顯示第二個參數']],
    explain: '報表上出現 #DIV/0!、#N/A 很難看，也會讓後面的加總跟著出錯。用 IFERROR 包起來，出錯時改顯示 0、空白或「查無」。',
    hint: '把原本的公式整個放進 IFERROR 的第一個參數。',
    build(rng) {
      const b = new Builder(5, 10, [96, 72, 56, 84, 20]);
      const rows = rng.sample(ITEMS, 6).map((n) => { const q = rng.int(0, 12); return [n, q ? q * rng.pick([25, 35, 48]) : 0, q]; });
      rows[rng.int(0, 5)][2] = 0; rows.forEach((r) => { if (r[2] === 0) r[1] = 0; });
      if (rows.every((r) => r[2] === 0)) { rows[0][1] = 70; rows[0][2] = 2; }
      table(b, '平均單價', ['品名', '銷售額', '數量', '平均單價'], rows, { fmt: { 1: 'int' } });
      b.item('在 D3:D8 計算「平均單價」（銷售額 ÷ 數量）；數量是 0 會出錯，出錯時顯示 0。', pts, 'D3:D8', '=IFERROR(B3/C3,0)', { mustUse: [['IFERROR', 'IF']], fmt: 'dec1' });
      return b.build();
    },
  },
  {
    key: 'or', group: 'if', name: 'OR 任一條件', summary: '其中一個條件成立就算',
    syntax: [['=IF(OR(B3>=60,C3>=25),"符合","")', '年齡 60 以上「或」年資 25 年以上']],
    explain: 'OR 只要其中一個條件成立就是 TRUE。常見用法：符合任一資格、任一欄異常就提醒。',
    hint: '把兩個條件都放進 OR(…)，再放進 IF。',
    build(rng) {
      const b = new Builder(5, 10, [84, 56, 64, 84, 20]);
      const rows = people(rng, 6).map((n) => [n, rng.int(25, 64), rng.int(1, 35)]);
      rows[0][1] = 61; rows[1][1] = 40; rows[1][2] = 28; rows[2][1] = 35; rows[2][2] = 5;
      table(b, '退休資格（年齡 60 以上或年資 25 年以上）', ['姓名', '年齡', '年資', '資格'], rows);
      b.item('在 D3:D8 判斷：年齡 60 歲以上「或」年資 25 年以上，顯示「符合」，否則顯示空白（""）。', pts, 'D3:D8', '=IF(OR(B3>=60,C3>=25),"符合","")', { mustUse: [['OR', 'IF']] });
      return b.build();
    },
  },
  {
    key: 'choose', group: 'if', name: '代碼轉名稱', summary: 'CHOOSE、SWITCH',
    syntax: [['=CHOOSE(B3,"早班","中班","晚班")', '代碼是 1 就取第 1 個，2 取第 2 個…'], ['=SWITCH(B3,"A","現金","B","刷卡","其他")', '代碼等於哪一個就傳回對應的值']],
    explain: '系統匯出的資料常只有代碼（1、2、3 或 A、B），用 CHOOSE（數字代碼）或 SWITCH（任何代碼）轉成看得懂的名稱。選項很多時，改用查表比較好維護。',
    hint: '代碼是 1～3 的數字，用 CHOOSE 最簡單。',
    build(rng) {
      const b = new Builder(4, 10, [84, 56, 72, 20]);
      table(b, '排班（1 早班、2 中班、3 晚班）', ['姓名', '班別代碼', '班別'], people(rng, 7).map((n) => [n, rng.int(1, 3)]));
      b.item('在 C3:C9 把班別代碼轉成名稱：1 是「早班」、2 是「中班」、3 是「晚班」。', pts, 'C3:C9', '=CHOOSE(B3,"早班","中班","晚班")', { mustUse: [['CHOOSE', 'SWITCH', 'IF', 'IFS', 'INDEX']] });
      return b.build();
    },
  },
  {
    key: 'ifcalc', group: 'if', name: 'IF 搭配計算', summary: '條件成立才計算，例如獎金、運費',
    syntax: [['=IF(B3>=C3,(B3-C3)*10%,0)', '超過目標的部分抽 10%，沒超過是 0']],
    explain: 'IF 的「成立時」「不成立時」不只能放文字，也可以放算式。先想清楚兩種情況各自怎麼算。',
    hint: '成立時放計算式，不成立時放 0。',
    build(rng) {
      const b = new Builder(5, 10, [84, 72, 72, 72, 20]);
      if (rng.next() < 0.5) {
        const rows = people(rng, 6).map((n) => { const t = rng.int(30, 80) * 10; return [n, t, Math.round(t * (0.7 + rng.next() * 0.6))]; });
        rows[0][2] = (rows[0][1] as number) + 120; rows[1][2] = (rows[1][1] as number) - 50;
        table(b, '業績獎金（超過目標的部分 × 10%）', ['業務員', '目標', '實際', '獎金'], rows, { fmt: { 1: 'int', 2: 'int' } });
        b.item('在 D3:D8 計算「獎金」：實際超過目標時，獎金是（實際 − 目標）× 10%；沒超過是 0。', pts, 'D3:D8', '=IF(C3>B3,(C3-B3)*10%,0)', { mustUse: [['IF', 'MAX']], fmt: 'dec1' });
      } else {
        const rows = Array.from({ length: 6 }, (_, i) => [`#${501 + i}`, rng.int(2, 25) * 100]);
        rows[0][1] = 1200; rows[1][1] = 600;
        table(b, '運費（滿 1000 免運，未滿收 80）', ['訂單', '金額', '運費', '應付'], rows, { fmt: { 1: 'int' } });
        b.itemMulti('在 C3:C8 計算「運費」（金額 1000 以上免運，未滿收 80），在 D3:D8 計算「應付」（金額 + 運費）。', pts, [['C3:C8', '=IF(B3>=1000,0,80)'], ['D3:D8', '=B3+C3']], { fmt: 'int' });
      }
      return b.build();
    },
  },
  // ---------- 條件統計 ----------
  {
    key: 'averageif', group: 'stat', name: '條件平均', summary: 'AVERAGEIF、AVERAGEIFS',
    syntax: [['=AVERAGEIF(條件範圍, 條件, 平均範圍)', '符合條件的平均'], ['=AVERAGEIFS(平均範圍, 條件範圍1, 條件1, …)', '多條件平均，平均範圍放最前面']],
    explain: '和 SUMIF、SUMIFS 的參數順序一樣。沒有任何資料符合時會出現 #DIV/0!，必要時用 IFERROR 包起來。',
    hint: '=AVERAGEIF($B$3:$B$14,E3,$C$3:$C$14)',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 72, 84, 20]);
      const rows = Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]);
      DEPTS.forEach((d, i) => { rows[i][1] = d; });
      table(b, '費用報支', ['日期', '部門', '金額'], rows, { fmt: { 2: 'int' } });
      b.put('E2', '部門', { bold: true }); b.put('F2', '平均每筆', { bold: true });
      DEPTS.forEach((d, i) => b.put(`E${i + 3}`, d));
      b.item('在 F3:F6 計算各部門「平均每筆」金額。', pts, 'F3:F6', '=AVERAGEIF($B$3:$B$14,E3,$C$3:$C$14)', { mustUse: [['AVERAGEIF', 'AVERAGEIFS']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'wildcard', group: 'stat', name: '萬用字元', summary: '"台北*"：開頭是、包含某些字',
    syntax: [['"台北*"', '* 代表任意多個字：開頭是「台北」'], ['"*紙*"', '包含「紙」'], ['"???"', '? 代表一個字：剛好三個字']],
    explain: '地址、品名這類文字不完全相同時，用萬用字元就能一次統計一整類，例如所有台北的客戶、所有品名有「紙」的商品。',
    hint: '條件寫成 "台北*" 或 "*紙*"，要加引號。',
    build(rng) {
      const b = new Builder(6, 16, [130, 72, 20, 96, 64, 20]);
      const roads = ['中山路', '民生路', '和平東路', '復興北路', '中正路', '成功路'];
      const rows = Array.from({ length: 12 }, () => [`${rng.pick(['台北市', '新北市', '台中市', '高雄市'])}${rng.pick(['中山區', '大安區', '西屯區', '苓雅區', '板橋區'])}${rng.pick(roads)}${rng.int(1, 300)}號`, rng.int(1, 40) * 100]);
      rows[0][0] = `台北市大安區${rng.pick(roads)}12號`;
      table(b, '客戶訂單', ['地址', '金額'], rows, { fmt: { 1: 'int' } });
      b.put('D2', '統計', { bold: true }); b.put('D3', '台北市筆數', { bold: true }); b.put('D4', '台北市金額', { bold: true });
      b.itemMulti('在 E3 計算地址是「台北市」開頭的筆數，在 E4 計算這些訂單的金額合計。', pts, [['E3', '=COUNTIF(A3:A14,"台北市*")'], ['E4', '=SUMIF(A3:A14,"台北市*",B3:B14)']], { mustUse: [['COUNTIF', 'COUNTIFS', 'SUMIF', 'SUMIFS']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'daterange', group: 'stat', name: '日期區間統計', summary: '某段期間內的筆數、金額',
    syntax: [['=COUNTIFS(日期欄,">="&E1,日期欄,"<="&E2)', '同一欄放兩個條件：開始日之後、結束日之前'], ['=SUMIFS(金額欄,日期欄,">="&E1,日期欄,"<="&E2)', '期間內金額合計']],
    explain: '日期也是數字，所以可以用 >=、<= 比較。比較的對象在儲存格裡時，要用 & 把比較符號接上去：">="&E1。',
    hint: '日期欄要放兩次，一次 ">="&開始日，一次 "<="&結束日。',
    build(rng) {
      const b = new Builder(7, 16, [92, 72, 20, 20, 84, 92, 20]);
      const rows = Array.from({ length: 12 }, () => [`2026/${rng.int(10, 12)}/${rng.int(1, 28)}`, rng.int(2, 60) * 50]);
      table(b, '收款紀錄', ['收款日', '金額'], rows, { fmt: { 0: 'date', 1: 'int' } });
      b.put('E1', '開始日', { bold: true }); b.put('F1', '2026/11/1', { fmt: 'date' });
      b.put('E2', '結束日', { bold: true }); b.put('F2', '2026/11/30', { fmt: 'date' });
      b.put('E4', '期間筆數', { bold: true }); b.put('E5', '期間金額', { bold: true });
      b.itemMulti('在 F4 計算收款日在開始日（F1）到結束日（F2）之間的筆數，在 F5 計算這段期間的金額合計。', pts, [['F4', '=COUNTIFS(A3:A14,">="&F1,A3:A14,"<="&F2)'], ['F5', '=SUMIFS(B3:B14,A3:A14,">="&F1,A3:A14,"<="&F2)']], { mustUse: [['COUNTIFS', 'SUMIFS', 'SUMPRODUCT']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'sumifcmp', group: 'stat', name: '比較條件加總', summary: '">="&門檻：大額、低於標準',
    syntax: [['=SUMIF(C3:C14,">=1000")', '加總範圍和條件範圍是同一欄時，第三個參數可以省略'], ['=COUNTIF(C3:C14,"<"&F1)', '門檻放在儲存格裡']],
    explain: '條件可以是比較：大於、小於、不等於（"<>"）。門檻放在儲存格裡，之後改門檻不用改公式。',
    hint: '條件寫成 ">="&$F$1。',
    build(rng) {
      const b = new Builder(7, 16, [64, 72, 72, 20, 96, 72, 20]);
      const big = rng.pick([1000, 1500, 2000]);
      table(b, '費用報支', ['日期', '部門', '金額'], Array.from({ length: 12 }, () => [`12/${String(rng.int(1, 28)).padStart(2, '0')}`, rng.pick(DEPTS), rng.int(2, 60) * 50]), { fmt: { 2: 'int' } });
      b.put('E1', '大額門檻', { bold: true }); b.put('F1', big, { fmt: 'int' });
      b.put('E3', '大額筆數', { bold: true }); b.put('E4', '大額合計', { bold: true });
      b.itemMulti('在 F3 計算金額「大於或等於門檻（F1）」的筆數，在 F4 計算這些金額的合計。', pts, [['F3', '=COUNTIF(C3:C14,">="&F1)'], ['F4', '=SUMIF(C3:C14,">="&F1)']], { mustUse: [['COUNTIF', 'COUNTIFS', 'SUMIF', 'SUMIFS']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------- 查表 ----------
  {
    key: 'iferrorlookup', group: 'lookup', name: '查不到時的處理', summary: 'IFERROR(VLOOKUP(…),"查無")',
    syntax: [['=IFERROR(VLOOKUP(A3,$F$3:$G$8,2,FALSE),"查無")', 'VLOOKUP 查不到會出現 #N/A，用 IFERROR 換成「查無」']],
    explain: '實務上兩份資料很少完全對得上，查不到的資料要明確顯示出來，而不是一片 #N/A。舊版 Excel 沒有 XLOOKUP 時就用這個寫法。',
    hint: '把整個 VLOOKUP 放進 IFERROR 的第一個參數。',
    build(rng) {
      const b = new Builder(8, 12, [72, 84, 20, 20, 20, 72, 84, 20]);
      const ids0 = rng.sample(Array.from({ length: 40 }, (_, i) => 301 + i), 6).sort((x, y) => x - y);
      const staff = people(rng, 6).map((n, i) => ({ id: `E${ids0[i]}`, n }));
      table(b, '員工名冊', ['員編', '姓名'], staff.map((s) => [s.id, s.n]), { col: 5 });
      table(b, '訓練報名', ['員編', '姓名'], rng.shuffle([...rng.sample(staff, 4).map((s) => s.id), 'E998', 'E999']).map((id) => [id]));
      b.item('在 B3:B8 用 VLOOKUP 查出「姓名」，名冊中找不到的顯示「查無」。', pts, 'B3:B8', '=IFERROR(VLOOKUP(A3,$F$3:$G$8,2,FALSE),"查無")', { mustUse: [['IFERROR', 'IFNA', 'XLOOKUP']] });
      return b.build();
    },
  },
  {
    key: 'hlookup', group: 'lookup', name: 'HLOOKUP 橫向查表', summary: '表格標題在第一列時用',
    syntax: [['=HLOOKUP(查找值, 表格範圍, 第幾列, FALSE)', '在表格的「第一列」找，再往下取第幾列']],
    explain: 'VLOOKUP 是直的（第一欄找、往右取），HLOOKUP 是橫的（第一列找、往下取）。月份、年度橫著排的表常用到。',
    hint: '=HLOOKUP(A3,$E$2:$J$3,2,FALSE)',
    build(rng) {
      const b = new Builder(10, 10, [64, 72, 20, 20, 64, 56, 56, 56, 56, 56]);
      const months = ['7月', '8月', '9月', '10月', '11月', '12月'];
      b.put('E1', '各月目標', { bold: true }); b.put('E2', '月份', { bold: true }); b.put('E3', '目標', { bold: true });
      const tgt = months.map(() => rng.int(20, 90) * 10);
      months.forEach((m, j) => { b.put(addr(5 + j, 1), m, { bold: true }); b.put(addr(5 + j, 2), tgt[j]); });
      table(b, '查目標', ['月份', '目標'], rng.sample(months, 5).map((m) => [m]));
      b.item('在 B3:B7 用上方的橫向表格（F2:K3）查出各月份的「目標」。', pts, 'B3:B7', '=HLOOKUP(A3,$F$2:$K$3,2,FALSE)', { mustUse: [['HLOOKUP', 'XLOOKUP', 'INDEX']] });
      return b.build();
    },
  },
  {
    key: 'match', group: 'lookup', name: 'MATCH 找位置', summary: '在清單的第幾個',
    syntax: [['=MATCH(查找值, 範圍, 0)', '0 表示完全符合；找不到會出現 #N/A']],
    explain: 'MATCH 不傳回資料，而是傳回「第幾個」。單獨用可以查排名順序、是否在清單中；和 INDEX 搭配就是萬用查表。',
    hint: '=MATCH(A3,$E$3:$E$10,0)',
    build(rng) {
      const b = new Builder(6, 12, [84, 64, 20, 20, 84, 20]);
      const order = people(rng, 8);
      table(b, '面試順序', ['姓名'], order.map((n) => [n]), { col: 4 });
      table(b, '查順序', ['姓名', '第幾位'], rng.sample(order, 5).map((n) => [n]));
      b.item('在 B3:B7 查出每個人在右邊面試順序名單中是「第幾位」。', pts, 'B3:B7', '=MATCH(A3,$E$3:$E$10,0)', { mustUse: [['MATCH', 'XMATCH']] });
      return b.build();
    },
  },
  {
    key: 'index2d', group: 'lookup', name: '雙向查表', summary: 'INDEX + 兩個 MATCH 查交叉表',
    syntax: [['=INDEX(表格內容, MATCH(列的值,列標題,0), MATCH(欄的值,欄標題,0))', '同時找列和欄，取出交叉那一格']],
    explain: '運費表、費率表常是「地區 × 重量」的交叉表，要同時依兩個條件查。INDEX 可以給兩個位置：第幾列、第幾欄。',
    hint: '第一個 MATCH 找地區在第幾列，第二個 MATCH 找重量級距在第幾欄。',
    build(rng) {
      const b = new Builder(10, 12, [72, 64, 72, 20, 20, 64, 56, 56, 56, 20]);
      const areas = ['北部', '中部', '南部', '東部'], wts = ['小件', '中件', '大件'];
      b.put('F1', '運費表', { bold: true }); b.put('F2', '地區', { bold: true });
      wts.forEach((w, j) => b.put(addr(6 + j, 1), w, { bold: true }));
      areas.forEach((ar, i) => { b.put(`F${i + 3}`, ar, { bold: true }); wts.forEach((_, j) => b.put(addr(6 + j, 2 + i), 60 + i * 20 + j * 40 + rng.pick([0, 5, 10]))); });
      table(b, '出貨', ['地區', '尺寸', '運費'], Array.from({ length: 6 }, () => [rng.pick(areas), rng.pick(wts)]));
      b.item('在 C3:C8 依地區與尺寸，從右邊運費表查出「運費」。', pts, 'C3:C8', '=INDEX($G$3:$I$6,MATCH(A3,$F$3:$F$6,0),MATCH(B3,$G$2:$I$2,0))', { mustUse: [['INDEX', 'XLOOKUP', 'VLOOKUP', 'HLOOKUP'], ['MATCH', 'XLOOKUP', 'XMATCH']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------- 文字處理 ----------
  {
    key: 'splitvar', group: 'text', name: '依符號拆開文字', summary: 'FIND + LEFT／MID：長度不固定',
    syntax: [['=LEFT(A3,FIND("@",A3)-1)', '「@」前面的部分'], ['=MID(A3,FIND("@",A3)+1,100)', '「@」後面的部分（取 100 個字，取到結尾為止）']],
    explain: '每筆資料長度不一樣時，不能用固定的字數，要先用 FIND 找出分隔符號在第幾個字。',
    hint: '帳號是「@」左邊：長度是 FIND 的結果減 1。',
    build(rng) {
      const b = new Builder(5, 10, [190, 84, 20, 20, 20]);
      const acc = rng.sample(['amy.lin', 'ben', 'cindy88', 'david.wu', 'emma', 'frank.chen', 'grace', 'henry.k'], 6);
      const dom = rng.pick(['abc.com.tw', 'mail.example.com', 'corp.tw']);
      const right = rng.next() < 0.5;
      table(b, '電子郵件', ['電子郵件', right ? '網域' : '帳號'], acc.map((x) => [`${x}@${dom}`]));
      if (right) b.item('在 B3:B8 取出「@」後面的「網域」。', pts, 'B3:B8', '=MID(A3,FIND("@",A3)+1,100)', { mustUse: [['FIND', 'SEARCH'], ['MID', 'RIGHT']] });
      else b.item('在 B3:B8 取出「@」前面的「帳號」。', pts, 'B3:B8', '=LEFT(A3,FIND("@",A3)-1)', { mustUse: [['FIND', 'SEARCH'], ['LEFT', 'MID']] });
      return b.build();
    },
  },
  {
    key: 'len', group: 'text', name: '檢查長度', summary: 'LEN：統編、身分證字數對不對',
    syntax: [['=LEN(A3)', '有幾個字'], ['=IF(LEN(A3)<>10,"長度錯誤","")', '搭配 IF 抓出錯誤資料']],
    explain: '統一編號 8 碼、身分證 10 碼、手機 10 碼，登打時多一碼少一碼很常見，用 LEN 一次檢查整欄。',
    hint: '身分證字號是 10 碼，不等於 10 就是錯的。',
    build(rng) {
      const b = new Builder(4, 10, [120, 84, 20, 20]);
      const L = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
      const ids = Array.from({ length: 7 }, () => `${L[rng.int(0, 25)]}${rng.pick([1, 2])}${String(rng.int(0, 99999999)).padStart(8, '0')}`);
      ids[rng.int(0, 6)] = ids[0].slice(0, 9);
      ids[rng.int(0, 6)] = `${ids[1]}${rng.int(0, 9)}`;
      table(b, '身分證字號檢查', ['身分證字號', '檢查'], ids.map((x) => [x]));
      b.item('在 B3:B9 檢查身分證字號長度：不是 10 碼顯示「長度錯誤」，正確顯示空白（""）。', pts, 'B3:B9', '=IF(LEN(A3)<>10,"長度錯誤","")', { mustUse: [['LEN'], ['IF']] });
      return b.build();
    },
  },
  {
    key: 'mask', group: 'text', name: '個資遮蔽', summary: 'REPLACE：0912***678',
    syntax: [['=REPLACE(A3,5,3,"***")', '從第 5 個字開始，把 3 個字換成 ***'], ['=LEFT(A3,1)&"○"&RIGHT(A3,1)', '用 & 組出遮蔽後的姓名']],
    explain: '名單要公開或寄給外部時，手機、姓名要遮蔽部分內容。REPLACE 依位置取代，SUBSTITUTE 依內容取代，兩者不同。',
    hint: '手機 0912345678，第 5～7 碼換成 ***。',
    build(rng) {
      const b = new Builder(4, 10, [96, 110, 20, 20]);
      if (rng.next() < 0.5) {
        table(b, '中獎名單（手機遮蔽）', ['手機', '公告用'], Array.from({ length: 6 }, () => [`'09${rng.int(10, 99)}${String(rng.int(0, 999999)).padStart(6, '0')}`]));
        b.item('在 B3:B8 把手機的第 5～7 碼換成「***」，例如 0912***678。', pts, 'B3:B8', '=REPLACE(A3,5,3,"***")', { mustUse: [['REPLACE', 'LEFT', 'MID']] });
      } else {
        table(b, '中獎名單（姓名遮蔽）', ['姓名', '公告用'], people(rng, 6).map((n) => [n]));
        b.item('在 B3:B8 把三個字的姓名中間那個字換成「○」，例如 王○明。', pts, 'B3:B8', '=REPLACE(A3,2,1,"○")', { mustUse: [['REPLACE', 'LEFT', 'MID', 'SUBSTITUTE']] });
      }
      return b.build();
    },
  },
  {
    key: 'textfmt', group: 'text', name: 'TEXT 把數字變文字', summary: '日期、金額接進句子裡',
    syntax: [['=TEXT(B3,"yyyy/mm/dd")', '日期轉成指定格式的文字'], ['=TEXT(B3,"#,##0")', '數字加千分位'], ['="合計："&TEXT(B3,"#,##0")&" 元"', '接成一句話']],
    explain: '日期、金額直接用 & 接文字，會變成一串序列值或沒有千分位的數字。先用 TEXT 轉成想要的樣子再接。',
    hint: '把 TEXT(…) 的結果和前後文字用 & 接起來。',
    build(rng) {
      const b = new Builder(4, 10, [84, 92, 200, 20]);
      if (rng.next() < 0.5) {
        table(b, '繳費通知', ['姓名', '截止日', '通知文字'], people(rng, 6).map((n) => [n, `2026/12/${rng.int(10, 31)}`]), { fmt: { 1: 'date' } });
        b.item('在 C3:C8 組出「請於 2026/12/20 前繳費」這樣的通知文字（日期用 yyyy/mm/dd 格式）。', pts, 'C3:C8', '="請於 "&TEXT(B3,"yyyy/mm/dd")&" 前繳費"', { mustUse: [['TEXT']] });
      } else {
        table(b, '報價說明', ['品名', '金額', '說明文字'], rng.sample(ITEMS, 6).map((n) => [n, rng.int(10, 9000) * 10]), { fmt: { 1: 'int' } });
        b.item('在 C3:C8 組出「報價 12,300 元」這樣的文字（金額要有千分位）。', pts, 'C3:C8', '="報價 "&TEXT(B3,"#,##0")&" 元"', { mustUse: [['TEXT']] });
      }
      return b.build();
    },
  },
  {
    key: 'case', group: 'text', name: '英文大小寫', summary: 'UPPER、LOWER、PROPER',
    syntax: [['=UPPER(A3)', '全部大寫'], ['=LOWER(A3)', '全部小寫'], ['=PROPER(A3)', '每個字開頭大寫']],
    explain: '代碼、車牌通常統一大寫；英文姓名用 PROPER 整理成 Amy Lin 的樣子；電子郵件統一小寫。',
    hint: '依題目要的格式選 UPPER、LOWER 或 PROPER。',
    build(rng) {
      const b = new Builder(4, 10, [130, 130, 20, 20]);
      const kind = rng.pick(['upper', 'proper'] as const);
      if (kind === 'upper') {
        table(b, '產品代碼統一大寫', ['原始代碼', '整理後'], Array.from({ length: 6 }, () => [`${rng.pick(['ab', 'Cd', 'eF', 'gh', 'Kx'])}-${rng.int(100, 999)}${rng.pick(['a', 'B', 'c', ''])}`]));
        b.item('在 B3:B8 把代碼轉成全部大寫。', pts, 'B3:B8', '=UPPER(A3)', { mustUse: [['UPPER']] });
      } else {
        const names = rng.sample(['amy lin', 'BEN WANG', 'cindy chen', 'DAVID WU', 'emma huang', 'frank lee', 'Grace TSAI', 'henry chang'], 6);
        table(b, '英文姓名整理', ['原始姓名', '整理後'], names.map((n) => [n]));
        b.item('在 B3:B8 把英文姓名整理成每個字開頭大寫，例如 Amy Lin。', pts, 'B3:B8', '=PROPER(A3)', { mustUse: [['PROPER']] });
      }
      return b.build();
    },
  },
  {
    key: 'join', group: 'text', name: '組合多欄文字', summary: '&、TEXTJOIN 組地址、全名',
    syntax: [['=A3&B3&C3', '直接接起來'], ['=TEXTJOIN("、",TRUE,A3:C3)', '用分隔符號接起來，TRUE 會略過空白']],
    explain: '寄件標籤要把縣市、區、地址接成一行；名單要把多個項目用頓號接起來。',
    hint: '用 & 把三格接起來，中間不用加空白。',
    build(rng) {
      const b = new Builder(5, 10, [72, 72, 120, 220, 20]);
      if (rng.next() < 0.5) {
        table(b, '寄件地址', ['縣市', '區', '地址', '完整地址'], Array.from({ length: 6 }, () => [rng.pick(['台北市', '新北市', '台中市', '高雄市']), rng.pick(['中山區', '大安區', '西屯區', '苓雅區']), `${rng.pick(['中山路', '民生路', '中正路'])}${rng.int(1, 300)}號`]));
        b.item('在 D3:D8 把縣市、區、地址接成「完整地址」。', pts, 'D3:D8', '=A3&B3&C3', { mustUse: [['&', 'CONCAT', 'CONCATENATE', 'TEXTJOIN']] });
      } else {
        const skills = ['Excel', 'Word', '英文', '日文', '會計', '駕照', '中打'];
        table(b, '技能清單', ['技能1', '技能2', '技能3', '技能（合併）'], Array.from({ length: 6 }, () => { const k = rng.sample(skills, 3); if (rng.next() < 0.4) k[2] = ''; return k; }));
        b.item('在 D3:D8 用「、」把三個技能接起來，空白的不要接（例如 Excel、英文）。', pts, 'D3:D8', '=TEXTJOIN("、",TRUE,A3:C3)', { mustUse: [['TEXTJOIN']] });
      }
      return b.build();
    },
  },
  {
    key: 'textnum', group: 'text', name: '文字轉數值', summary: 'VALUE：「1,200元」變成 1200',
    syntax: [['=VALUE(A3)', '數字形式的文字轉成數值'], ['=VALUE(SUBSTITUTE(A3,"元",""))', '先去掉單位再轉']],
    explain: '從網頁、系統複製來的金額常帶著「元」、「NT$」或是文字格式，SUM 會加不起來。先去掉多餘的字，再用 VALUE 轉成數值。',
    hint: '先用 SUBSTITUTE 去掉「元」，外面再包 VALUE。',
    build(rng) {
      const b = new Builder(4, 10, [110, 84, 20, 20]);
      table(b, '匯入的金額', ['原始資料', '數值'], Array.from({ length: 6 }, () => [`${rng.int(1, 99)},${String(rng.int(0, 999)).padStart(3, '0')}元`]));
      b.put('A10', '合計', { bold: true });
      b.itemMulti('在 B3:B8 把「1,200元」這種文字轉成數值，並在 B10 算出合計。', pts, [['B3:B8', '=VALUE(SUBSTITUTE(A3,"元",""))'], ['B10', '=SUM(B3:B8)']], { mustUse: [['VALUE', 'SUBSTITUTE', 'NUMBERVALUE', 'LEFT', 'SUM']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------- 日期 ----------
  {
    key: 'ymd', group: 'date', name: '拆出年、月、日', summary: 'YEAR、MONTH、DAY',
    syntax: [['=YEAR(A3)', '年'], ['=MONTH(A3)', '月'], ['=DAY(A3)', '日'], ['=DATE(年,月,日)', '反過來組成日期']],
    explain: '要依月份統計時，先拆出月份當輔助欄，SUMIF、COUNTIF 就容易做。',
    hint: '日期在 A 欄，用 MONTH(A3) 或 YEAR(A3)。',
    build(rng) {
      const b = new Builder(5, 10, [92, 72, 56, 56, 20]);
      const kind = rng.pick(['month', 'year'] as const);
      if (kind === 'month') {
        table(b, '銷售日期', ['日期', '金額', '月份'], Array.from({ length: 7 }, () => [`2026/${rng.int(1, 12)}/${rng.int(1, 28)}`, rng.int(10, 90) * 100]), { fmt: { 0: 'date', 1: 'int' } });
        b.item('在 C3:C9 取出每筆的「月份」。', pts, 'C3:C9', '=MONTH(A3)', { mustUse: [['MONTH']] });
      } else {
        table(b, '員工生日', ['生日', '姓名', '出生年'], people(rng, 7).map((n) => [`${rng.int(1970, 2003)}/${rng.int(1, 12)}/${rng.int(1, 28)}`, n]), { fmt: { 0: 'date' } });
        b.item('在 C3:C9 取出「出生年」（西元）。', pts, 'C3:C9', '=YEAR(A3)', { mustUse: [['YEAR']] });
      }
      return b.build();
    },
  },
  {
    key: 'weekday', group: 'date', name: '星期與週末', summary: 'WEEKDAY 判斷平日、假日',
    syntax: [['=WEEKDAY(A3,2)', '星期一是 1、星期日是 7'], ['=IF(WEEKDAY(A3,2)>5,"週末","平日")', '6、7 是週六日']],
    explain: 'WEEKDAY 的第二個參數建議用 2（星期一＝1），判斷週末最直覺：大於 5 就是週六日。',
    hint: '=IF(WEEKDAY(A3,2)>5,"週末","平日")',
    build(rng) {
      const b = new Builder(4, 10, [92, 72, 72, 20]);
      table(b, '加班日期', ['日期', '時數', '類別'], Array.from({ length: 7 }, () => [`2026/12/${rng.int(1, 31)}`, rng.int(1, 4)]), { fmt: { 0: 'date' } });
      b.item('在 C3:C9 判斷日期是「週末」（週六、週日）還是「平日」。', pts, 'C3:C9', '=IF(WEEKDAY(A3,2)>5,"週末","平日")', { mustUse: [['WEEKDAY'], ['IF']] });
      return b.build();
    },
  },
  {
    key: 'eomonth', group: 'date', name: '月底與付款日', summary: 'EOMONTH：月結、次月 10 日付款',
    syntax: [['=EOMONTH(B3,0)', '當月月底'], ['=EOMONTH(B3,1)', '下個月月底'], ['=EOMONTH(B3,0)+10', '次月 10 日']],
    explain: '「月結 30 天」「次月 10 日付款」這類付款條件，先用 EOMONTH 找月底，再加天數。',
    hint: '次月 10 日＝當月月底 + 10 天。',
    build(rng) {
      const b = new Builder(4, 10, [92, 84, 96, 20]);
      const next = rng.next() < 0.5;
      table(b, next ? '付款日（次月 10 日付款）' : '付款日（月結：次月底付款）', ['發票日', '金額', '付款日'], Array.from({ length: 6 }, () => [`2026/${rng.int(1, 11)}/${rng.int(1, 28)}`, rng.int(10, 900) * 10]), { fmt: { 0: 'date', 1: 'int' } });
      if (next) b.item('在 C3:C8 算出「付款日」：發票日的次月 10 日。', pts, 'C3:C8', '=EOMONTH(A3,0)+10', { mustUse: [['EOMONTH', 'DATE']], fmt: 'date' });
      else b.item('在 C3:C8 算出「付款日」：發票日的下個月月底。', pts, 'C3:C8', '=EOMONTH(A3,1)', { mustUse: [['EOMONTH', 'DATE']], fmt: 'date' });
      return b.build();
    },
  },
  {
    key: 'age', group: 'date', name: '計算年齡', summary: 'DATEDIF 算滿幾歲',
    syntax: [['=DATEDIF(生日, 基準日, "Y")', '到基準日滿幾歲']],
    explain: '年齡、年資都用 DATEDIF 的 "Y"。直接用 (今天−生日)/365 會因為閏年差一天而算錯。',
    hint: '基準日在 E1，要鎖住。',
    build(rng) {
      const b = new Builder(6, 10, [84, 92, 56, 20, 72, 92]);
      table(b, '保險名冊', ['姓名', '生日', '年齡'], people(rng, 7).map((n) => [n, `${rng.int(1960, 2005)}/${rng.int(1, 12)}/${rng.int(1, 28)}`]), { fmt: { 1: 'date' } });
      b.put('E1', '基準日', { bold: true }); b.put('F1', '2026/12/31', { fmt: 'date' });
      b.item('在 C3:C9 計算到基準日（F1）為止的「年齡」（滿幾歲）。', pts, 'C3:C9', '=DATEDIF(B3,$F$1,"Y")', { mustUse: [['DATEDIF', 'YEARFRAC', 'INT']] });
      return b.build();
    },
  },
  {
    key: 'worktime', group: 'date', name: '工時計算', summary: '下班 − 上班，換算成小時',
    syntax: [['=C3-B3', '時間相減得到「時間長度」'], ['=(C3-B3)*24', '乘以 24 換算成小時數'], ['=MAX(0,D3-8)', '超過 8 小時的部分（加班）']],
    explain: 'Excel 的時間是「一天的幾分之幾」（12:00 是 0.5），所以時間相減後乘以 24 才是小時數。',
    hint: '工時＝（下班 − 上班）× 24 − 休息時數。',
    build(rng) {
      const b = new Builder(6, 10, [84, 72, 72, 72, 72, 20]);
      const ot = rng.next() < 0.5;
      const rows = people(rng, 6).map((n) => { const s = rng.pick(['08:00', '08:30', '09:00']); const e = `${rng.int(17, 20)}:${rng.pick(['00', '15', '30', '45'])}`; return [n, s, e]; });
      table(b, '出勤（午休 1 小時）', ['姓名', '上班', '下班', '工時', ...(ot ? ['加班'] : [])], rows, { fmt: { 1: 'time', 2: 'time' } });
      if (ot) b.itemMulti('在 D3:D8 計算「工時」（小時數，扣掉午休 1 小時），在 E3:E8 計算超過 8 小時的「加班」時數。', pts, [['D3:D8', '=(C3-B3)*24-1'], ['E3:E8', '=MAX(0,D3-8)']], { fmt: 'dec2' });
      else b.item('在 D3:D8 計算「工時」：（下班 − 上班）換算成小時，再扣掉午休 1 小時。', pts, 'D3:D8', '=(C3-B3)*24-1', { fmt: 'dec2' });
      return b.build();
    },
  },
  // ---------- 排名與最大最小 ----------
  {
    key: 'largesmall', group: 'rank', name: '前幾名的數值', summary: 'LARGE、SMALL',
    syntax: [['=LARGE(範圍, 1)', '第 1 大；2 是第 2 大'], ['=SMALL(範圍, 1)', '第 1 小']],
    explain: 'MAX 只能找第一名，要列出前三名的業績、最便宜的三筆報價，就用 LARGE、SMALL，第二個參數是第幾名。',
    hint: '=LARGE($B$3:$B$12,D3)，第幾名放在 D 欄。',
    build(rng) {
      const b = new Builder(6, 14, [84, 72, 20, 56, 84, 20]);
      const big = rng.next() < 0.5;
      const v = rng.sample(Array.from({ length: 90 }, (_, i) => (i + 10) * 10), 10);
      table(b, big ? '業績' : '報價', [big ? '業務員' : '廠商', big ? '業績' : '報價'], (big ? people(rng, 10) : ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].map((x) => `${x}公司`)).map((n, i) => [n, v[i]]), { fmt: { 1: 'int' } });
      b.put('D2', '名次', { bold: true }); b.put('E2', big ? '業績' : '報價', { bold: true });
      [1, 2, 3].forEach((k, i) => b.put(`D${i + 3}`, k));
      b.item(big ? '在 E3:E5 列出業績「前三高」的數值（依 D 欄的名次）。' : '在 E3:E5 列出報價「最低的三個」數值（依 D 欄的名次）。', pts, 'E3:E5', big ? '=LARGE($B$3:$B$12,D3)' : '=SMALL($B$3:$B$12,D3)', { mustUse: [[big ? 'LARGE' : 'SMALL']], fmt: 'int' });
      return b.build();
    },
  },
  {
    key: 'rankasc', group: 'rank', name: '由小到大排名', summary: 'RANK(…, 1)：越少越好',
    syntax: [['=RANK(B3,$B$3:$B$10,1)', '第三個參數 1：數值最小的是第 1 名']],
    explain: '花費、錯誤數、處理天數這類「越少越好」的指標，排名要由小到大，第三個參數寫 1。',
    hint: '=RANK(B3,$B$3:$B$10,1)',
    build(rng) {
      const b = new Builder(4, 12, [84, 84, 64, 20]);
      const v = rng.sample(Array.from({ length: 60 }, (_, i) => i + 3), 8);
      table(b, '平均處理天數（越少越好）', ['承辦人', '處理天數', '名次'], people(rng, 8).map((n, i) => [n, v[i]]));
      b.item('在 C3:C10 依處理天數「由少到多」排出名次（最少是第 1 名）。', pts, 'C3:C10', '=RANK(B3,$B$3:$B$10,1)', { mustUse: [['RANK', 'RANK.EQ']] });
      return b.build();
    },
  },
  {
    key: 'median', group: 'rank', name: '平均數與中位數', summary: 'AVERAGE、MEDIAN',
    syntax: [['=AVERAGE(範圍)', '平均數：容易被極端值拉高'], ['=MEDIAN(範圍)', '中位數：排在正中間的值']],
    explain: '薪資、房價這類有少數極端值的資料，中位數比平均數更能代表「一般水準」。兩個一起看，可以知道有沒有被極端值影響。',
    hint: 'F3 用 AVERAGE，F4 用 MEDIAN，範圍都是 B3:B12。',
    build(rng) {
      const b = new Builder(6, 14, [84, 84, 20, 20, 72, 84]);
      const v = Array.from({ length: 10 }, () => rng.int(30, 48) * 1000);
      v[rng.int(0, 9)] = rng.int(120, 200) * 1000;
      table(b, '部門月薪', ['姓名', '月薪'], people(rng, 10).map((n, i) => [n, v[i]]), { fmt: { 1: 'int' } });
      b.put('E3', '平均數', { bold: true }); b.put('E4', '中位數', { bold: true });
      b.itemMulti('在 F3 計算月薪的「平均數」，在 F4 計算「中位數」。', pts, [['F3', '=AVERAGE(B3:B12)'], ['F4', '=MEDIAN(B3:B12)']], { mustUse: [['AVERAGE', 'MEDIAN']], fmt: 'int' });
      return b.build();
    },
  },
  // ---------- 格式與排序 ----------
  {
    key: 'datefmt', group: 'format', name: '日期與時間格式', summary: '序列值顯示成日期、時間',
    syntax: [['數值格式「日期」', '46364 顯示成 2026/12/08'], ['數值格式「時間」', '0.375 顯示成 09:00']],
    explain: '日期、時間在 Excel 裡是數字。格式跑掉時會看到 46364 這種數字，設回日期格式就好；反過來，日期相減的結果被套上日期格式時，要改回通用格式才看得到天數。',
    hint: '選取範圍後，在工具列「數值格式」選「日期」或「時間」。',
    build(rng) {
      const b = new Builder(4, 10, [84, 92, 72, 20]);
      table(b, '會議紀錄', ['會議', '日期', '開始時間'], Array.from({ length: 6 }, (_, i) => [`第 ${i + 1} 次`, `2026/${rng.int(1, 12)}/${rng.int(1, 28)}`, rng.pick(['09:00', '10:30', '14:00', '15:30'])]));
      b.formatItem('B3:B8 的日期現在顯示成數字，把它設為「日期」格式。', 50, ['B3:B8'], 'date');
      b.formatItem('C3:C8 的時間現在顯示成小數，把它設為「時間」格式。', 50, ['C3:C8'], 'time');
      return b.build();
    },
  },
  {
    key: 'sort2', group: 'format', name: '兩層排序', summary: '先依部門、同部門再依業績',
    syntax: [['「自訂排序…」→「新增層級」', '第一層排序後，相同的再依第二層排']],
    explain: '先分組再排名次的報表（各部門的業績排行）用兩層排序：第一層是分組的欄位，第二層是排名的欄位。',
    hint: '第一層「部門」由小到大，第二層「業績」由大到小。',
    build(rng) {
      const b = new Builder(5, 14, [84, 72, 72, 20, 20]);
      const v = rng.sample(Array.from({ length: 90 }, (_, i) => (i + 10) * 10), 10);
      const rows = people(rng, 10).map((n, i) => [n, rng.pick(DEPTS.slice(0, 3)), v[i]]);
      rows.forEach((r, i) => { b.data(`A${i + 3}`, r[0]); b.data(`B${i + 3}`, r[1]); b.data(`C${i + 3}`, r[2]); });
      b.put('A1', '業績表', { bold: true });
      ['姓名', '部門', '業績'].forEach((h, j) => b.put(addr(j, 1), h, { bold: true }));
      b.sortItem('把 A2:C12 先依「部門」由小到大排序，同部門再依「業績」由大到小（第一列是標題）。', pts, 'A3:C12', [{ c: 1, desc: false }, { c: 2, desc: true }]);
      return b.build();
    },
  },
];

export const skillOf = (k: string | undefined) => SKILLS.find((s) => s.key === k);
export const groupOfSkill = (s: Skill) => SKILL_GROUPS.find((g) => g.key === s.group)!;
