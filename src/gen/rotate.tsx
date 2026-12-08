import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { Fig, INK } from '../engine/draw';

/* =====================================================================
 * 平面旋轉：選出「只轉動、沒有翻面」的圖形。
 * 圖形是由方格拼成的不對稱圖案，干擾選項是翻面（鏡像）後再轉動的樣子。
 * ===================================================================== */

type Cell = [number, number];
const FILL = '#BCCBFC', MARK = '#FFD23F';

const norm = (cs: Cell[]): Cell[] => {
  const mr = Math.min(...cs.map((c) => c[0])), mc = Math.min(...cs.map((c) => c[1]));
  return cs.map(([r, c]) => [r - mr, c - mc] as Cell).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
/* 每一格帶著「有沒有圓點」一起轉動或翻面 */
type TCell = [number, number, boolean];
const tnorm = (cs: TCell[]): TCell[] => {
  const mr = Math.min(...cs.map((c) => c[0])), mc = Math.min(...cs.map((c) => c[1]));
  return cs.map(([r, c, m]) => [r - mr, c - mc, m] as TCell).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const trot = (cs: TCell[]) => tnorm(cs.map(([r, c, m]) => [c, -r, m]));
const tflip = (cs: TCell[]) => tnorm(cs.map(([r, c, m]) => [r, -c, m]));
const tkey = (cs: TCell[]) => cs.map(([r, c, m]) => `${r}.${c}${m ? '*' : ''}`).join('|');
const rots = (cs: TCell[]) => { const out = [cs]; for (let i = 0; i < 3; i++) out.push(trot(out[i])); return out; };

function ShapeFig({ cs, size = 96 }: { cs: TCell[]; size?: number }) {
  const R = Math.max(...cs.map((c) => c[0])) + 1, C = Math.max(...cs.map((c) => c[1])) + 1;
  const u = Math.min(80 / R, 80 / C, 18);
  const x0 = 50 - (C * u) / 2, y0 = 50 - (R * u) / 2;
  return (
    <Fig size={size} label="由方格拼成的圖形">
      {cs.map(([r, c, m]) => (
        <g key={`${r}-${c}`}>
          <rect x={x0 + c * u} y={y0 + r * u} width={u} height={u} fill={FILL} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
          {m && <circle cx={x0 + c * u + u / 2} cy={y0 + r * u + u / 2} r={u * 0.26} fill={MARK} stroke={INK} strokeWidth={1.4} />}
        </g>
      ))}
    </Fig>
  );
}

const SIZE: Record<Level, number> = { 1: 5, 2: 6, 3: 8 };

/** 隨機長出一塊相連的圖形 */
function grow(rng: Rng, n: number): Cell[] {
  const cs: Cell[] = [[0, 0]];
  while (cs.length < n) {
    const [r, c] = rng.pick(cs);
    const [dr, dc] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as Cell[]);
    const nx: Cell = [r + dr, c + dc];
    if (!cs.some((x) => x[0] === nx[0] && x[1] === nx[1])) cs.push(nx);
  }
  return norm(cs);
}

export function rotateQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const base = grow(rng, SIZE[level]);
    // 進階題加一個圓點：要同時看圖形和圓點的位置
    const markIdx = level === 3 ? rng.int(0, base.length - 1) : -1;
    const shape: TCell[] = tnorm(base.map(([r, c], i) => [r, c, i === markIdx]));
    const R = rots(shape);
    const M = rots(tflip(shape));
    const keys = new Set(R.map(tkey));
    // 必須不對稱：翻面後的樣子不能和任何轉動後的樣子相同，否則答案不唯一
    if (M.some((m) => keys.has(tkey(m)))) throw new Error('symmetric');
    // 四個方向都不同（沒有旋轉對稱），題目才有意義
    if (keys.size !== 4) throw new Error('rot-symmetric');
    // 外框不要太長太扁
    const h = Math.max(...base.map((c) => c[0])) + 1, w = Math.max(...base.map((c) => c[1])) + 1;
    if (Math.max(h, w) > 4) throw new Error('long');
    const k = rng.int(1, 3);
    const ans = R[k];
    const wrong = rng.sample([0, 1, 2, 3], 3).map((i) => M[i]);
    const { items, answer } = assemble(rng, ans, wrong, tkey);
    const deg = k * 90;
    return {
      id: qid('rot'), dim: 'spatial', type: '平面旋轉', level, tag: `rotate-${level}`,
      prompt: '左邊的圖形在紙面上轉動（不能翻面）之後，會是下列哪一個？', layout: 'grid',
      stem: <ShapeFig cs={shape} size={120} />,
      options: items.map((cs) => <ShapeFig cs={cs} size={104} />), optionKeys: items.map(tkey), answer,
      explain: `正確答案是原圖順時針轉 ${deg} 度（等於逆時針轉 ${360 - deg} 度）。其他三個都是把圖形翻面（像照鏡子）之後再轉，只靠轉動做不出來。判斷時可以先找一個明顯的特徵（例如突出的一格${level === 3 ? '或圓點' : ''}），看它轉過去後和其他部分的左右關係有沒有相反。`,
    };
  });
}
