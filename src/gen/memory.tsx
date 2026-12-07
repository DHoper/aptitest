import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { Board, CellFig, cellKey, type Cell, type Fill, type ShapeKind } from '../engine/draw';

// ---------- 數字記憶 ----------
export function digitQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    // 基礎 5～6 位、標準 7～8 位、進階 9～10 位
    const len = 3 + level * 2 + rng.int(0, 1);
    const d = Array.from({ length: len }, () => rng.int(0, 9));
    if (d.some((x, i) => i > 1 && x === d[i - 1] && x === d[i - 2])) throw new Error('triple');
    const s = d.join('');
    const swap = (i: number) => { const x = [...d]; [x[i], x[i + 1]] = [x[i + 1], x[i]]; return x.join(''); };
    const change = (i: number) => { const x = [...d]; x[i] = (x[i] + rng.pick([1, 2, 7, 8, 9])) % 10; return x.join(''); };
    const pool = [swap(rng.int(0, len - 2)), swap(rng.int(0, len - 2)), change(rng.int(0, len - 1)), change(rng.int(0, len - 1)), change(rng.int(1, len - 2))];
    const wrong = rng.sample([...new Set(pool)].filter((x) => x !== s), 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, s, wrong, (x) => x);
    // 分組方式：每組 3～4 位，不留下單獨一位（7 位是 4＋3，10 位是 3＋3＋4）
    const sizes: Record<number, number[]> = { 5: [5], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3], 10: [3, 3, 4] };
    const group = (x: string) => { let i = 0; return (sizes[x.length] ?? [x.length]).map((k) => { const part = x.slice(i, i + k); i += k; return part; }).join(' '); };
    return {
      id: qid('digit'), dim: 'memory', type: '數字記憶', level, prompt: '剛才看到的數字是下列哪一組？', layout: 'list',
      study: { node: <div className="study-digits">{group(s)}</div>, seconds: Math.round(len * 0.6 + 2), hint: `記住這 ${len} 個數字` },
      options: items.map(group), optionKeys: items, answer,
      explain: `剛才的數字是 ${group(s)}。`,
    };
  });
}

// ---------- 圖像記憶 ----------
type Placed = (Cell | null)[];
const KINDS: ShapeKind[] = ['circle', 'square', 'triangle'];
const FILLS: Fill[] = ['blue', 'yellow', 'white'];
const placedKey = (p: Placed) => p.map((c) => (c ? cellKey(c) : '-')).join('|');

function MiniBoard({ p, cell }: { p: Placed; cell: number }) {
  return <Board cols={3} cell={cell} cells={p.map((c, i) => (c ? <CellFig key={i} c={c} /> : <span key={i} />))} />;
}

export function imageQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const n = 2 + level; // 3、4、5 個圖形
    const p: Placed = Array(9).fill(null);
    const used = new Set<string>();
    for (const pos of rng.sample([0, 1, 2, 3, 4, 5, 6, 7, 8], n)) {
      let c: Cell;
      do c = { shape: rng.pick(KINDS), count: 1, fill: rng.pick(FILLS) }; while (used.has(cellKey(c)));
      used.add(cellKey(c));
      p[pos] = c;
    }
    const filled = p.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
    const empty = p.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
    const move = () => { const q = [...p]; const a = rng.pick(filled), b = rng.pick(empty); q[b] = q[a]; q[a] = null; return q; };
    const recolor = () => { const q = [...p]; const a = rng.pick(filled); q[a] = { ...q[a]!, fill: rng.pick(FILLS.filter((f) => f !== q[a]!.fill)) }; return q; };
    const reshape = () => { const q = [...p]; const a = rng.pick(filled); q[a] = { ...q[a]!, shape: rng.pick(KINDS.filter((f) => f !== q[a]!.shape)) }; return q; };
    const swap = () => { const q = [...p]; const [a, b] = rng.sample(filled, 2); [q[a], q[b]] = [q[b], q[a]]; return q; };
    const pool = [move(), recolor(), reshape(), swap(), move(), recolor()];
    const uniq = new Map<string, Placed>();
    for (const q of rng.shuffle(pool)) if (placedKey(q) !== placedKey(p)) uniq.set(placedKey(q), q);
    const wrong = [...uniq.values()].slice(0, 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, p, wrong, placedKey);
    return {
      id: qid('img'), dim: 'memory', type: '圖像記憶', level, prompt: '剛才看到的圖是下列哪一個？', layout: 'grid',
      study: { node: <MiniBoard p={p} cell={92} />, seconds: 3 + n, hint: '記住每個圖形的位置、形狀和顏色' },
      options: items.map((q) => <MiniBoard p={q} cell={40} />), optionKeys: items.map(placedKey), answer,
      explain: '其他選項都有一個地方不一樣：圖形換了位置、換了顏色、換了形狀，或兩個圖形互換。',
    };
  });
}
