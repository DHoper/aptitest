/**
 * 模擬面試流程檢查：用模擬模式跑各種求職者，確認一定會問完主問題、追問有上限、最後會反問並結束。
 *   npx tsx scripts/interview-check.ts
 */
import assert from 'node:assert/strict';
import worker from '../worker/src/index';
import { buildPlan, decide, inventsFacts } from '../worker/src/flow';
import { LIMITS, type Turn, type TurnRequest } from '../shared/ai';

const profile = { role: '設備工程師', track: 'fab' as const, seniority: 'fresh' as const, resume: '', job: '做二休二，日夜輪調' };
const post = async (path: string, body: unknown) => {
  const res = await worker.fetch(new Request(`http://x${path}`, { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: JSON.stringify(body) }), { MOCK: '1' });
  assert.equal(res.status, 200);
  return res.json() as Promise<Record<string, any>>;
};
const LONG = '我在實習的時候負責機台保養，每天記錄壓力和溫度，發現異常就先停機回報工程師再一起處理。';
const people: Record<string, (t: Turn[]) => string> = {
  具體: () => LONG, 籠統: () => '就照著做。', 沉默: () => '', 一直問題意: () => '可以再說一次嗎？',
};
let runs = 0;
for (const kind of ['manager', 'hr'] as const) for (const style of ['easy', 'normal', 'strict'] as const) for (const total of [3, 5, 8]) for (const [name, say] of Object.entries(people)) {
  const id = `${kind}/${style}/${total}/${name}`;
  const setup = { kind, style, total };
  const turns: Turn[] = [];
  let plan: string[] = [];
  let done = false;
  for (let i = 0; i <= LIMITS.turns && !done; i++) {
    const r = await post('/v1/interview/turn', { profile, setup, turns, plan });
    if (r.plan) { plan = r.plan; assert.equal(new Set(plan).size, total - 1, id); }
    done = r.done;
    if (!done) turns.push({ q: r.question, a: say(turns), followUp: r.followUp, reverse: !!r.reverse });
  }
  assert.ok(done, `${id} 沒有結束`);
  const main = turns.filter((t) => !t.followUp && !t.reverse);
  assert.equal(main.length, total, `${id} 主問題數 ${main.length}`);
  plan.forEach((p) => assert.ok(main.some((t) => t.q.includes(p)), `${id} 沒問到「${p}」`));
  assert.ok(turns.some((t) => t.reverse), `${id} 沒有反問`);
  const rep = await post('/v1/interview/report', { profile, setup, turns });
  assert.equal(rep.questions.length, turns.length, id);
  runs++;
}

// 職缺有輪班：主管 3 題也一定問到工作條件；重複的面向只留一個
const req = (kind: 'manager' | 'hr'): TurnRequest => ({ profile, setup: { kind, total: 3 }, turns: [] });
assert.ok(buildPlan(req('manager'), [{ area: 'problem', ask: 'a' }, { area: 'problem', ask: 'b' }]).some((p) => p.startsWith('工作條件')));
assert.ok(buildPlan(req('hr'), []).some((p) => p.startsWith('求職動機')));
// 追問過的題目，再籠統也要換題
assert.equal(decide({ ...req('manager'), turns: [{ q: 'a', a: 'b', followUp: false }, { q: 'a', a: 'b', followUp: true }] }, { type: 'vague', hook: '' }).kind, 'next');
assert.ok(inventsFacts('新人訓練一到兩個月', ''));
assert.ok(!inventsFacts('這個之後會再跟你說明', ''));
console.log(`模擬面試流程：${runs} 場全部通過`);
