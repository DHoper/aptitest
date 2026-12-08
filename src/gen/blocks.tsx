import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { Fig, INK } from '../engine/draw';

/* =====================================================================
 * 立體積木：一樣大的正方體堆成的積木，用等角圖畫出來。
 *   數積木：一共有幾塊（包含看不到的）。
 *   補成長方體：至少還要加幾塊才能補成長方體。
 * 積木用「每一格疊幾層」表示，沒有懸空的方塊；越前面的格子不會比後面的高，
 * 所以每一疊的頂面都看得到，塊數可以由圖唯一判斷。
 * ===================================================================== */

/** h[y][x]：第 y 列（越大越靠前）、第 x 欄（越大越靠右前）疊幾層 */
type Heights = number[][];

const K = 0.866;
const TOP = '#E4EAFE', LEFT = '#BCCBFC', RIGHT = '#91A8FA';

export function BlocksFig({ h, size = 150, arrow }: { h: Heights; size?: number; arrow?: 'front' | 'side' }) {
  const D = h.length, W = h[0].length;
  const hmax = Math.max(...h.flat());
  // 有箭頭時多留出前方的空間
  const ex = arrow === 'side' ? 1.6 : 0, ey = arrow === 'front' ? 1.6 : 0;
  const a = Math.min(90 / ((W + ex + D + ey) * K), 90 / ((W + ex + D + ey) / 2 + hmax));
  // 原點：(0,0,0) 這個角在畫面上的位置，讓整個積木置中
  const minX = -(D + ey) * a * K, maxX = (W + ex) * a * K;
  const minY = -hmax * a, maxY = ((W + ex + D + ey) * a) / 2;
  const ox = 50 - (minX + maxX) / 2, oy = 50 - (minY + maxY) / 2;
  const P = (x: number, y: number, z: number) => `${(ox + (x - y) * a * K).toFixed(2)},${(oy + ((x + y) * a) / 2 - z * a).toFixed(2)}`;
  const cubes: [number, number, number][] = [];
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) for (let z = 0; z < h[y][x]; z++) cubes.push([x, y, z]);
  // 由後往前、由下往上畫，前面的方塊會蓋住後面的
  cubes.sort((p, q) => p[0] + p[1] + p[2] - (q[0] + q[1] + q[2]) || p[2] - q[2]);
  const n = cubes.length;
  return (
    <Fig size={size} label={`由 ${n} 塊以內正方體堆成的積木`}>
      {/* 地面的格線：看得出每一疊站在哪一格 */}
      <g stroke="#C9C6BF" strokeWidth={0.8} fill="none">
        {Array.from({ length: D + 1 }, (_, y) => <line key={`r${y}`} x1={+P(0, y, 0).split(',')[0]} y1={+P(0, y, 0).split(',')[1]} x2={+P(W, y, 0).split(',')[0]} y2={+P(W, y, 0).split(',')[1]} />)}
        {Array.from({ length: W + 1 }, (_, x) => <line key={`c${x}`} x1={+P(x, 0, 0).split(',')[0]} y1={+P(x, 0, 0).split(',')[1]} x2={+P(x, D, 0).split(',')[0]} y2={+P(x, D, 0).split(',')[1]} />)}
      </g>
      {cubes.map(([x, y, z]) => (
        <g key={`${x}-${y}-${z}`} stroke={INK} strokeWidth={1.4} strokeLinejoin="round">
          <polygon points={[P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)].join(' ')} fill={TOP} />
          <polygon points={[P(x, y + 1, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x, y + 1, z)].join(' ')} fill={LEFT} />
          <polygon points={[P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x + 1, y, z)].join(' ')} fill={RIGHT} />
        </g>
      ))}
      {arrow && (() => {
        // 箭頭在地面上，從外面指向積木的正面（左前方）或側面（右前方）
        const [tail, tip] = arrow === 'front' ? [P(W / 2, D + 1.5, 0), P(W / 2, D + 0.25, 0)] : [P(W + 1.5, D / 2, 0), P(W + 0.25, D / 2, 0)];
        const [x1, y1] = tail.split(',').map(Number), [x2, y2] = tip.split(',').map(Number);
        const ang = Math.atan2(y2 - y1, x2 - x1), L = 5.5;
        const head = [[x2, y2], [x2 - L * Math.cos(ang - 0.45), y2 - L * Math.sin(ang - 0.45)], [x2 - L * Math.cos(ang + 0.45), y2 - L * Math.sin(ang + 0.45)]];
        return (
          <g>
            <line x1={x1} y1={y1} x2={x2 - 2 * Math.cos(ang)} y2={y2 - 2 * Math.sin(ang)} stroke="#E0484E" strokeWidth={2.4} strokeLinecap="round" />
            <polygon points={head.map((p) => p.join(',')).join(' ')} fill="#E0484E" />
          </g>
        );
      })()}
    </Fig>
  );
}

const SIZE: Record<Level, { w: [number, number]; d: [number, number]; hmax: number; total: [number, number] }> = {
  1: { w: [2, 3], d: [2, 2], hmax: 2, total: [5, 9] },
  2: { w: [3, 3], d: [2, 3], hmax: 3, total: [8, 14] },
  3: { w: [3, 4], d: [3, 3], hmax: 4, total: [15, 26] },
};

/** 產生積木：越前面（y 或 x 越大）不會比後面高，每一疊頂面都看得到 */
function makeHeights(rng: Rng, level: Level): Heights {
  const s = SIZE[level];
  const W = rng.int(...s.w), D = rng.int(...s.d);
  const h: Heights = Array.from({ length: D }, () => Array(W).fill(0));
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const cap = Math.min(y ? h[y - 1][x] : s.hmax, x ? h[y][x - 1] : s.hmax);
    h[y][x] = rng.int(y === 0 && x === 0 ? Math.max(1, s.hmax - 1) : 0, cap);
  }
  const total = h.flat().reduce((p, q) => p + q, 0);
  if (total < s.total[0] || total > s.total[1]) throw new Error('size');
  // 外框要剛好是 W×D（最右一欄、最前一列都要有方塊），而且至少有一疊比較矮（才有被擋住的方塊）
  if (!h.some((r) => r[W - 1] > 0) || !h[D - 1].some((v) => v > 0)) throw new Error('frame');
  const flat = h.flat();
  if (new Set(flat.filter((v) => v > 0)).size < 2) throw new Error('flat');
  return h;
}

/** 從畫面上直接看得到（至少露出一面）的方塊數：常見的錯誤答案 */
function visibleCount(h: Heights) {
  const D = h.length, W = h[0].length;
  const at = (x: number, y: number) => (y < D && x < W ? h[y][x] : 0);
  let n = 0;
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) for (let z = 0; z < h[y][x]; z++) {
    const top = z === h[y][x] - 1;
    const left = at(x, y + 1) <= z;
    const right = at(x + 1, y) <= z;
    if (top || left || right) n++;
  }
  return n;
}

/** 從某個方向看到的形狀：每一行的高度（由觀看者的左到右） */
function ViewFig({ cols, rows, size = 96 }: { cols: number[]; rows: number; size?: number }) {
  const n = Math.max(cols.length, rows);
  const u = 80 / n;
  const x0 = 50 - (cols.length * u) / 2, y0 = 50 + (rows * u) / 2;
  return (
    <Fig size={size} label={`由左到右高度 ${cols.join('、')}`}>
      {cols.flatMap((hgt, i) => Array.from({ length: hgt }, (_, z) => (
        <rect key={`${i}-${z}`} x={x0 + i * u} y={y0 - (z + 1) * u} width={u} height={u} fill={LEFT} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      )))}
      <line x1={x0 - 3} y1={y0} x2={x0 + cols.length * u + 3} y2={y0} stroke={INK} strokeWidth={1.6} />
    </Fig>
  );
}

const rowsText = (h: Heights) => h.map((r, i) => `第 ${i + 1} 排（由後往前）${r.filter((v) => v > 0).join('＋')}`).join('；');

export function blocksQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const h = makeHeights(rng, level);
    const total = h.flat().reduce((p, q) => p + q, 0);
    const roll = rng.next();
    if (roll < 0.25) return viewQ(rng, level, h);
    // 俯視圖要讀出每一疊的高度：基礎不出，標準只出 6 疊以內的
    if (roll < 0.45 && level >= 2) { if (level === 2 && h.length * h[0].length > 6) throw new Error('top too big'); return topQ(rng, level, h); }
    // 補成長方體要算兩步，只在進階出
    const fillMode = level === 3 && roll < 0.7;
    const D = h.length, W = h[0].length, hmax = Math.max(...h.flat());
    const stem = <BlocksFig h={h} size={level === 3 ? 190 : 170} />;
    if (!fillMode) {
      const vis = visibleCount(h);
      const pool = [vis, total - 1, total + 1, total - 2, total + 2, total + 3].filter((v, i, a) => v !== total && v > 0 && a.indexOf(v) === i);
      const wrong = [...(vis !== total ? [vis] : []), ...rng.shuffle(pool.filter((v) => v !== vis))].slice(0, 3);
      const { items, answer } = assemble(rng, total, wrong, String);
      return {
        id: qid('blocks'), dim: 'spatial', type: '立體積木', level, tag: 'blocks-count',
        prompt: '下圖的積木由大小相同的正方體堆成，每一塊下方都有方塊支撐（沒有懸空）。這堆積木一共有幾塊？', layout: 'row',
        stem, options: items.map((v) => `${v} 塊`), optionKeys: items.map(String), answer,
        explain: `一疊一疊數，每一疊的高度看頂面在第幾層：${rowsText(h)}，合計 ${total} 塊。${vis !== total ? `只數看得到的會得到 ${vis} 塊，漏掉了被擋住、壓在下面的方塊。` : ''}`,
      };
    }
    const box = W * D * hmax;
    const need = box - total;
    if (need < 2) throw new Error('nearly full');
    const pool = [need - 1, need + 1, need - 2, need + 2, W * D * (hmax - 1) - total, box - visibleCount(h)].filter((v, i, a) => v > 0 && v !== need && a.indexOf(v) === i);
    const { items, answer } = assemble(rng, need, rng.sample(pool, 3), String);
    return {
      id: qid('blocks'), dim: 'spatial', type: '立體積木', level, tag: 'blocks-fill',
      prompt: '下圖的積木由大小相同的正方體堆成（沒有懸空）。不移動原有的積木，至少還要再加幾塊，才能補成一個實心的長方體？', layout: 'row',
      stem, options: items.map((v) => `${v} 塊`), optionKeys: items.map(String), answer,
      explain: `能把它包住的最小長方體是 ${W}×${D}×${hmax}＝${box} 塊。原有積木：${rowsText(h)}，共 ${total} 塊。還要加 ${box}－${total}＝${need} 塊。`,
    };
  });
}

/** 從箭頭方向看：正面看到每一欄最高的一疊，側面看到每一排最高的一疊 */
function viewQ(rng: Rng, level: Level, h: Heights): Question {
  const D = h.length, W = h[0].length, hmax = Math.max(...h.flat());
  const side = rng.next() < 0.5;
  // 正面（左前方）：由左到右是 x = 0..W-1；側面（右前方）：由左到右是 y = D-1..0
  const front = Array.from({ length: W }, (_, x) => Math.max(...h.map((r) => r[x])));
  const right = Array.from({ length: D }, (_, k) => Math.max(...h[D - 1 - k]));
  const ans = side ? right : front;
  const other = side ? front : right;
  const key = (c: number[]) => c.join(',');
  const pool: number[][] = [];
  pool.push([...ans].reverse()); // 左右相反
  if (key(other) !== key(ans)) pool.push(other); // 看成另一個方向
  for (let i = 0; i < ans.length; i++) for (const d of [-1, 1]) { const c = [...ans]; c[i] += d; if (c[i] >= 1 && c[i] <= hmax) pool.push(c); }
  // 把每一疊的高度都算進去（看成一疊疊相加）的錯誤
  const uniq = pool.filter((c, i) => key(c) !== key(ans) && pool.findIndex((x) => key(x) === key(c)) === i);
  if (uniq.length < 3) throw new Error('few');
  const wrong = [uniq[0], ...rng.sample(uniq.slice(1), 2)];
  const { items, answer } = assemble(rng, ans, wrong, key);
  const rows = Math.max(hmax, ...items.flat());
  const n = Math.max(...items.map((c) => c.length));
  return {
    id: qid('blocks'), dim: 'spatial', type: '立體積木', level, tag: 'blocks-view',
    prompt: '沿著紅色箭頭的方向，從積木的正前方平視，看到的形狀是下列哪一個？', layout: 'grid',
    stem: <BlocksFig h={h} arrow={side ? 'side' : 'front'} size={level === 3 ? 190 : 170} />,
    options: items.map((c) => <ViewFig cols={[...c, ...Array(n - c.length).fill(0)].slice(0, n)} rows={rows} size={104} />), optionKeys: items.map(key), answer,
    explain: `從箭頭方向看，前後疊在同一直線上的方塊會重疊成一格，每一行只看得到最高的那一疊。由左到右的高度依序是 ${ans.join('、')} 層。注意左右不要看反。`,
  };
}

/** 俯視圖：從正上方看，每一格標出那一疊的層數；下緣紅線是正面 */
function TopFig({ g, size = 104 }: { g: number[][]; size?: number }) {
  const D = g.length, W = g[0].length;
  const u = Math.min(72 / W, 64 / D);
  const x0 = 50 - (W * u) / 2, y0 = 44 - (D * u) / 2;
  return (
    <Fig size={size} label={`俯視圖：${g.map((r) => r.join(' ')).join('／')}`}>
      {g.flatMap((row, y) => row.map((v, x) => (
        <g key={`${x}-${y}`}>
          <rect x={x0 + x * u} y={y0 + y * u} width={u} height={u} fill={v ? TOP : '#fff'} stroke={v ? INK : '#C9C6BF'} strokeWidth={v ? 1.6 : 1} />
          {v > 0 && <text x={x0 + x * u + u / 2} y={y0 + y * u + u / 2} textAnchor="middle" dominantBaseline="central" fontSize={u * 0.5} fontWeight={700} fill={INK}>{v}</text>}
        </g>
      )))}
      <line x1={x0 - 2} y1={y0 + D * u + 5} x2={x0 + W * u + 2} y2={y0 + D * u + 5} stroke="#E0484E" strokeWidth={2.6} strokeLinecap="round" />
      <text x={50} y={y0 + D * u + 15} textAnchor="middle" fontSize={8.5} fill="#E0484E" fontWeight={700}>正面</text>
    </Fig>
  );
}

function topQ(rng: Rng, level: Level, h: Heights): Question {
  // 正面在下：最後一列（最靠前）畫在最下面，左右照正面看的方向
  const ans = h.map((r) => [...r]);
  const key = (g: number[][]) => g.map((r) => r.join(',')).join('/');
  const mirror = ans.map((r) => [...r].reverse());
  const turned = [...ans].reverse().map((r) => [...r].reverse());
  const pool: number[][][] = [mirror, turned];
  // 改一格的層數（常見的數錯）
  for (let y = 0; y < ans.length; y++) for (let x = 0; x < ans[0].length; x++) if (ans[y][x] > 0) for (const d of [-1, 1]) {
    const g = ans.map((r) => [...r]); g[y][x] += d;
    if (g[y][x] >= 1) pool.push(g);
  }
  const uniq = pool.filter((g, i) => key(g) !== key(ans) && pool.findIndex((x) => key(x) === key(g)) === i);
  if (uniq.length < 3) throw new Error('few');
  // 一定放「左右相反」，再隨機兩個
  const wrong = [uniq[0], ...rng.sample(uniq.slice(1), 2)];
  const { items, answer } = assemble(rng, ans, wrong, key);
  return {
    id: qid('blocks'), dim: 'spatial', type: '立體積木', level, tag: 'blocks-top',
    prompt: '從正上方往下看這堆積木，並在每一格寫上那一疊有幾層。紅色箭頭指的是正面（選項中紅線那一邊）。正確的是哪一個？', layout: 'grid',
    stem: <BlocksFig h={h} arrow="front" size={level === 3 ? 190 : 170} />,
    options: items.map((g) => <TopFig g={g} />), optionKeys: items.map(key), answer,
    explain: `站在正面往下看，最靠近自己的一排在最下面。由後往前每一排的層數是：${ans.map((r) => r.join('、')).join('；')}。選項裡左右相反或前後顛倒的，是看錯了方向。`,
  };
}
