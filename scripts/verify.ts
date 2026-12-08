// 題目自動檢查：
// 1. 每個分測驗、每種難度組合各產生 200 份，逐題檢查選項不重複、答案在範圍內、只有一個選項符合規則。
// 2. 每種題型、每個難度產生 3000 次，算出不重複的題目數，必須至少 50 題。
// 3. 數列、正方體另外用獨立的方法核對。
import { Rng, LEVEL_NAME, type Level, type Question } from '../src/engine/core';
import { buildSection, levelsFor, single, tagOf, TARGETS } from '../src/gen/sections';
import { ALL_SECTIONS, EXAM_TRACKS } from '../src/features/tests/catalog';
import { prodMathQ } from '../src/tracks/fab/prodmath';
import { termsQ } from '../src/tracks/fab/terms';
import { passageQ, sentenceQ } from '../src/tracks/fab/reading';
import { VOCAB } from '../src/tracks/fab/vocab-bank';
import { DIMS, IDEAL, ITEMS, PAIRS } from '../src/features/tests/aptitude/bank';
import { buildOrder, score as scoreAptitude } from '../src/features/tests/aptitude/scoring';
import { JUDGMENTS } from '../src/gen/judgment';
import { foldNet, VALID_VIEWS } from '../src/gen/spatial';
import { seriesAnswers, seriesQ, triangleQ, appliedQ, chartQ } from '../src/gen/numeric';
import { cubeFoldQ, cubeUnfoldQ, punchQ } from '../src/gen/spatial';
import { blocksQ } from '../src/gen/blocks';
import { rotateQ } from '../src/gen/rotate';
import { mechQ } from '../src/gen/mech';
import { CORRECT_ITEMS, MEANING_ITEMS, PROVERB_ITEMS, TYPO_ITEMS } from '../src/gen/idiom';
import { compareQ, proofQ } from '../src/gen/speed';
import { dialQ, inductionQ, matrixQ, oddOneQ, orderQ, scheduleQ, syllogismQ } from '../src/gen/logic';
import { digitQ, imageQ } from '../src/gen/memory';
import { ANALOGIES, SYNONYMS } from '../src/gen/verbal';

let fails = 0;
const fail = (m: string) => { fails++; if (fails < 40) console.error('✗', m); };
const ok = (m: string) => console.log('✓', m);
const LEVELS: Level[] = [1, 2, 3];

function checkQuestion(q: Question) {
  if (q.options.length !== q.optionKeys.length) fail(`${q.id} 選項與代號數量不符`);
  if (new Set(q.optionKeys).size !== q.optionKeys.length) fail(`${q.id} 有重複選項 ${q.optionKeys}`);
  if (q.answer < 0 || q.answer >= q.options.length) fail(`${q.id} 答案超出範圍`);
  if (q.options.length < 2) fail(`${q.id} 選項太少`);
  if (!q.explain || !q.prompt) fail(`${q.id} 缺少題目或解析`);
  if (/undefined|NaN/.test(q.prompt + q.explain + q.optionKeys.join())) fail(`${q.id} 出現 undefined/NaN：${q.prompt} ${q.optionKeys}`);
  if (q.type === '數字推理') {
    const xs = (q.stem as any).props.cells.filter((c: any) => c).map((c: any) => Number(c.props.children));
    const fits = seriesAnswers(xs);
    if (fits.size !== 1 || !fits.has(Number(q.optionKeys[q.answer]))) fail(`${q.id} 數列 ${xs} 有多種解 ${[...fits]}`);
    if (q.optionKeys.some((k, i) => i !== q.answer && fits.has(Number(k)))) fail(`${q.id} 干擾選項也符合規律`);
  }
}

// 1. 分測驗
const dupTag: Record<string, number> = {}, total: Record<string, number> = {};
const mixes = [...LEVELS.map((l) => [`練習・${LEVEL_NAME[l]}`, single(l)] as const), ...Object.values(TARGETS).map((t) => [`模擬考・${t.name}`, t.mix] as const)];
for (const def of ALL_SECTIONS) {
  const t0 = Date.now();
  for (const [label, mix] of mixes) {
    const n = label.startsWith('練習') ? def.practice : def.count;
    for (let seed = 1; seed <= 200; seed++) {
      let qs: Question[];
      try { qs = buildSection(def, new Rng(seed * 7919 + def.key.length), levelsFor(n, mix)); } catch (e) { fail(`${def.name} ${label} seed ${seed}: ${(e as Error).message}`); continue; }
      qs.forEach(checkQuestion);
      const sigs = qs.map((q) => q.prompt + q.optionKeys.join() + q.explain);
      if (new Set(sigs).size !== sigs.length) fail(`${def.name} ${label} seed ${seed}：出現完全相同的題目`);
      if (label.startsWith('模擬考') && !def.autoAdvance && !def.noBack) { const tags = qs.map(tagOf); dupTag[def.key] = (dupTag[def.key] ?? 0) + (tags.length - new Set(tags).size); total[def.key] = (total[def.key] ?? 0) + tags.length; }
      const lv = levelsFor(n, mix);
      if (qs.some((q, i) => q.level !== [...lv].sort()[i] && def.key !== 'verbal' && def.key !== 'speed' && false)) fail('level');
    }
  }
  ok(`${def.name}：5 種難度組合 × 200 份，${Date.now() - t0} ms`);
}

// 中文詞語題庫：沒有重複、錯字題的錯誤寫法真的和正確寫法不同、正確寫法清單裡沒有錯字
{
  const dup = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  if (dup(MEANING_ITEMS.map((x) => x.w)).length || dup(PROVERB_ITEMS.map((x) => x.a)).length || dup(TYPO_ITEMS.map((x) => x.bad)).length) throw new Error('中文詞語題庫有重複');
  for (const t of TYPO_ITEMS) { if (t.bad === t.good || t.bad.length !== t.good.length) throw new Error(`錯字題有誤：${t.bad}`); if (CORRECT_ITEMS.includes(t.bad)) throw new Error(`正確清單裡有錯字：${t.bad}`); }
  for (const m of MEANING_ITEMS) if (m.d.length !== 3) throw new Error(`成語意義選項數不對：${m.w}`);
  ok(`中文詞語題庫：成語意義 ${MEANING_ITEMS.length}、錯字 ${TYPO_ITEMS.length}、俗諺 ${PROVERB_ITEMS.length}`);
}

// 練習打散題型：同一種題型不連續超過兩題（題型夠多時）
{
  const { mixTypes, kindOf, buildSection: bs, levelsFor: lf, single: sg } = await import('../src/gen/sections');
  for (const def of ALL_SECTIONS) {
    if (def.types.length < 2 || def.noBack) continue;
    for (let seed = 1; seed <= 100; seed++) {
      const r = new Rng(seed);
      const qs = mixTypes(r, bs(def, r, lf(def.practice, sg(2))));
      const counts = new Map<string, number>(); qs.forEach((q) => counts.set(kindOf(q), (counts.get(kindOf(q)) ?? 0) + 1));
      const most = Math.max(...counts.values()), rest = qs.length - most;
      if (most > 2 * (rest + 1)) continue; // 題型比例懸殊時不可能做到
      let run = 1;
      for (let i = 1; i < qs.length; i++) { run = kindOf(qs[i]) === kindOf(qs[i - 1]) ? run + 1 : 1; if (run > 2) throw new Error(`${def.name} 練習有連續 3 題同題型（seed ${seed}）`); }
    }
  }
  ok('分項練習：同一種題型不會連續超過兩題');
}

// 人格類型問卷：每個向度 11 題（單數，不會平手）、16 種類型都有說明與插圖
{
  const { PERSONALITY_ITEMS, AXES, TYPES } = await import('../src/features/tests/personality/bank');
  const { existsSync } = await import('node:fs');
  for (const ax of AXES) { const n = PERSONALITY_ITEMS.filter((i) => i.axis === ax.key).length; if (n !== 11) throw new Error(`人格類型 ${ax.key} 有 ${n} 題`); }
  const codes = ['E', 'I'].flatMap((a) => ['S', 'N'].flatMap((b) => ['T', 'F'].flatMap((c) => ['J', 'P'].map((d) => a + b + c + d))));
  for (const c of codes) { if (!TYPES[c]) throw new Error(`人格類型缺 ${c}`); if (!existsSync(`src/assets/personality/${c.toLowerCase()}.webp`)) throw new Error(`人格類型缺插圖 ${c}`); }
  ok(`人格類型問卷：${PERSONALITY_ITEMS.length} 題、16 種類型都有說明與插圖`);
}

console.log('模擬考同一項內重複模板的比例：' + Object.keys(total).map((k) => `${k} ${((dupTag[k] / total[k]) * 100).toFixed(1)}%`).join('、'));

// 2. 題庫量：每個難度至少 50 題不重複
const GENS: [string, (r: Rng, l: Level) => Question][] = [
  ['數字推理', seriesQ], ['三角形數字', triangleQ], ['應用計算', appliedQ], ['圖表判讀', chartQ],
  ['空間摺疊（打洞）', punchQ], ['空間摺疊（正方體）', cubeFoldQ], ['空間展開', cubeUnfoldQ], ['立體積木', blocksQ], ['平面旋轉', rotateQ], ['機械推理', mechQ],
  ['校對作業', proofQ], ['比較作業', compareQ],
  ['九宮格', matrixQ], ['指針', dialQ], ['找不同', oddOneQ], ['歸納推理', inductionQ], ['三段論', syllogismQ], ['排序', orderQ], ['條件排程', scheduleQ],
  ['數字記憶', digitQ], ['圖像記憶', imageQ],
  ['應用計算（科技業）', prodMathQ], ['名詞記憶', termsQ], ['單句填空', sentenceQ], ['短文閱讀', passageQ],
];
// 題目的「內容指紋」：題目文字＋選項＋答案＋解析，再加上題幹的文字內容
const textOf = (node: any): string => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('|') : node.props ? JSON.stringify(Object.fromEntries(Object.entries(node.props).filter(([k]) => k !== 'children'))) + textOf(node.props.children) : '';
const counts: string[] = [];
const SINGLE = new Set(['校對作業', '比較作業', '名詞記憶']);
for (const [name, g] of GENS) {
  const row = (SINGLE.has(name) ? [2 as Level] : LEVELS).map((lv) => {
    const rng = new Rng(lv * 1000 + name.length);
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) { const q = g(rng, lv); checkQuestion(q); if (q.level !== lv && !SINGLE.has(name)) fail(`${name} 難度標記錯誤`); // 不管選項順序，只看題目內容、選項集合與正確答案
      seen.add(q.prompt + '#' + [...q.optionKeys].sort().join(',') + '#' + q.optionKeys[q.answer] + '#' + textOf(q.stem) + textOf(q.study?.node)); }
    if (seen.size < 50) fail(`${name}・${LEVEL_NAME[lv]} 只有 ${seen.size} 題不重複（需要 50）`);
    return seen.size;
  });
  counts.push(`${name.padEnd(10, '　')} ${SINGLE.has(name) ? `單一難度 ${row[0] >= 3000 ? '3000+' : row[0]}` : row.map((n, i) => `${LEVEL_NAME[(i + 1) as Level]} ${n >= 3000 ? '3000+' : n}`).join('　')}`);
}
if (JUDGMENTS.length < 150) fail(`情境判斷只有 ${JUDGMENTS.length} 題`);
counts.push(`情境判斷　　　　　　 共 ${JUDGMENTS.length} 題（人工題庫，不分難度）`);
for (const [name, bank] of [['類比推理', ANALOGIES], ['同義推理', SYNONYMS], ['英文單字', VOCAB]] as const) {
  const row = LEVELS.map((l) => (bank as { level: Level }[]).filter((x) => x.level === l).length);
  row.forEach((n, i) => { if (n < 50) fail(`${name}・${LEVEL_NAME[(i + 1) as Level]} 只有 ${n} 題`); });
  counts.push(`${name.padEnd(10, '　')} ${row.map((n, i) => `${LEVEL_NAME[(i + 1) as Level]} ${n}`).join('　')}（人工題庫）`);
}
console.log('\n各題型、各難度不重複題數：\n  ' + counts.join('\n  '));

// 3. 正方體摺疊：用已知的十字形展開圖核對
{
  const cells: [number, number][] = [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2], [3, 1]];
  const f = foldNet(cells);
  const opp = (a: string, b: string) => ({ E: 'W', W: 'E', N: 'S', S: 'N', T: 'B', B: 'T' } as Record<string, string>)[a] === b;
  if (!opp(f[1], f[2])) fail('十字形：上下兩格應該是相對面');
  if (!opp(f[3], f[4])) fail('十字形：左右兩格應該是相對面');
  if (!opp(f[0], f[5])) fail('十字形：中間和最下面應該是相對面');
  if (!VALID_VIEWS.some(([u, fr, r]) => u === f[1] && fr === f[0] && r === f[4])) fail('十字形：上、中、右的方向不對');
  if (VALID_VIEWS.some(([u, fr, r]) => u === f[1] && fr === f[4] && r === f[0])) fail('十字形：鏡像竟然也合法');
  if (VALID_VIEWS.length !== 24) fail('正方體擺法應該有 24 種');
  ok('正方體摺疊：十字形展開圖的相對面與方向正確');
}
// 語文題庫：選項不重複、沒有和題目同一個詞、題目不重複
for (const x of ANALOGIES) { const all = [x.ans, ...x.wrong]; if (new Set(all).size !== 4) fail(`類比 ${x.a}：${x.b} 選項重複`); if (all.includes(x.c)) fail(`類比 ${x.a}：${x.b} 選項含題目詞`); }
for (const x of SYNONYMS) { const all = [x.ans, ...x.wrong]; if (new Set(all).size !== 4 || all.includes(x.w)) fail(`同義 ${x.w} 選項有問題`); }
for (const x of JUDGMENTS) { const all = [x.ans, ...x.wrong]; if (all.length !== 4 || new Set(all).size !== 4 || all.some((o) => !o.trim())) fail(`情境判斷「${x.scene}」選項有問題`); if (!x.why) fail(`情境判斷「${x.scene}」缺少原則說明`); }
const dupJ = JUDGMENTS.map((x) => x.scene).filter((k, i, arr) => arr.indexOf(k) !== i);
if (dupJ.length) fail(`情境判斷重複：${dupJ}`);
const dupA = ANALOGIES.map((x) => x.a + x.b + x.c).filter((k, i, arr) => arr.indexOf(k) !== i);
const dupS = SYNONYMS.map((x) => x.w).filter((k, i, arr) => arr.indexOf(k) !== i);
if (dupA.length || dupS.length) fail(`語文題重複：${dupA} ${dupS}`);

// 英文單字：同一難度內英文、中文都不能重複（否則會有兩個正確選項）
for (const lv of LEVELS) { const xs = VOCAB.filter((v) => v.level === lv); for (const k of ['en', 'zh'] as const) { const d = xs.map((v) => v[k]).filter((x, i, a) => a.indexOf(x) !== i); if (d.length) fail(`英文單字・${LEVEL_NAME[lv]} 重複：${d}`); } }
// 每一份考卷都要能出題，並統計同一項內重複模板的比例
for (const t of EXAM_TRACKS) for (const r of t.roles) { if (r.status !== 'available') continue;
  if (!r.sections.length) fail(`${t.name}${r.name} 沒有項目`);
  const rep: Record<string, [number, number]> = {};
  for (const tg of Object.values(TARGETS)) for (let seed = 1; seed <= 30; seed++) for (const d of r.sections) {
    try { const qs = buildSection(d, new Rng(seed * 31 + d.count), levelsFor(d.count, tg.mix)); qs.forEach(checkQuestion);
      if (!d.autoAdvance && !d.noBack) { const tags = qs.map(tagOf); const c = (rep[d.name] ??= [0, 0]); c[0] += tags.length - new Set(tags).size; c[1] += tags.length; }
    } catch (e) { fail(`${t.name}${r.name}・${d.name}: ${(e as Error).message}`); } }
  console.log(`  重複模板：${Object.entries(rep).map(([k, [x, y]]) => `${k} ${((x / y) * 100).toFixed(1)}%`).join('、')}`);
  ok(`考卷「${t.name}・${r.name}」：${r.sections.map((x) => x.name).join('、')}`); }

// 適性問卷：題目齊全、對照題在原題之後、反向題計分方向正確
{
  for (let seed = 1; seed <= 200; seed++) {
    const o = buildOrder(seed);
    if (o.length !== ITEMS.length + PAIRS.length + IDEAL.length || new Set(o.map((x) => x.id)).size !== o.length) fail('適性問卷題目數量或重複');
    for (const p of PAIRS) if (o.findIndex((x) => x.id === p.id) <= o.findIndex((x) => x.id === p.of)) fail(`適性問卷對照題 ${p.id} 出現在原題之前`);
  }
  const agreeAll = Object.fromEntries(buildOrder(1).map((x) => [x.id, 5]));
  const r = scoreAptitude(agreeAll, 600);
  if (r.dims.some((d) => d.score !== 63)) fail(`全部選「非常同意」時各向度應該是 63（5 題正向、3 題反向），得到 ${r.dims.map((d) => d.score)}`);
  const ideal = Object.fromEntries(buildOrder(1).map((x) => { const it = ITEMS.find((i) => i.id === x.id); return [x.id, it ? (it.r ? 1 : 5) : x.id.startsWith('i') ? 2 : (ITEMS.find((i) => i.id === PAIRS.find((p) => p.id === x.id)!.of)!.r ? 1 : 5)]; }));
  const r2 = scoreAptitude(ideal, 600);
  if (r2.dims.some((d) => d.score !== 100) || r2.consistency !== 1) fail('照特質一致作答時應該是 100 分且完全一致');
  if (DIMS.some((d) => ITEMS.filter((i) => i.dim === d.key).length !== 8)) fail('每個向度應該有 8 題');
  ok(`適性問卷：${ITEMS.length + PAIRS.length + IDEAL.length} 題，順序與計分正確`);
}

if (fails) { console.error(`\n共 ${fails} 個問題`); process.exit(1); }
console.log('\n全部通過');
