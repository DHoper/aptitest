import type { ReactNode } from 'react';

// 全站圖形的畫法：細黑線描邊、平塗色。所有題目圖形都由這裡的元件組成。
export const INK = '#1C1C1C';
export const BLUE = '#5B7CFA';
export const YELLOW = '#FFD23F';
export const WHITE = '#FFFFFF';
export const SW = 2.2;

export type Fill = 'blue' | 'yellow' | 'white';
export const FILL: Record<Fill, string> = { blue: BLUE, yellow: YELLOW, white: WHITE };
export const FILL_NAME: Record<Fill, string> = { blue: '藍色', yellow: '黃色', white: '白色' };
export type ShapeKind = 'circle' | 'square' | 'triangle';
export const SHAPE_NAME: Record<ShapeKind, string> = { circle: '圓形', square: '方形', triangle: '三角形' };

const stroke = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export function Shape({ kind, cx, cy, r, fill }: { kind: ShapeKind; cx: number; cy: number; r: number; fill: string }) {
  if (kind === 'circle') return <circle cx={cx} cy={cy} r={r} fill={fill} {...stroke} />;
  if (kind === 'square') {
    const s = r * 1.7;
    return <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} fill={fill} {...stroke} />;
  }
  const pts = [-90, 30, 150].map((a) => `${cx + r * 1.15 * Math.cos((a * Math.PI) / 180)},${cy + r * 0.18 + r * 1.15 * Math.sin((a * Math.PI) / 180)}`).join(' ');
  return <polygon points={pts} fill={fill} {...stroke} />;
}

/** 100×100 的畫布，依 size 縮放，所以圖形永遠不會超出格子 */
/** pad：四周多留的空間（數字標在圖形外緣時用，避免被裁切） */
export function Fig({ size = 96, children, label, pad = 0 }: { size?: number; children: ReactNode; label?: string; pad?: number }) {
  return (
    <svg width={size} height={size} viewBox={`${-pad} ${-pad} ${100 + pad * 2} ${100 + pad * 2}`} role="img" aria-label={label ?? '圖形'} style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>
      {children}
    </svg>
  );
}

const POS: Record<number, [number, number, number][]> = {
  1: [[50, 50, 24]],
  2: [[30, 50, 15.5], [70, 50, 15.5]],
  3: [[50, 30, 14], [28, 68, 14], [72, 68, 14]],
  4: [[30, 30, 13.5], [70, 30, 13.5], [30, 70, 13.5], [70, 70, 13.5]],
};

export interface Cell {
  shape: ShapeKind;
  count: number;
  fill: Fill;
}
export const cellKey = (c: Cell) => `${c.shape}-${c.count}-${c.fill}`;
export const cellName = (c: Cell) => `${c.count} 個${FILL_NAME[c.fill]}${SHAPE_NAME[c.shape]}`;

export function CellFig({ c, size }: { c: Cell; size?: number }) {
  return (
    <Fig size={size} label={cellName(c)}>
      {POS[c.count].map(([x, y, r], i) => (
        <Shape key={i} kind={c.shape} cx={x} cy={y} r={r} fill={FILL[c.fill]} />
      ))}
    </Fig>
  );
}

/** 用黑線畫成的格子；null 代表要填的空格（斜線） */
export function Board({ cells, cols, cell = 100 }: { cells: (ReactNode | null)[]; cols: number; cell?: number }) {
  return (
    <div className="board" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${cell}px))` }}>
      {cells.map((c, i) => (
        <div key={i} className={c === null ? 'board-cell board-empty' : 'board-cell'} aria-label={c === null ? '空格' : undefined}>
          {c}
        </div>
      ))}
    </div>
  );
}

export function Line(p: { x1: number; y1: number; x2: number; y2: number; w?: number; color?: string }) {
  return <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={p.color ?? INK} strokeWidth={p.w ?? SW} strokeLinecap="round" />;
}
export const strokeProps = stroke;
