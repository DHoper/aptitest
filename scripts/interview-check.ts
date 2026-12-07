/**
 * 模擬面試流程檢查（模擬模式）：不論求職者怎麼回答，都會收尾、換求職者提問、最後結束。
 *   npx tsx scripts/interview-check.ts
 */
import assert from 'node:assert/strict';
import worker from '../worker/src/index';
import { invented, quoted } from '../worker/src/grounding';
import { inventsFacts, paceOf, repeats, stateOf, wandering } from '../worker/src/flow';
import { talkMessages } from '../worker/src/prompts';
import { LIMITS, type Turn, type TurnRequest } from '../shared/ai';

const profile = { role: '設備工程師', track: 'fab' as const, seniority: 'fresh' as const, resume: '', job: '做二休二' };
const post = async (path: string, body: unknown) => {
  const res = await worker.fetch(new Request(`http://x${path}`, { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: JSON.stringify(body) }), { MOCK: '1' });
  assert.equal(res.status, 200);
  return res.json() as Promise<Record<string, any>>;
};
const people: Record<string, (n: number) => string> = {
  具體: (n) => `我在實習的第 ${n} 週負責機台保養，發現異常就先停機回報工程師。`, 籠統: () => '就照著做。', 沉默: () => '', 一直提問: () => '請問起薪多少？',
};
for (const kind of ['manager', 'hr'] as const) for (const [name, say] of Object.entries(people)) {
  const turns: Turn[] = [];
  let done = false;
  while (!done && turns.length <= LIMITS.turns) {
    const r = await post('/v1/interview/turn', { profile, setup: { kind }, turns });
    done = r.done;
    if (!done) { assert.ok(r.question, name); turns.push({ q: r.question, a: r.reverse && name !== '一直提問' ? '沒有了，謝謝' : say(turns.length), reverse: r.reverse }); }
  }
  assert.ok(done, `${kind}/${name} 沒有結束`);
  assert.ok(turns.some((t) => t.reverse), `${kind}/${name} 沒有換求職者提問`);
  const rep = await post('/v1/interview/report', { profile, setup: { kind }, turns });
  assert.equal(rep.questions.length, turns.length);
}
// 一直閒聊：第三次就結束
{
  const turns: Turn[] = [];
  let done = false;
  while (!done && turns.length < 10) {
    const r = await post('/v1/interview/turn', { profile, setup: { kind: 'hr' }, turns });
    if (r.off) turns.at(-1)!.off = true;
    done = r.done;
    if (!done) turns.push({ q: r.question, a: '講個笑話', reverse: r.reverse });
  }
  assert.ok(done && turns.length === 3, `閒聊 ${turns.length} 次才結束`);
}
const req = (n: number, reverse = false): TurnRequest => ({ profile, setup: { kind: 'hr' }, turns: Array.from({ length: n }, (_, i) => ({ q: `問題${i}`, a: `回答${i}`, reverse })) });
// 對方剛說的話一定在最後一則
assert.ok(talkMessages(req(3), 'talk').at(-1)!.content.includes('回答2'));
assert.ok(!wandering(req(3), true) && !wandering(req(9), false));
// 剛開始不會突然收尾；求職者要結束就結束
assert.equal(stateOf(req(2), paceOf(req(2)), 'wrap'), 'talk');
assert.equal(stateOf(req(2), paceOf(req(2)), 'end'), 'end');
assert.ok(repeats('你可以說說實習做了什麼嗎？', { ...req(0), turns: [{ q: '你可以說說實習做了什麼嗎', a: '' }] }));
assert.ok(inventsFacts('新人訓練一到兩個月。', ''));
assert.ok(!inventsFacts('這個我沒辦法確定。', ''));
// 回饋的正確性檢查
const said = '我在實習的時候，就是負責機台的保養，然後有異常就先停機回報工程師。';
assert.ok(quoted('有異常就先停機回報工程師', said));
assert.ok(quoted('有異常就停機回報工程師', said), '省略一兩個字仍算引用');
assert.ok(!quoted('每天記錄溫度和壓力', said), '沒說過的話不算引用');
assert.ok(!quoted('', said));
assert.deepEqual(invented('我實習時負責機台保養，遇到異常會先停機回報。', said), []);
assert.deepEqual(invented('我負責【請補充：保養的項目，例如 PM 檢查】，做了【請補充：多久，例如 3 個月】。', said), [], '提示裡的例子不算');
assert.deepEqual(invented('我實習 6 個月，用 SPC 系統記錄數據。', said).sort(), ['6', 'SPC'].sort());
assert.deepEqual(invented('我做了兩年。', said), ['兩年']);
assert.deepEqual(invented('我做了兩年。', '做了兩年倉管'), []);
// 單題回饋與報告：模擬模式也要通過檢查，欄位都在
{
  const f = await post('/v1/answer-feedback', { profile, question: '說說你的實習經驗', answer: said });
  assert.ok(f.strengths.length && f.revised);
}
// 履歷健檢：職缺要求出自職缺原文、修改建議出自履歷原文
{
  const resume = '2019-2023 某某大學環境工程學系。曾在便利商店擔任門市人員三年，負責收銀、盤點與排班。具備 Excel 基礎能力，持有普通小型車駕照。大學專題研究校園廢水的採樣與水質分析，負責記錄數據與整理報告。';
  const job = '工作內容：協助品質檢驗與異常追蹤。條件要求：理工相關科系；熟悉 Excel；可配合輪班。';
  const r = await post('/v1/resume-check', { profile: { ...profile, role: '品保助理工程師', resume, job } });
  assert.equal(r.reqs.length, 1);
  assert.equal(r.edits.length, 1);
  assert.ok(r.dims.length === 4 && r.questions.length);
  const res = await worker.fetch(new Request('http://x/v1/resume-check', { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: JSON.stringify({ profile: { ...profile, resume: '太短' } }) }), { MOCK: '1' });
  assert.equal(res.status, 400, '履歷太短不呼叫 AI');
}
console.log('模擬面試流程：全部通過');
