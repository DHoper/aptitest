/** Excel 實作試題：參考公式全對要滿分、空白與直接打數值要 0 分、題目算不出錯誤值 */
import assert from 'node:assert/strict';
import { PAPERS, grade, solved } from '../src/features/worksim/papers';
import { Sheet, display, isErr } from '../src/features/worksim/sheet/engine';

for (const p of PAPERS) {
  for (let seed = 1; seed <= 150; seed++) {
    const b = p.build(seed);
    const full = solved(b);
    for (const it of b.items) for (const a of it.cells) assert.ok(!isErr(full.value(a)), `${p.code} 種子 ${seed} ${a} 算出錯誤值 ${display(full.value(a))}`);
    const g = grade(b, full);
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
  const b = PAPERS[0].build(7);
  const s = solved(b);
  s.set('F3', '=SUM(B3:D3)');
  const g = grade(b, s);
  assert.equal(g[0].score, Math.round(15 * 7 / 8));
  assert.equal(g[3].score, 15, '排名用的是考生自己的合計，公式對就給分');
}
// 沒用規定的函數：例如排名用 COUNTIF 算也不行
{
  const b = PAPERS[0].build(3);
  const s = solved(b);
  for (let r = 3; r <= 10; r++) s.set(`I${r}`, `=COUNTIF($F$3:$F$10,">"&F${r})+1`);
  const g = grade(b, s);
  assert.equal(g[3].score, 0);
  assert.match(g[3].notes.join(), /RANK/);
}
// 忘了絕對參照：往下複製後算錯
{
  const b = PAPERS[1].build(5);
  const s = solved(b);
  for (let r = 3; r <= 14; r++) s.set(`C${r}`, `=VLOOKUP(B${r},I${r}:K${r + 7},2,FALSE)`);
  assert.ok(grade(b, s)[0].score < 15);
}
console.log('Excel 實作試題：全部通過');
