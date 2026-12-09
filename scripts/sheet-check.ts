/** 試算表計算核心：公式結果要和 Excel 一致 */
import assert from 'node:assert/strict';
import { Sheet, display, isErr, shiftFormula, type Value } from '../src/features/worksim/sheet/engine';

const s = new Sheet(12, 30, {
  A1: '品名', B1: '數量', C1: '單價',
  A2: '筆', B2: '10', C2: '15',
  A3: '紙', B3: '3', C3: '120',
  A4: '尺', B4: '', C4: '30',
  A5: '筆記本', B5: '5', C5: '45.5',
  B6: '文字',
  E1: '代號', F1: '名稱', G1: '價格',
  E2: 'A01', F2: '鉛筆', G2: '8',
  E3: 'A02', F3: '橡皮', G3: '12',
  E4: 'B01', F4: '直尺', G4: '25',
  H1: '0', H2: '60', H3: '70', H4: '80', H5: '90',
  I1: '丁', I2: '丙', I3: '乙', I4: '甲', I5: '優',
});
const v = (f: string): Value => { const t = s.clone(); t.set('K30', f); return t.value('K30'); };
const eq = (f: string, want: Value) => { const got = v(f); assert.deepEqual(isErr(got) ? got.code : got, want, `${f} → ${String(got)}，應為 ${String(want)}`); };

// 算術與優先順序（照 Excel）
eq('=1+2*3', 7);
eq('=(1+2)*3', 9);
eq('=-2^2', 4);
eq('=2^3^2', 64);
eq('=10/4', 2.5);
eq('=50%', 0.5);
eq('=200*5%', 10);
eq('=1/0', '#DIV/0!');
eq('="a"&"b"&1', 'ab1');
eq('=B4+1', 1);
eq('=B6+1', '#VALUE!');
eq('=B2>C2', false);
eq('="a"="A"', true);
eq('=1<"a"', true);
// 統計
eq('=SUM(B2:B6)', 18);
eq('=SUM(B2:B6,2,"3")', 23);
eq('=AVERAGE(B2:B6)', 6);
eq('=MAX(C2:C5)', 120);
eq('=MIN(C2:C5)', 15);
eq('=COUNT(B2:B6)', 3);
eq('=COUNTA(B2:B6)', 4);
eq('=AVERAGE(B4)', '#DIV/0!');
// 四捨五入
eq('=ROUND(2.5,0)', 3);
eq('=ROUND(-2.5,0)', -3);
eq('=ROUND(1.005,2)', 1.01);
eq('=ROUND(1234.5678,-2)', 1200);
eq('=ROUNDUP(1.21,1)', 1.3);
eq('=ROUNDDOWN(-1.29,1)', -1.2);
eq('=INT(-1.5)', -2);
eq('=MOD(-3,2)', 1);
// 邏輯
eq('=IF(B2>=10,"達標","未達標")', '達標');
eq('=IF(B3>=10,"達標","未達標")', '未達標');
eq('=IF(B3>=10,"達標")', false);
eq('=IF(AND(B2>5,C2<20),1,0)', 1);
eq('=IF(OR(B3>5,C3<20),1,0)', 0);
eq('=IFERROR(1/0,"無")', '無');
// 條件
eq('=COUNTIF(B2:B6,">=5")', 2);
eq('=COUNTIF(A2:A5,"筆")', 1);
eq('=COUNTIF(A2:A5,"筆*")', 2);
eq('=COUNTIF(A2:A5,"<>筆")', 3);
eq('=COUNTIF(B2:B6,"")', 1);
eq('=COUNTIF(B2:B6,10)', 1);
eq('=SUMIF(A2:A5,"筆*",C2:C5)', 60.5);
eq('=SUMIF(C2:C5,">20")', 195.5);
eq('=COUNTIFS(B2:B5,">3",C2:C5,"<50")', 2);
eq('=SUMIFS(C2:C5,B2:B5,">3",C2:C5,"<50")', 60.5);
eq('=AVERAGEIF(A2:A5,"筆*",C2:C5)', 30.25);
// 查表
eq('=VLOOKUP("A02",E2:G4,2,FALSE)', '橡皮');
eq('=VLOOKUP("A02",E2:G4,3,0)', 12);
eq('=VLOOKUP("a02",E2:G4,3,FALSE)', 12);
eq('=VLOOKUP("C01",E2:G4,2,FALSE)', '#N/A');
eq('=VLOOKUP("A02",E2:G4,4,FALSE)', '#REF!');
eq('=VLOOKUP(75,H1:I5,2,TRUE)', '乙');
eq('=VLOOKUP(75,H1:I5,2)', '乙');
eq('=VLOOKUP(95,H1:I5,2)', '優');
eq('=VLOOKUP(-1,H1:I5,2)', '#N/A');
eq('=INDEX(E2:G4,2,3)', 12);
eq('=MATCH("B01",E2:E4,0)', 3);
eq('=INDEX(F2:F4,MATCH("B01",E2:E4,0))', '直尺');
// 排名（同分同名次，下一名跳號）
s.set('J1', '90'); s.set('J2', '85'); s.set('J3', '90'); s.set('J4', '70');
eq('=RANK(J2,J1:J4)', 3);
eq('=RANK(J1,J1:J4)', 1);
eq('=RANK.EQ(J4,J1:J4,1)', 1);
eq('=RANK(J4,$J$1:$J$4)', 4);
// 文字
eq('=LEFT("台北市",2)', '台北');
eq('=RIGHT("A0123",3)', '123');
eq('=MID("ABCDE",2,3)', 'BCD');
eq('=LEN("求職")', 2);
// 其他
eq('=VALUE("2019")+1', 2020);
eq('=MID("TP-2019-037",4,4)', '2019');
eq('=2026-MID("TP-2019-037",4,4)', 7);
eq('=UPPER("ab")&LOWER("CD")', 'ABcd');
eq('=SUMPRODUCT(B2:B3,C2:C3)', 510);
// 錯誤
eq('=SUMM(B2:B5)', '#NAME?');
eq('=abc', '#NAME?');
eq('=SUM(B2:B5', '#NAME?');
assert.match(new Sheet(5, 5, { A1: '=SUM（B1）' }).parseError('A1') ?? '', /全形/);
const c = new Sheet(5, 5, { A1: '=B1+1', B1: '=A1+1' });
assert.equal(display(c.value('A1')), '循環參照');
const self = new Sheet(5, 5, { A1: '=SUM(A1:A3)' });
assert.equal(display(self.value('A1')), '循環參照');
// 輸入的數字
assert.equal(new Sheet(2, 2, { A1: '1,200' }).value('A1'), 1200);
assert.equal(new Sheet(2, 2, { A1: '15%' }).value('A1'), 0.15);
assert.equal(new Sheet(2, 2, { A1: '0912' }).value('A1'), 912);
// 複製公式
assert.equal(shiftFormula('=SUM(B2:D2)', 0, 1), '=SUM(B3:D3)');
assert.equal(shiftFormula('=B2*$C$1', 0, 3), '=B5*$C$1');
assert.equal(shiftFormula('=B$2+$B2', 1, 1), '=C$2+$B3');
assert.equal(shiftFormula('=VLOOKUP(A2,$E$2:$G$4,2,FALSE)', 0, 1), '=VLOOKUP(A3,$E$2:$G$4,2,FALSE)');
assert.equal(shiftFormula('=IF(F3>="A1","B2",LOG10(A1))', 0, 1), '=IF(F4>="A1","B2",LOG10(A2))');
assert.equal(shiftFormula('=RANK.EQ(F3,$F$3:$F$10)', 0, 2), '=RANK.EQ(F5,$F$3:$F$10)');
assert.equal(shiftFormula('=A2', 0, -2), '=#REF!');
// 顯示
assert.equal(display(1234.5, 'int'), '1,235');
assert.equal(display(0.1234, 'pct1'), '12.3%');
assert.equal(display(0.1, 'general'), '0.1');
assert.equal(display(0.1 + 0.2, 'general'), '0.3');
assert.equal(display(2 / 3, 'general'), '0.6666666667');
// 日期與新函數
{
  const t = new Sheet(8, 12, {
    A1: '2026/12/08', A2: '2026-01-31', A3: '2024/02/29', A4: '2026/12/25', A5: '2027/1/1',
    B1: '  王 小明 ', B2: '1,200 元', B3: 'TP-0042', B4: 'apple pie',
    C1: '甲', C2: '乙', C3: '甲', D1: '10', D2: '20', D3: '30',
  });
  const v = (f: string) => { t.set('H1', f); return t.value('H1'); };
  assert.equal(t.value('A1'), 46364, '2026/12/08 的序列值');
  assert.equal(display(46364, 'date'), '2026/12/08');
  assert.equal(v('=DATE(2026,12,8)'), 46364);
  assert.equal(v('=DATE(2026,13,1)'), v('=DATE(2027,1,1)'), 'DATE 月份進位');
  assert.equal(v('=YEAR(A1)'), 2026); assert.equal(v('=MONTH(A1)'), 12); assert.equal(v('=DAY(A1)'), 8);
  assert.equal(display(v('=EDATE(A2,1)'), 'date'), '2026/02/28', 'EDATE 月底');
  assert.equal(display(v('=EDATE(A3,12)'), 'date'), '2025/02/28');
  assert.equal(display(v('=EOMONTH(A1,0)'), 'date'), '2026/12/31');
  assert.equal(v('=WEEKDAY(A1)'), 3, '2026/12/08 是星期二');
  assert.equal(v('=WEEKDAY(A1,2)'), 2);
  assert.equal(v('=NETWORKDAYS(A1,A4)'), 14);
  assert.equal(v('=NETWORKDAYS(A1,A4,A4)'), 13, '扣掉假日');
  assert.equal(v('=DATEDIF(A3,A1,"Y")'), 2);
  assert.equal(v('=DATEDIF(A3,A1,"M")'), 33);
  assert.equal(v('=DATEDIF(A2,A1,"D")'), 311);
  assert.equal(v('=A4-A1'), 17, '日期相減是天數');
  assert.equal(v('=XLOOKUP("乙",C1:C3,D1:D3)'), 20);
  assert.equal(v('=XLOOKUP("丙",C1:C3,D1:D3,"查無")'), '查無');
  assert.equal(display(v('=XLOOKUP("丙",C1:C3,D1:D3)')), '#N/A');
  assert.equal(v('=TRIM(B1)'), '王 小明');
  assert.equal(v('=VALUE(SUBSTITUTE(SUBSTITUTE(B2,",","")," 元",""))'), 1200);
  assert.equal(v('=SUBSTITUTE("a-b-c","-","/",2)'), 'a-b/c');
  assert.equal(v('=FIND("-",B3)'), 3);
  assert.equal(v('=MID(B3,FIND("-",B3)+1,10)'), '0042');
  assert.equal(display(v('=FIND("x",B3)')), '#VALUE!');
  assert.equal(v('=SEARCH("tp",B3)'), 1);
  assert.equal(v('=PROPER(B4)'), 'Apple Pie');
  assert.equal(v('=MAXIFS(D1:D3,C1:C3,"甲")'), 30);
  assert.equal(v('=MINIFS(D1:D3,C1:C3,"甲")'), 10);
  assert.equal(v('=AVERAGEIFS(D1:D3,C1:C3,"甲")'), 20);
  assert.equal(v('=IFS(D2>25,"高",D2>15,"中",TRUE,"低")'), '中');
  assert.equal(v('=TEXTJOIN("、",TRUE,C1:C3)'), '甲、乙、甲');
  assert.equal(v('=TEXT(A1,"yyyy/mm/dd")'), '2026/12/08');
  assert.equal(v('=TEXT(1234.5,"#,##0")'), '1,235');
  assert.equal(v('=TEXT(0.256,"0.0%")'), '25.6%');
  assert.equal(v('=ISNUMBER(B2)'), false);
  assert.equal(v('=IFNA(XLOOKUP("丙",C1:C3,D1:D3),0)'), 0);
  assert.equal(v('=SUMIFS(D1:D3,A1:A3,">="&DATE(2026,1,1))'), 30, '日期條件');
  assert.equal(display(v('=WORKDAY(A1,-10)'), 'date'), '2026/11/24');
  assert.equal(display(v('=WORKDAY(A1,5)'), 'date'), '2026/12/15');
  assert.equal(v('=LARGE(D1:D3,1)'), 30); assert.equal(v('=SMALL(D1:D3,2)'), 20); assert.equal(v('=MEDIAN(D1:D3)'), 20);
  assert.equal(v('=CHOOSE(2,"甲","乙","丙")'), '乙'); assert.equal(v('=SWITCH("B","A",1,"B",2,0)'), 2);
  assert.equal(v('=REPLACE("0912345678",5,3,"***")'), '0912***678'); assert.equal(v('=REPT("★",3)'), '★★★');
  assert.equal(v('=CEILING(23,5)'), 25); assert.equal(v('=FLOOR(23,5)'), 20); assert.equal(v('=MROUND(23,5)'), 25);
  assert.equal(v('=SUBTOTAL(9,D1:D3)'), 60); assert.equal(v('=LOOKUP(25,D1:D3,C1:C3)'), '乙');
  t.set('G2', '08:30'); t.set('G3', '17:45');
  assert.equal(display(v('=G3-G2'), 'time'), '09:15'); assert.equal(v('=ROUND((G3-G2)*24,2)'), 9.25);
  assert.equal(v('=HOUR(G3)'), 17); assert.equal(v('=MINUTE(G3)'), 45); assert.equal(display(v('=TIME(9,5,0)'), 'time'), '09:05');
  assert.equal(t.value('B3'), 'TP-0042');
  t.set('G1', '12/05'); assert.equal(t.value('G1'), '12/05', '沒有年份的不當成日期');
}
console.log('試算表計算核心：全部通過');
