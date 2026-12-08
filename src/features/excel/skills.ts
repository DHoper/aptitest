import { Rng } from '../../engine/core';
import { Builder, people, type BuiltPaper } from '../worksim/papers';
import { addr } from '../worksim/sheet/engine';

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
function table(b: Builder, title: string, head: string[], rows: (string | number)[][], opt: { col?: number; row?: number; fmt?: Record<number, 'int' | 'date' | 'pct' | 'dec1'> } = {}) {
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
];

export const skillOf = (k: string | undefined) => SKILLS.find((s) => s.key === k);
export const groupOfSkill = (s: Skill) => SKILL_GROUPS.find((g) => g.key === s.group)!;
