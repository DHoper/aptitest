import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { BLUE, Fig, INK, strokeProps, YELLOW } from '../engine/draw';

// ================= 正方體 =================
// 方向：x 向東、y 向北、z 向上。每一面用法向量表示。
type V = [number, number, number];
type Face = 'E' | 'W' | 'N' | 'S' | 'T' | 'B';
const VEC: Record<Face, V> = { E: [1, 0, 0], W: [-1, 0, 0], N: [0, 1, 0], S: [0, -1, 0], T: [0, 0, 1], B: [0, 0, -1] };
const FACES = Object.keys(VEC) as Face[];
const OPP: Record<Face, Face> = { E: 'W', W: 'E', N: 'S', S: 'N', T: 'B', B: 'T' };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const faceOf = (v: V) => FACES.find((f) => VEC[f].every((x, i) => x === v[i]))!;

/** 看得到的三面：上、前（畫在左邊）、右。合法擺法必須滿足 上 = 前 × 右，共 24 種 */
export type View = [Face, Face, Face];
export const VALID_VIEWS: View[] = [];
for (const f of FACES) for (const r of FACES) if (r !== f && r !== OPP[f]) VALID_VIEWS.push([faceOf(cross(VEC[f], VEC[r])), f, r]);

// 11 種正方體展開圖
const NETS: [number, number][][] = [
  ...[[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 2]].map(([a, b]) => [[0, a], [1, 0], [1, 1], [1, 2], [1, 3], [2, b]] as [number, number][]),
  ...[1, 2, 3].map((x) => [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, x]] as [number, number][]),
  [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [1, 4]],
];

function transformNet(rng: Rng, cells: [number, number][]): [number, number][] {
  let cs = cells.map(([r, c]) => [r, c] as [number, number]);
  const rot = rng.int(0, 3);
  for (let i = 0; i < rot; i++) cs = cs.map(([r, c]) => [c, -r]);
  if (rng.next() < 0.5) cs = cs.map(([r, c]) => [r, -c]);
  const mr = Math.min(...cs.map((x) => x[0])), mc = Math.min(...cs.map((x) => x[1]));
  return cs.map(([r, c]) => [r - mr, c - mc]);
}

/**
 * 把展開圖摺成正方體（印有圖案的一面朝外）。
 * 想像正方體在紙的下方滾動：每到一格，貼著紙的那一面（正方體的頂面）就是這一格。
 * 回傳每一格對應到正方體的哪一面。
 */
export function foldNet(cells: [number, number][]): Face[] {
  const pos: Record<string, Face> = { T: 'T', B: 'B', N: 'N', S: 'S', E: 'E', W: 'W' } as never;
  const out: (Face | undefined)[] = cells.map(() => undefined);
  const idx = new Map(cells.map(([r, c], i) => [`${r},${c}`, i]));
  const roll = (p: Record<string, Face>, dir: 'E' | 'W' | 'N' | 'S') => {
    const q = { ...p };
    if (dir === 'E') { q.T = p.E; q.E = p.B; q.B = p.W; q.W = p.T; }
    if (dir === 'W') { q.T = p.W; q.W = p.B; q.B = p.E; q.E = p.T; }
    if (dir === 'N') { q.T = p.N; q.N = p.B; q.B = p.S; q.S = p.T; }
    if (dir === 'S') { q.T = p.S; q.S = p.B; q.B = p.N; q.N = p.T; }
    return q;
  };
  const visit = (i: number, p: Record<string, Face>) => {
    if (out[i]) return;
    out[i] = p.T;
    const [r, c] = cells[i];
    // 畫面上列數往下增加 = 往南
    const moves: [number, number, 'E' | 'W' | 'N' | 'S'][] = [[r, c + 1, 'E'], [r, c - 1, 'W'], [r - 1, c, 'N'], [r + 1, c, 'S']];
    for (const [rr, cc, d] of moves) { const j = idx.get(`${rr},${cc}`); if (j !== undefined) visit(j, roll(p, d)); }
  };
  visit(0, pos);
  if (new Set(out).size !== 6 || out.some((x) => !x)) throw new Error('not a cube net');
  return out as Face[];
}

// 六種圖案，全都旋轉 90 度後不變，所以只需要判斷「哪三面、怎麼排」
export const SYMBOLS = ['dot', 'ring', 'square', 'plus', 'cross', 'dots4'] as const;
export type Sym = (typeof SYMBOLS)[number];
const SYM_NAME: Record<Sym, string> = { dot: '藍色圓點', ring: '同心圓', square: '黃色方塊', plus: '十字', cross: '叉叉', dots4: '四個點' };

function SymbolArt({ s }: { s: Sym }) {
  const st = { stroke: INK, strokeWidth: 2.2, vectorEffect: 'non-scaling-stroke' as const };
  switch (s) {
    case 'dot': return <circle cx={50} cy={50} r={22} fill={BLUE} {...st} />;
    case 'ring': return <><circle cx={50} cy={50} r={27} fill="#fff" {...st} /><circle cx={50} cy={50} r={12} fill="#fff" {...st} /></>;
    case 'square': return <rect x={29} y={29} width={42} height={42} fill={YELLOW} {...st} />;
    case 'plus': return <path d="M50 22V78M22 50H78" fill="none" {...st} strokeWidth={7} strokeLinecap="round" />;
    case 'cross': return <path d="M28 28L72 72M72 28L28 72" fill="none" {...st} strokeWidth={7} strokeLinecap="round" />;
    case 'dots4': return <>{[[32, 32], [68, 32], [32, 68], [68, 68]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8} fill={INK} />)}</>;
  }
}

/** 等角透視的正方體：上、左（前）、右三面 */
export function CubeView({ syms, size = 96 }: { syms: [Sym, Sym, Sym]; size?: number }) {
  const a = 40, k = 0.866;
  const N: [number, number] = [50, 50];
  // [原點, u 邊, v 邊]
  const faces: [[number, number], [number, number], [number, number]][] = [
    [[N[0] - k * a, N[1] - 0.5 * a], [k * a, -0.5 * a], [k * a, 0.5 * a]], // 上
    [[N[0] - k * a, N[1] - 0.5 * a], [k * a, 0.5 * a], [0, a]], // 左（前）
    [[N[0], N[1]], [k * a, -0.5 * a], [0, a]], // 右
  ];
  return (
    <Fig size={size} label={`正方體，上面${SYM_NAME[syms[0]]}，左面${SYM_NAME[syms[1]]}，右面${SYM_NAME[syms[2]]}`}>
      {faces.map(([o, u, v], i) => (
        <g key={i} transform={`matrix(${u[0] / 100} ${u[1] / 100} ${v[0] / 100} ${v[1] / 100} ${o[0]} ${o[1]})`}>
          <rect x={0} y={0} width={100} height={100} fill={i === 0 ? '#fff' : i === 1 ? '#F7F6F3' : '#EEEDE9'} stroke={INK} strokeWidth={2.2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <g transform="translate(14 14) scale(0.72)"><SymbolArt s={syms[i]} /></g>
        </g>
      ))}
    </Fig>
  );
}

export function NetFig({ cells, syms, size = 150 }: { cells: [number, number][]; syms: Sym[]; size?: number }) {
  const rows = Math.max(...cells.map((c) => c[0])) + 1, cols = Math.max(...cells.map((c) => c[1])) + 1;
  const u = 100;
  const W = cols * u, H = rows * u;
  return (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} width={size} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} role="img"
      aria-label={`展開圖：${cells.map((c, i) => `第${c[0] + 1}列第${c[1] + 1}格${SYM_NAME[syms[i]]}`).join('，')}`}>
      {cells.map(([r, c], i) => (
        <g key={i} transform={`translate(${c * u} ${r * u})`}>
          <rect width={u} height={u} fill="#fff" stroke={INK} strokeWidth={2.2} vectorEffect="non-scaling-stroke" />
          <g transform="translate(14 14) scale(0.72)"><SymbolArt s={syms[i]} /></g>
        </g>
      ))}
    </svg>
  );
}

const viewKey = (v: [Sym, Sym, Sym]) => v.join('/');
/** 這個展開圖摺好後，所有看得到的樣子（以圖案表示） */
export function viewsOfNet(cells: [number, number][], syms: Sym[]): Set<string> {
  const faces = foldNet(cells);
  const symOf = (f: Face) => syms[faces.indexOf(f)];
  return new Set(VALID_VIEWS.map((v) => viewKey(v.map(symOf) as [Sym, Sym, Sym])));
}

function allTriples(syms: readonly Sym[]): [Sym, Sym, Sym][] {
  const out: [Sym, Sym, Sym][] = [];
  for (const a of syms) for (const b of syms) for (const c of syms) if (a !== b && b !== c && a !== c) out.push([a, b, c]);
  return out;
}

/** 空間摺疊：看展開圖，選出摺好後的正方體 */
export function cubeFoldQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    // 基礎只用「中間一排四格」的六種展開圖，比較好想像
    const cells = transformNet(rng, rng.pick(level === 1 ? NETS.slice(0, 6) : NETS));
    const syms = rng.shuffle(SYMBOLS);
    const faces = foldNet(cells);
    const symOf = (f: Face) => syms[faces.indexOf(f)];
    const valid = viewsOfNet(cells, syms);
    const ans = rng.pick(VALID_VIEWS).map(symOf) as [Sym, Sym, Sym];
    const oppSym = (s: Sym) => symOf(OPP[faces[syms.indexOf(s)]]);
    const invalid = allTriples(syms).filter((t) => !valid.has(viewKey(t)));
    // 干擾選項：左右對調（像鏡子裡的樣子）的最難分辨，再加上「看到兩個相對面」的
    const mirror = invalid.filter((t) => t[0] !== oppSym(t[1]) && t[0] !== oppSym(t[2]) && t[1] !== oppSym(t[2]));
    const hasOpp = invalid.filter((t) => !mirror.includes(t));
    // 基礎：干擾選項都是「看到兩個相對面」（容易排除）；標準：混合；進階：全是左右相反（最難分辨）
    const nm = level === 1 ? 0 : level === 2 ? rng.int(1, 2) : 3;
    const wrong = [...rng.sample(mirror, nm), ...rng.sample(hasOpp, 3 - nm)];
    const { items, answer } = assemble(rng, ans, wrong, viewKey);
    if (items.filter((t) => valid.has(viewKey(t))).length !== 1) throw new Error('ambiguous');
    return {
      id: qid('cube'), dim: 'spatial', type: '空間摺疊', level, prompt: '把左邊的展開圖摺成正方體（圖案朝外），會是下列哪一個？', layout: 'grid',
      stem: <NetFig cells={cells} syms={syms} size={Math.min(220, 56 * Math.max(...cells.map((c) => c[1])) + 56)} />,
      options: items.map((t) => <CubeView syms={t} size={112} />), optionKeys: items.map(viewKey), answer,
      explain: `摺好後，${SYM_NAME[ans[0]]}、${SYM_NAME[ans[1]]}、${SYM_NAME[ans[2]]}三面會在同一個角相接，而且排列方向和選項一致。其他選項不是出現了兩個相對的面（摺好後不可能同時看到），就是左右排列方向相反。`,
    };
  });
}

/** 空間展開：看正方體，選出可以摺成它的展開圖 */
export function cubeUnfoldQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const cells = transformNet(rng, rng.pick(level === 1 ? NETS.slice(0, 6) : NETS));
    const syms = rng.shuffle(SYMBOLS);
    const valid = viewsOfNet(cells, syms);
    const view = rng.pick([...valid]).split('/') as [Sym, Sym, Sym];
    // 干擾選項：同一個展開圖，只把兩格圖案對調，讓它摺不出題目的樣子
    const wrong: { cells: [number, number][]; syms: Sym[] }[] = [];
    const tries = rng.shuffle(Array.from({ length: 15 }, (_, k) => k));
    for (const k of tries) {
      if (wrong.length === 3) break;
      let i = 0, j = 0, n = k;
      outer: for (i = 0; i < 6; i++) for (j = i + 1; j < 6; j++) if (n-- === 0) break outer;
      const s2 = [...syms]; [s2[i], s2[j]] = [s2[j], s2[i]];
      // 進階：干擾選項和正確答案是同一個展開圖、只差兩格圖案，最難分辨
      const c2 = level === 3 || (level === 2 && rng.next() < 0.5) ? cells : transformNet(rng, rng.pick(NETS));
      if (!viewsOfNet(c2, s2).has(view.join('/'))) wrong.push({ cells: c2, syms: s2 });
    }
    if (wrong.length < 3) throw new Error('few');
    const key = (o: { cells: [number, number][]; syms: Sym[] }) => o.cells.map((c, i) => `${c}:${o.syms[i]}`).sort().join('|');
    const { items, answer } = assemble(rng, { cells, syms }, wrong, key);
    if (items.filter((o) => viewsOfNet(o.cells, o.syms).has(view.join('/'))).length !== 1) throw new Error('ambiguous');
    return {
      id: qid('unfold'), dim: 'spatial', type: '空間展開', level, prompt: '下列哪一個展開圖可以摺成左邊的正方體（圖案朝外）？', layout: 'grid',
      stem: <CubeView syms={view} size={150} />,
      options: items.map((o) => <NetFig cells={o.cells} syms={o.syms} size={132} />), optionKeys: items.map(key), answer,
      explain: `正確的展開圖摺好後，${SYM_NAME[view[0]]}在上、${SYM_NAME[view[1]]}在左、${SYM_NAME[view[2]]}在右。其他展開圖摺好後，這三面不是互為對面，就是排列方向相反。`,
    };
  });
}

// ================= 紙張對摺打洞 =================
type Side = 'L' | 'R' | 'T' | 'B';
interface Hole { r: number; c: number; k: 'circle' | 'square' }
const holeKey = (hs: Hole[]) => [...new Set(hs.map((h) => `${h.r}${h.c}${h.k[0]}`))].sort().join(',');
const mirrorV = (h: Hole): Hole => ({ ...h, c: 3 - h.c });
const mirrorH = (h: Hole): Hole => ({ ...h, r: 3 - h.r });

function Paper({ cols, rows, fold, holes, ghost, size = 110 }: { cols: [number, number]; rows: [number, number]; fold?: Side; holes?: Hole[]; ghost?: boolean; size?: number }) {
  const g = 20, o = 10;
  const x0 = o + cols[0] * g, y0 = o + rows[0] * g, w = (cols[1] - cols[0] + 1) * g, h = (rows[1] - rows[0] + 1) * g;
  let line = null, arrow = null;
  if (fold) {
    const mx = x0 + w / 2, my = y0 + h / 2;
    if (fold === 'L' || fold === 'R') {
      line = <line x1={mx} y1={y0 - 4} x2={mx} y2={y0 + h + 4} stroke={INK} strokeWidth={1.6} strokeDasharray="4 3" />;
      const s = fold === 'L' ? 1 : -1, from = mx - s * w / 4, to = mx + s * w / 4;
      arrow = <path d={`M${from} ${my} Q ${mx} ${my - 22} ${to} ${my}`} fill="none" stroke={BLUE} strokeWidth={2.4} markerEnd="url(#arrowhead)" />;
    } else {
      line = <line x1={x0 - 4} y1={my} x2={x0 + w + 4} y2={my} stroke={INK} strokeWidth={1.6} strokeDasharray="4 3" />;
      const s = fold === 'T' ? 1 : -1, from = my - s * h / 4, to = my + s * h / 4;
      arrow = <path d={`M${mx} ${from} Q ${mx + 22} ${my} ${mx} ${to}`} fill="none" stroke={BLUE} strokeWidth={2.4} markerEnd="url(#arrowhead)" />;
    }
  }
  return (
    <Fig size={size} label="紙張">
      {ghost && <rect x={o} y={o} width={80} height={80} fill="none" stroke="#C9C6BF" strokeWidth={1.2} strokeDasharray="3 3" />}
      <rect x={x0} y={y0} width={w} height={h} fill="#fff" {...strokeProps} />
      {line}
      {arrow}
      {holes?.map((hh, i) => hh.k === 'circle'
        ? <circle key={i} cx={o + hh.c * g + 10} cy={o + hh.r * g + 10} r={5.2} fill={INK} />
        : <rect key={i} x={o + hh.c * g + 5} y={o + hh.r * g + 5} width={10} height={10} fill={INK} />)}
    </Fig>
  );
}

export function punchQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const v: Side = rng.pick(['L', 'R']), h: Side = rng.pick(['T', 'B']);
    // 基礎：摺一次；標準、進階：摺兩次
    const order: Side[] = level === 1 ? [rng.pick([v, h])] : rng.shuffle([v, h]);
    const colR: [number, number] = order.includes('L') ? [2, 3] : order.includes('R') ? [0, 1] : [0, 3];
    const rowR: [number, number] = order.includes('T') ? [2, 3] : order.includes('B') ? [0, 1] : [0, 3];
    const n = level === 3 ? 2 : 1;
    const kinds = rng.shuffle<'circle' | 'square'>(['circle', 'square']);
    const holes: Hole[] = [];
    while (holes.length < n) {
      const hh: Hole = { r: rng.int(rowR[0], rowR[1]), c: rng.int(colR[0], colR[1]), k: kinds[holes.length] };
      if (!holes.some((x) => x.r === hh.r && x.c === hh.c)) holes.push(hh);
    }
    const hasV = order.some((s) => s === 'L' || s === 'R'), hasH = order.some((s) => s === 'T' || s === 'B');
    const unfold = (useV: boolean, useH: boolean, hs = holes) => {
      let out = [...hs];
      if (useV) out = [...out, ...out.map(mirrorV)];
      if (useH) out = [...out, ...out.map(mirrorH)];
      return out;
    };
    const ans = unfold(hasV, hasH);
    const cands: Hole[][] = [
      unfold(!hasV, !hasH), unfold(hasV, !hasH), unfold(!hasV, hasH), unfold(true, true), holes,
      unfold(hasV, hasH, holes.map((x) => ({ ...x, c: x.c === colR[0] ? colR[1] : colR[0] }))),
      unfold(hasV, hasH, holes.map((x) => ({ ...x, r: x.r === rowR[0] ? rowR[1] : rowR[0] }))),
      unfold(hasV, hasH, holes.map((x) => ({ ...x, k: x.k === 'circle' ? 'square' : 'circle' }))),
    ];
    const ak = holeKey(ans);
    const uniq = new Map<string, Hole[]>();
    for (const c of rng.shuffle(cands)) { const k = holeKey(c); if (k !== ak && !uniq.has(k)) uniq.set(k, c); }
    const wrong = [...uniq.values()].slice(0, 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, wrong, holeKey);
    // 摺紙步驟圖
    const steps = [];
    let cr: [number, number] = [0, 3], rr: [number, number] = [0, 3];
    for (const s of order) {
      steps.push(<Paper key={steps.length} cols={cr} rows={rr} fold={s} ghost={steps.length > 0} />);
      if (s === 'L') cr = [2, 3]; if (s === 'R') cr = [0, 1]; if (s === 'T') rr = [2, 3]; if (s === 'B') rr = [0, 1];
    }
    steps.push(<Paper key="p" cols={cr} rows={rr} holes={holes} ghost />);
    const names: Record<Side, string> = { L: '左半邊往右摺', R: '右半邊往左摺', T: '上半邊往下摺', B: '下半邊往上摺' };
    return {
      id: qid('punch'), dim: 'spatial', type: '空間摺疊', level, prompt: '一張正方形的紙依照圖示對摺，最後在摺好的紙上打洞。把紙完全攤開後，會是下列哪一個？', layout: 'grid',
      stem: <div className="fig-row fold-steps">{steps.map((s, i) => <div key={i} className="fold-step"><span>{i + 1}</span>{s}</div>)}</div>,
      options: items.map((hs) => <Paper cols={[0, 3]} rows={[0, 3]} holes={hs} size={92} />), optionKeys: items.map(holeKey), answer,
      explain: `紙先${order.map((s) => names[s]).join('，再')}，所以洞會穿過${order.length === 1 ? '兩' : '四'}層紙。攤開時，每個洞都會沿著摺線對稱出現，${order.length === 1 ? '總共變成兩倍' : '左右、上下各對稱一次'}。`,
    };
  });
}
