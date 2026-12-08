/** 工作實作的題目產生器：答案唯一、標示的錯誤和實際一致、每份排序題都排得出來 */
import assert from 'node:assert/strict';
import { newCheck, newOrder, newStock, solveOrder, runOrder } from '../src/features/worksim/gen';
let fail = 0; const t0 = Date.now(); let worst = 0;
for (let s = 1; s <= 300; s++) {
  const c = newCheck(s);
  const real = c.po.flatMap((p, i) => (['code', 'name', 'qty', 'price'] as const).filter((f) => p[f] !== c.ship[i][f]).map((f) => `${i}${f}`));
  if (real.sort().join() !== c.diffs.map((d) => `${d.row}${d.field}`).sort().join()) fail++;
  if (new Set(c.po.map((p) => p.code)).size !== c.po.length) fail++;
  const a = Date.now(); const o = newOrder(s); worst = Math.max(worst, Date.now() - a);
  if (solveOrder(o.jobs).join() !== o.order.join() || !runOrder(o.jobs, o.order, o.start).every((x) => x.ok)) fail++;
  const k = newStock(s);
  if (k.rows.some((x) => x.out > x.open + x.inn)) fail++;
}
assert.equal(fail, 0);
console.log(`工作實作：全部通過（${Date.now() - t0} ms，排序題最久 ${worst} ms）`);
