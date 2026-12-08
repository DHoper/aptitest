/** Excel 實作試題：參考公式全對要滿分、空白與直接打數值要 0 分、題目算不出錯誤值 */
import assert from 'node:assert/strict';
import { PAPERS, grade, solved, solvedAll } from '../src/features/worksim/papers';
import { SKILLS } from '../src/features/excel/skills';
import { Rng } from '../src/engine/core';
import { Sheet, display, isErr, sortChanges } from '../src/features/worksim/sheet/engine';

for (const p of PAPERS) {
  for (let seed = 1; seed <= 150; seed++) {
    const b = p.build(seed);
    const { sheet: full, fmt } = solvedAll(b);
    for (const it of b.items) for (const a of it.cells) assert.ok(!isErr(full.value(a)), `${p.code} 種子 ${seed} ${a} 算出錯誤值 ${display(full.value(a))}`);
    const g = grade(b, full, fmt);
    assert.equal(g.reduce((s, r) => s + r.score, 0), 100, `${p.code} 種子 ${seed} 參考公式沒有滿分：${JSON.stringify(g.filter((r) => r.score !== r.item.points).map((r) => [r.item.no, r.notes]))}`);
    const blank = new Sheet(b.cols, b.rows, b.cells);
    assert.equal(grade(b, blank).reduce((s, r) => s + r.score, 0), 0);
    // 直接把正確數值打進去：不給分
    const typed = blank.clone();
    for (const it of b.items) for (const a of it.cells) { const v = full.value(a); typed.set(a, typeof v === 'number' ? String(v) : String(v)); }
    assert.equal(grade(b, typed).reduce((s, r) => s + r.score, 0), 0, `${p.code} 打數值應該 0 分`);
    // 給的資料不能和作答格重疊
    for (const it of b.items) for (const a of it.cells) assert.ok(!b.locked.has(a), `${p.code} ${a} 同時是資料與作答格`);
  }
}
// 前一題錯，後一題公式正確仍給分
{
  const b = PAPERS.find((p) => p.id === 'sales')!.build(7);
  const s = solved(b);
  s.set('F3', '=SUM(B3:D3)');
  const g = grade(b, s);
  assert.equal(g[0].score, Math.round(15 * 7 / 8));
  assert.equal(g[3].score, 15, '排名用的是考生自己的合計，公式對就給分');
}
// 沒用規定的函數：例如排名用 COUNTIF 算也不行
{
  const b = PAPERS.find((p) => p.id === 'sales')!.build(3);
  const s = solved(b);
  for (let r = 3; r <= 10; r++) s.set(`I${r}`, `=COUNTIF($F$3:$F$10,">"&F${r})+1`);
  const g = grade(b, s);
  assert.equal(g[3].score, 0);
  assert.match(g[3].notes.join(), /RANK/);
}
// 忘了絕對參照：往下複製後算錯
{
  const b = PAPERS.find((p) => p.id === 'orders')!.build(5);
  const s = solved(b);
  for (let r = 3; r <= 14; r++) s.set(`C${r}`, `=VLOOKUP(B${r},I${r}:K${r + 7},2,FALSE)`);
  assert.ok(grade(b, s)[0].score < 15);
}
// 不同但正確的寫法也要給分
{
  const roster = PAPERS.find((p) => p.id === 'roster')!.build(11);
  const s = solved(roster);
  for (let r = 3; r <= 14; r++) s.set(`E${r}`, `=VALUE(MID(A${r},4,4))`);
  assert.equal(grade(roster, s)[1].score, 15, '到職年用 VALUE 轉成數字也算對');
  for (let r = 3; r <= 14; r++) s.set(`F${r}`, `=VALUE(RIGHT(A${r},3))`);
  assert.ok(grade(roster, s)[2].score < 10, '序號 037 變成 37 就不對');
  const ap = PAPERS.find((p) => p.id === 'appraisal')!.build(5);
  const t = solved(ap);
  for (let r = 3; r <= 12; r++) t.set(`F${r}`, `=VLOOKUP(E${r},$I$9:$J$13,2)`);
  assert.equal(grade(ap, t)[1].score, 20, 'VLOOKUP 省略第四個參數（近似比對）也算對');
  const pay = PAPERS.find((p) => p.id === 'payroll')!.build(9);
  const u = solved(pay);
  for (let r = 3; r <= 12; r++) u.set(`I${r}`, `=SUM(F${r}:H${r})`);
  assert.equal(grade(pay, u)[3].score, 10, '實領用 SUM 也算對');
}
// 排序題與格式題
{
  const p = PAPERS.find((x) => x.id === 'stock')!;
  for (let seed = 1; seed <= 40; seed++) {
    const b = p.build(seed);
    const sortNo = b.items.findIndex((it) => it.kind === 'sort');
    const it = b.items[sortNo];
    const g0 = it.sort!;
    // 只選 C 欄（類別）排序：資料錯位
    const one = solved(b);
    for (const [a, raw] of sortChanges(one, { ...g0, c1: 2, c2: 2 }, [{ c: 2, desc: false }])) one.set(a, raw);
    assert.equal(grade(b, one)[sortNo].score, 0, '只排一欄要 0 分');
    assert.match(grade(b, one)[sortNo].notes.join(), /錯位/);
    // 只排第一層
    const lv1 = solved(b);
    for (const [a, raw] of sortChanges(lv1, g0, [g0.keys[0]])) lv1.set(a, raw);
    assert.equal(grade(b, lv1)[sortNo].score, 0, '少了第二層要 0 分');
    // 先排序（F 欄還沒算）再寫公式：第二層沒有效果，0 分
    const early = new Sheet(b.cols, b.rows, b.cells);
    for (const [a, raw] of sortChanges(early, g0, g0.keys)) early.set(a, raw);
    for (const x of b.items) for (const [a, f] of Object.entries(x.refs)) early.set(a, f);
    assert.equal(grade(b, early)[sortNo].score, 0);
    // 先寫公式再排序：公式跟著移動，其他題仍然全對
    const { sheet, fmt } = solvedAll(b);
    assert.equal(grade(b, sheet, fmt).reduce((s, r) => s + r.score, 0), 100);
    // 格式只設一部分：部分給分
    const half = { ...fmt }; for (const a of b.items.find((x) => x.want === 'pct1')!.cells.slice(0, 5)) half[a] = 'pct';
    const fr = grade(b, sheet, half).find((r) => r.item.want === 'pct1')!;
    assert.ok(fr.score > 0 && fr.score < fr.item.points);
  }
}
// 職場實務：常見錯誤要扣分、正確的不同寫法要給分
{
  const cl = PAPERS.find((x) => x.id === 'clean')!.build(4);
  const s1 = solved(cl);
  for (let r = 3; r <= 17; r++) s1.set(`E${r}`, `=A${r}`);
  assert.ok(grade(cl, s1)[0].score < 15, '沒有 TRIM 不能全對');
  const s2 = solved(cl);
  for (let r = 3; r <= 17; r++) s2.set(`F${r}`, `=VALUE(SUBSTITUTE(SUBSTITUTE(B${r},"-","")," ",""))`);
  assert.equal(grade(cl, s2)[1].score, 0, '電話轉成數值會掉 0');
  const rc = PAPERS.find((x) => x.id === 'recon')!.build(6);
  const s3 = solved(rc);
  for (let r = 3; r <= 17; r++) s3.set(`D${r}`, `=VLOOKUP(A${r},$G$3:$H$17,2,FALSE)`);
  assert.ok(grade(rc, s3)[0].score < 20, 'VLOOKUP 沒處理找不到');
  for (let r = 3; r <= 17; r++) s3.set(`D${r}`, `=IFERROR(VLOOKUP(A${r},$G$3:$H$17,2,FALSE),"未列")`);
  assert.equal(grade(rc, s3)[0].score, 20, 'IFERROR+VLOOKUP 也算對');
}
// Excel 技能練習：每個技能的參考答案全對、空白 0 分、不會算出錯誤值
for (const sk of SKILLS) {
  for (let seed = 1; seed <= 120; seed++) {
    const b = sk.build(new Rng(seed));
    const { sheet, fmt } = solvedAll(b);
    for (const it of b.items) for (const a of it.cells) assert.ok(!isErr(sheet.value(a)), `${sk.key} 種子 ${seed} ${a} 算出錯誤值 ${display(sheet.value(a))} ${it.refs[a]}`);
    const total = b.items.reduce((s, i) => s + i.points, 0);
    const g = grade(b, sheet, fmt);
    assert.equal(g.reduce((s, r) => s + r.score, 0), total, `${sk.key} 種子 ${seed} 參考答案沒有全對：${JSON.stringify(g.filter((r) => r.score !== r.item.points).map((r) => r.notes))}`);
    const blank = new Sheet(b.cols, b.rows, b.cells);
    assert.ok(grade(b, blank).reduce((s, r) => s + r.score, 0) < total, `${sk.key} 空白不能全對`);
    // 查表用的代號不能重複
    for (const col of ['A', 'F']) { const v = Array.from({ length: 6 }, (_, i) => b.cells[`${col}${i + 3}`]).filter((x) => x && /^[EP]\d+$/.test(x)); if (col === 'F') assert.equal(new Set(v).size, v.length, `${sk.key} ${col} 欄代號重複`); }
    for (const it of b.items) if (it.kind !== 'format') for (const a of it.cells) assert.ok(!b.locked.has(a), `${sk.key} ${a} 同時是資料與作答格`);
  }
}
console.log('Excel 實作試題與技能練習：全部通過');
