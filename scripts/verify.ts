// 大量產生每一種題目，檢查：選項不重複、答案在範圍內、只有一個選項符合規則。
import { Rng, type Question } from '../src/engine/core';
import { SECTIONS, buildSection } from '../src/gen/sections';
import { foldNet, VALID_VIEWS } from '../src/gen/spatial';
import { seriesAnswers } from '../src/gen/numeric';
import { ANALOGIES, SYNONYMS } from '../src/gen/verbal';

let fails = 0;
const fail = (m: string) => { fails++; if (fails < 30) console.error('✗', m); };
const ok = (m: string) => console.log('✓', m);

// 1. 每一份分測驗連出 300 份
const typeCount: Record<string, number> = {};
for (const def of SECTIONS) {
  const t0 = Date.now();
  for (let seed = 1; seed <= 300; seed++) {
    let qs: Question[];
    try { qs = buildSection(def, new Rng(seed * 7919 + def.key.length)); } catch (e) { fail(`${def.name} seed ${seed}: ${(e as Error).message}`); continue; }
    for (const q of qs) {
      typeCount[q.type] = (typeCount[q.type] ?? 0) + 1;
      if (q.options.length !== q.optionKeys.length) fail(`${q.id} 選項與代號數量不符`);
      if (new Set(q.optionKeys).size !== q.optionKeys.length) fail(`${q.id} 有重複選項 ${q.optionKeys}`);
      if (q.answer < 0 || q.answer >= q.options.length) fail(`${q.id} 答案超出範圍`);
      if (q.options.length < 2) fail(`${q.id} 選項太少`);
      if (!q.explain || !q.prompt) fail(`${q.id} 缺少題目或解析`);
      if (q.prompt.includes('?') || q.prompt.includes('？？')) fail(`${q.id} 題目用語`);
      if (q.type === '數字推理') {
        const xs = (q.stem as any).props.cells.filter((c: any) => c).map((c: any) => Number(c.props.children));
        const fits = seriesAnswers(xs);
        if (fits.size !== 1 || !fits.has(Number(q.optionKeys[q.answer]))) fail(`${q.id} 數列 ${xs} 有多種解 ${[...fits]}`);
        if (q.optionKeys.some((k, i) => i !== q.answer && fits.has(Number(k)))) fail(`${q.id} 干擾選項也符合規律`);
      }
    }
  }
  ok(`${def.name}：300 份 × ${def.count} 題，${Date.now() - t0} ms`);
}
console.log('  各題型產生數量：', typeCount);

// 2. 正方體摺疊：用已知的十字形展開圖核對
{
  // 十字形：中間 C，上 U、下 D、左 L、右 R，D 下面再接一格 X
  const cells: [number, number][] = [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2], [3, 1]];
  const f = foldNet(cells);
  const opp = (a: string, b: string) => ({ E: 'W', W: 'E', N: 'S', S: 'N', T: 'B', B: 'T' } as Record<string, string>)[a] === b;
  if (!opp(f[1], f[2])) fail('十字形：上下兩格應該是相對面');
  if (!opp(f[3], f[4])) fail('十字形：左右兩格應該是相對面');
  if (!opp(f[0], f[5])) fail('十字形：中間和最下面應該是相對面');
  // 圖案朝外摺好，中間朝向自己時：上面那格在上、右邊那格在右
  if (!VALID_VIEWS.some(([u, fr, r]) => u === f[1] && fr === f[0] && r === f[4])) fail('十字形：上、中、右的方向不對');
  if (VALID_VIEWS.some(([u, fr, r]) => u === f[1] && fr === f[4] && r === f[0])) fail('十字形：鏡像竟然也合法');
  if (VALID_VIEWS.length !== 24) fail('正方體擺法應該有 24 種');
  ok('正方體摺疊：十字形展開圖的相對面與方向正確');
}

// 3. 語文題庫：選項不重複、沒有和題目同一個詞
for (const [a, b, c, ans, wrong] of ANALOGIES) {
  const all = [ans, ...wrong];
  if (new Set(all).size !== 4) fail(`類比 ${a}：${b} 選項重複`);
  if (all.includes(c)) fail(`類比 ${a}：${b} 選項含題目詞`);
}
for (const [w, ans, wrong] of SYNONYMS) {
  const all = [ans, ...wrong];
  if (new Set(all).size !== 4 || all.includes(w)) fail(`同義 ${w} 選項有問題`);
}
ok(`語文題庫：類比 ${ANALOGIES.length} 題、同義 ${SYNONYMS.length} 題`);

if (fails) { console.error(`\n共 ${fails} 個問題`); process.exit(1); }
console.log('\n全部通過');
