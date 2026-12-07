import { assemble, qid, retry, Rng, type Question } from '../engine/core';
import { Board, BLUE, Cell, CellFig, cellKey, Fig, FILL_NAME, type Fill, INK, Line, Shape, SHAPE_NAME, type ShapeKind, strokeProps, YELLOW } from '../engine/draw';

const SHAPES: ShapeKind[] = ['circle', 'square', 'triangle'];
const FILLS: Fill[] = ['blue', 'yellow', 'white'];
type Attr = 'shape' | 'count' | 'fill';
type Rule = 'constant' | 'cycle' | 'step';
const ATTRS: Attr[] = ['shape', 'count', 'fill'];

// ---------- 圖形推理：九宮格 ----------
function buildMatrix(rng: Rng, level: 1 | 2 | 3) {
  const counts = rng.sample([1, 2, 3, 4], 3).sort((a, b) => a - b);
  const values: Record<Attr, (string | number)[]> = { shape: rng.shuffle(SHAPES), count: counts, fill: rng.shuffle(FILLS) };
  // level 1：一個屬性在變；level 2：兩個；level 3：三個都在變
  const changing = rng.sample(ATTRS, level);
  const rules = {} as Record<Attr, Rule>;
  for (const a of ATTRS) rules[a] = changing.includes(a) ? rng.pick<Rule>(['cycle', 'step']) : 'constant';
  const grid: Cell[] = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const cell = {} as Record<Attr, string | number>;
      for (const a of ATTRS) {
        const v = values[a];
        cell[a] = rules[a] === 'constant' ? v[r] : rules[a] === 'step' ? v[c] : v[(c + r) % 3];
      }
      grid.push(cell as unknown as Cell);
    }
  return { grid, rules };
}

/** 候選答案放進空格後，第三列是否仍符合前兩列的規律 */
export function matrixFits(grid: Cell[], cand: Cell): boolean {
  for (const a of ATTRS) {
    const row = (r: number) => [0, 1, 2].map((c) => (r === 2 && c === 2 ? cand[a] : grid[r * 3 + c][a]));
    const r0 = row(0), r1 = row(1), r2 = row(2);
    const uniform = (x: unknown[]) => new Set(x).size === 1;
    if (uniform(r0) && uniform(r1)) {
      if (!uniform(r2)) return false;
    } else if (r0.join() === r1.join()) {
      if (r2.join() !== r0.join()) return false;
    } else if ([...r2].sort().join() !== [...r0].sort().join()) return false;
  }
  return true;
}

const ruleText: Record<Rule, string> = { constant: '同一列都相同', step: '每一列由左到右的變化相同', cycle: '在每一列各出現一次' };
const attrText: Record<Attr, string> = { shape: '形狀', count: '數量', fill: '顏色' };

export function matrixQ(rng: Rng, level: 1 | 2 | 3 = 2): Question {
  return retry(() => {
    const { grid, rules } = buildMatrix(rng, level);
    const ans = grid[8];
    const pool: Cell[] = [];
    for (const shape of SHAPES) for (const count of [1, 2, 3, 4]) for (const fill of FILLS) pool.push({ shape, count, fill });
    const near = rng.shuffle(pool.filter((p) => ATTRS.filter((a) => p[a] !== ans[a]).length === 1 && !matrixFits(grid, p)));
    if (near.length < 4) throw new Error('not enough distractors');
    const { items, answer } = assemble(rng, ans, near.slice(0, 4), cellKey);
    if (items.filter((o) => matrixFits(grid, o)).length !== 1) throw new Error('ambiguous');
    return {
      id: qid('matrix'), dim: 'logic', type: '圖形推理', prompt: '空格處應填入下列哪一個圖形？', layout: 'grid',
      stem: <Board cols={3} cell={104} cells={grid.map((c, i) => (i === 8 ? null : <CellFig key={i} c={c} />))} />,
      options: items.map((o) => <CellFig c={o} size={76} />),
      optionKeys: items.map(cellKey), answer,
      explain: ATTRS.map((a) => `${attrText[a]}${ruleText[rules[a]]}`).join('；') + '。',
    };
  });
}

// ---------- 圖形推理：指針序列 ----------
function Dial({ thin, thick, size }: { thin: number; thick: number; size?: number }) {
  const P = (a: number, l: number): [number, number] => [50 + l * Math.sin((a * Math.PI) / 180), 50 - l * Math.cos((a * Math.PI) / 180)];
  const [tx, ty] = P(thin, 30);
  const [kx, ky] = P(thick, 19);
  return (
    <Fig size={size} label={`細指針 ${thin} 度，粗指針 ${thick} 度`}>
      <circle cx={50} cy={50} r={40} fill="#fff" {...strokeProps} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const [x1, y1] = P(a, 33); const [x2, y2] = P(a, 38); return <Line key={a} x1={x1} y1={y1} x2={x2} y2={y2} w={1.6} />; })}
      <Line x1={50} y1={50} x2={kx} y2={ky} w={9} />
      <Line x1={50} y1={50} x2={kx} y2={ky} w={5} color={BLUE} />
      <Line x1={50} y1={50} x2={tx} y2={ty} w={2.6} />
      <circle cx={tx} cy={ty} r={4.2} fill={YELLOW} {...strokeProps} />
      <circle cx={50} cy={50} r={3.4} fill={INK} />
    </Fig>
  );
}

export function dialQ(rng: Rng): Question {
  return retry(() => {
    const dThin = rng.pick([45, 90, -45, 135]);
    const dThick = rng.pick([90, -90, 45, -45, 180].filter((d) => d !== dThin));
    const s1 = rng.int(0, 7) * 45, s2 = rng.int(0, 7) * 45;
    const mod = (x: number) => ((x % 360) + 360) % 360;
    const at = (i: number): [number, number] => [mod(s1 + dThin * i), mod(s2 + dThick * i)];
    const frames = [0, 1, 2, 3, 4].map(at);
    if (frames.some(([a, b]) => a === b)) throw new Error('overlap');
    const [a, b] = frames[4];
    const cand: [number, number][] = [[mod(a + 45), b], [mod(a - 45), b], [a, mod(b + 90)], [a, mod(b + 180)], [mod(a + dThin), b], [mod(a + 45), mod(b - 90)]];
    const ds = rng.shuffle(cand.filter(([x, y]) => x !== y && !(x === a && y === b))).filter((v, i, arr) => arr.findIndex((w) => w.join() === v.join()) === i).slice(0, 4);
    if (ds.length < 4) throw new Error('few');
    const { items, answer } = assemble(rng, frames[4], ds, (v) => v.join());
    const turn = (d: number) => (d === 180 ? '轉 180 度' : `${d > 0 ? '順' : '逆'}時針轉 ${Math.abs(d)} 度`);
    return {
      id: qid('dial'), dim: 'logic', type: '圖形推理', prompt: '依照規律，空格處應為下列哪一個圖形？', layout: 'grid',
      stem: <Board cols={5} cell={100} cells={[...frames.slice(0, 4).map(([x, y], i) => <Dial key={i} thin={x} thick={y} />), null]} />,
      options: items.map(([x, y]) => <Dial thin={x} thick={y} size={84} />),
      optionKeys: items.map((v) => v.join()), answer,
      explain: `細指針每次${turn(dThin)}，藍色粗指針每次${turn(dThick)}。`,
    };
  });
}

// ---------- 圖形推理：找出不同類 ----------
function PolyDots({ sides, dots, size }: { sides: number; dots: number; size?: number }) {
  const pts = Array.from({ length: sides }, (_, i) => { const a = ((-90 + (360 * i) / sides) * Math.PI) / 180; return `${50 + 36 * Math.cos(a)},${52 + 36 * Math.sin(a)}`; }).join(' ');
  return (
    <Fig size={size} label={`${sides} 邊形，裡面有 ${dots} 個圓點`}>
      <polygon points={pts} fill={YELLOW} {...strokeProps} />
      {Array.from({ length: dots }, (_, i) => { const a = ((-90 + (360 * i) / dots) * Math.PI) / 180; const rr = dots === 1 ? 0 : 13; return <circle key={i} cx={50 + rr * Math.cos(a)} cy={52 + rr * Math.sin(a)} r={4.4} fill={INK} />; })}
    </Fig>
  );
}
function TwoRows({ blue, yellow, size }: { blue: number; yellow: number; size?: number }) {
  const xs = (n: number) => Array.from({ length: n }, (_, i) => 50 + (i - (n - 1) / 2) * 19);
  return (
    <Fig size={size} label={`${blue} 個藍色圓形，${yellow} 個黃色方形`}>
      {xs(blue).map((x, i) => <Shape key={`b${i}`} kind="circle" cx={x} cy={33} r={7.5} fill={BLUE} />)}
      {xs(yellow).map((x, i) => <Shape key={`y${i}`} kind="square" cx={x} cy={68} r={8.5} fill={YELLOW} />)}
    </Fig>
  );
}

export function oddOneQ(rng: Rng): Question {
  return retry(() => {
    if (rng.next() < 0.5) {
      const sides = rng.sample([3, 4, 5, 6], 4);
      const oddSides = rng.pick([4, 5, 6]);
      const oddDots = oddSides + rng.pick([-1, 1]);
      if (oddDots < 3 || oddDots > 6) throw new Error('range');
      const { items, answer } = assemble(rng, [oddSides, oddDots], sides.map((s) => [s, s]), (v) => v.join());
      return {
        id: qid('odd'), dim: 'logic', type: '圖形推理', prompt: '下列哪一個圖形與其他四個不同類？', layout: 'grid',
        options: items.map(([s, d]) => <PolyDots sides={s} dots={d} size={88} />), optionKeys: items.map((v) => v.join()), answer,
        explain: '其他四個圖形的圓點數都等於邊數，只有這一個不相等。',
      };
    }
    const more = rng.next() < 0.5; // true：其他四個藍色比較多
    const pairs: [number, number][] = [];
    while (pairs.length < 4) {
      const a = rng.int(1, 4), b = rng.int(1, 4);
      if (a === b) continue;
      const p: [number, number] = more ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
      if (!pairs.some((q) => q.join() === p.join())) pairs.push(p);
    }
    const base = rng.pick(pairs);
    const odd: [number, number] = [base[1], base[0]];
    // 奇數項的總數必須和某個正常項相同，避免「總數最多／最少」也說得通
    const { items, answer } = assemble(rng, odd, pairs, (v) => v.join());
    const totals = pairs.map(([a, b]) => a + b);
    if (!totals.includes(odd[0] + odd[1])) throw new Error('total leak');
    return {
      id: qid('odd'), dim: 'logic', type: '圖形推理', prompt: '下列哪一個圖形與其他四個不同類？', layout: 'grid',
      options: items.map(([b, y]) => <TwoRows blue={b} yellow={y} size={88} />), optionKeys: items.map((v) => v.join()), answer,
      explain: `其他四個圖形都是藍色圓形比黃色方形${more ? '多' : '少'}，只有這一個相反。`,
    };
  });
}

// ---------- 歸納推理：字母與數字的規律 ----------
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function Chips({ items }: { items: (string | null)[] }) {
  return <Board cols={items.length} cell={76} cells={items.map((t, i) => (t === null ? null : <span key={i} className="chip-text">{t}</span>))} />;
}

export function inductionQ(rng: Rng): Question {
  return retry(() => {
    const kind = rng.int(0, 2);
    let seq: string[], ans: string, wrong: string[], explain: string;
    if (kind === 0) {
      const step = rng.int(2, 4), start = rng.int(0, 25 - step * 5);
      const at = (i: number) => AZ[start + step * i];
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [AZ[start + step * 4 - 1], AZ[start + step * 4 + 1], AZ[start + step * 3 + 1]];
      explain = `每次往後跳 ${step} 個字母。`;
    } else if (kind === 1) {
      const start = rng.int(0, 8);
      const at = (i: number) => AZ[start + i] + AZ[25 - start - i];
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [AZ[start + 4] + AZ[25 - start - 3], AZ[start + 5] + AZ[25 - start - 4], AZ[start + 4] + AZ[25 - start - 5]];
      explain = '第一個字母每次往後一個，第二個字母每次往前一個。';
    } else {
      const ls = rng.int(1, 2), ns = rng.int(2, 3), l0 = rng.int(0, 10), n0 = rng.int(1, 5);
      const at = (i: number) => AZ[l0 + ls * i] + String(n0 + ns * i);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [AZ[l0 + ls * 4] + String(n0 + ns * 4 + 1), AZ[l0 + ls * 4 + 1] + String(n0 + ns * 4), AZ[l0 + ls * 3] + String(n0 + ns * 4)];
      explain = `字母每次往後 ${ls} 個，數字每次加 ${ns}。`;
    }
    const { items, answer } = assemble(rng, ans, wrong, (s) => s);
    return {
      id: qid('induct'), dim: 'logic', type: '歸納推理', prompt: '依照規律，空格處應填入下列哪一項？', layout: 'row',
      stem: <Chips items={[...seq, null]} />, options: items, optionKeys: items, answer, explain,
    };
  });
}

// ---------- 演繹推理 ----------
const GROUPS = ['業務部的人', '參加培訓的人', '通過考核的人', '領到證書的人', '會開車的人', '住在市區的人', '戴眼鏡的人', '上早班的人', '參加社團的人', '會說日語的人'];

export function syllogismQ(rng: Rng): Question {
  return retry(() => {
    const [A, B, C] = rng.sample(GROUPS, 3);
    const all = (x: string, y: string) => `所有${x}都是${y}`;
    const some = (x: string, y: string) => `有些${x}是${y}`;
    const none = (x: string, y: string) => `沒有${x}是${y}`;
    const someNot = (x: string, y: string) => `有些${x}不是${y}`;
    const NONE = '以上三項都無法確定';
    const forms: { p: string[]; ans: string; wrong: string[]; why: string; fixedLast?: boolean }[] = [
      { p: [all(A, B), all(B, C)], ans: all(A, C), wrong: [all(C, A), all(B, A), none(A, C)], why: `${A}全部包含在${B}裡，${B}又全部包含在${C}裡。` },
      { p: [all(A, B), none(B, C)], ans: none(A, C), wrong: [some(A, C), all(C, A), all(B, A)], why: `${A}全部是${B}，而${B}和${C}完全不重疊。` },
      { p: [all(A, B), some(A, C)], ans: some(B, C), wrong: [all(B, C), all(C, B), none(B, C)], why: `那些同時是${C}的${A}，本身也是${B}。` },
      { p: [all(A, B), someNot(C, B)], ans: someNot(C, A), wrong: [all(C, A), someNot(A, B), all(B, A)], why: `不是${B}的那些${C}，一定也不是${A}。` },
      { p: [all(A, B), some(B, C)], ans: NONE, wrong: [some(A, C), all(C, B), none(A, C)], why: `是${C}的那些${B}，可能是${A}，也可能不是，所以前三項都無法確定。`, fixedLast: true },
    ];
    const f = rng.pick(forms);
    let items: string[], answer: number;
    if (f.fixedLast) { items = [...rng.shuffle(f.wrong), f.ans]; answer = 3; }
    else ({ items, answer } = assemble(rng, f.ans, f.wrong, (s) => s));
    return {
      id: qid('syl'), dim: 'logic', type: '演繹推理', prompt: '根據以上兩句話，下列哪一項一定正確？', layout: 'list',
      stem: <div className="stem">{f.p.map((s, i) => <div key={i}>{s}。</div>)}</div>,
      options: items, optionKeys: items, answer, explain: f.why,
    };
  });
}

const NAMES = ['小安', '小白', '小陳', '小丁', '小方', '小高', '小何', '小江'];
export function orderQ(rng: Rng): Question {
  return retry(() => {
    const dim = rng.pick([{ more: '高', less: '矮' }, { more: '重', less: '輕' }, { more: '快', less: '慢' }, { more: '年長', less: '年輕' }]);
    const order = rng.sample(NAMES, 4); // 由多到少
    const clues = rng.shuffle([0, 1, 2]).map((i) => (rng.next() < 0.5 ? `${order[i]}比${order[i + 1]}${dim.more}` : `${order[i + 1]}比${order[i]}${dim.less}`));
    const ask = rng.pick([{ t: `最${dim.more}`, i: 0 }, { t: `最${dim.less}`, i: 3 }, { t: `第二${dim.more}`, i: 1 }]);
    const { items, answer } = assemble(rng, order[ask.i], order.filter((_, i) => i !== ask.i), (s) => s);
    return {
      id: qid('order'), dim: 'logic', type: '演繹推理', prompt: `四個人當中，誰${ask.t}？`, layout: 'row',
      stem: <div className="stem">{clues.map((s, i) => <div key={i}>{s}。</div>)}</div>,
      options: items, optionKeys: items, answer, explain: `由${dim.more}到${dim.less}依序是：${order.join('、')}。`,
    };
  });
}

export { SHAPE_NAME, FILL_NAME };
