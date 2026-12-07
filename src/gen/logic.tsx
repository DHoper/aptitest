import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { BLUE, Board, type Cell, CellFig, cellKey, Fig, FILL, type Fill, INK, Line, Shape, type ShapeKind, strokeProps, YELLOW } from '../engine/draw';

const SHAPES: ShapeKind[] = ['circle', 'square', 'triangle'];
const FILLS: Fill[] = ['blue', 'yellow', 'white'];
type Attr = 'shape' | 'count' | 'fill';
type Rule = 'constant' | 'cycle' | 'step';
const ATTRS: Attr[] = ['shape', 'count', 'fill'];

// ================= 圖形推理：九宮格 =================
function buildMatrix(rng: Rng, level: Level) {
  const counts = rng.sample([1, 2, 3, 4], 3).sort((a, b) => a - b);
  const values: Record<Attr, (string | number)[]> = { shape: rng.shuffle(SHAPES), count: counts, fill: rng.shuffle(FILLS) };
  // 基礎：一個屬性在變；標準：兩個；進階：三個都在變
  const changing = rng.sample(ATTRS, level);
  const rules = {} as Record<Attr, Rule>;
  for (const a of ATTRS) rules[a] = changing.includes(a) ? (level === 1 ? 'step' : rng.pick<Rule>(['cycle', 'step'])) : 'constant';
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

export function matrixQ(rng: Rng, level: Level = 2): Question {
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
      id: qid('matrix'), dim: 'logic', type: '圖形推理', level, prompt: '空格處應填入下列哪一個圖形？', layout: 'grid',
      stem: <Board cols={3} cell={104} cells={grid.map((c, i) => (i === 8 ? null : <CellFig key={i} c={c} />))} />,
      options: items.map((o) => <CellFig c={o} size={76} />),
      optionKeys: items.map(cellKey), answer,
      explain: ATTRS.map((a) => `${attrText[a]}${ruleText[rules[a]]}`).join('；') + '。',
    };
  });
}

// ================= 圖形推理：指針序列 =================
function Dial({ thin, thick, size }: { thin: number; thick: number; size?: number }) {
  const P = (a: number, l: number): [number, number] => [50 + l * Math.sin((a * Math.PI) / 180), 50 - l * Math.cos((a * Math.PI) / 180)];
  const [tx, ty] = P(thin, 32);
  // 粗指針畫成藍色寬箭頭，和細指針的形狀、長度都明顯不同，避免被當成時鐘的時針分針
  const wedge = [P(thick, 25), P(thick + 90, 6.5), P(thick - 90, 6.5)].map((x) => x.join(',')).join(' ');
  return (
    <Fig size={size} label={`黃點細針 ${thin} 度，藍色箭頭 ${thick} 度`}>
      <circle cx={50} cy={50} r={40} fill="#fff" {...strokeProps} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const [x1, y1] = P(a, 35); const [x2, y2] = P(a, 38); return <Line key={a} x1={x1} y1={y1} x2={x2} y2={y2} w={1.4} />; })}
      <polygon points={wedge} fill={BLUE} {...strokeProps} />
      <Line x1={50} y1={50} x2={tx} y2={ty} w={2.4} />
      <circle cx={tx} cy={ty} r={4.2} fill={YELLOW} {...strokeProps} />
      <circle cx={50} cy={50} r={3.4} fill={INK} />
    </Fig>
  );
}

export function dialQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const mod = (x: number) => ((x % 360) + 360) % 360;
    const s1 = rng.int(0, 7) * 45, s2 = rng.int(0, 7) * 45;
    // 基礎：只有細指針在轉；標準：兩根都等速轉；進階：細指針每次多轉 45 度
    const dThin = rng.pick([45, 90, -45, 135]);
    const dThick = level === 1 ? 0 : rng.pick([90, -90, 45, -45, 180].filter((d) => d !== dThin));
    const thinAt = (i: number) => (level === 3 ? mod(s1 + 45 * ((i * (i + 1)) / 2)) : mod(s1 + dThin * i));
    const at = (i: number): [number, number] => [thinAt(i), mod(s2 + dThick * i)];
    const frames = [0, 1, 2, 3, 4].map(at);
    if (frames.some(([a, b]) => a === b)) throw new Error('overlap');
    const [a, b] = frames[4];
    const lastStep = level === 3 ? 180 : dThin;
    const cand: [number, number][] = [[mod(a + 45), b], [mod(a - 45), b], [a, mod(b + 90)], [a, mod(b + 180)], [mod(frames[3][0] + (level === 3 ? 135 : dThin)), b], [mod(a + 45), mod(b - 90)]];
    const ds = rng.shuffle(cand.filter(([x, y]) => x !== y && !(x === a && y === b))).filter((v, i, arr) => arr.findIndex((w) => w.join() === v.join()) === i).slice(0, 4);
    if (ds.length < 4) throw new Error('few');
    const { items, answer } = assemble(rng, frames[4], ds, (v) => v.join());
    const turn = (d: number) => (d === 0 ? '不動' : d === 180 ? '轉 180 度' : `${d > 0 ? '順' : '逆'}時針轉 ${Math.abs(d)} 度`);
    const thinText = level === 3 ? '黃點細針依序順時針轉 45、90、135、180 度（每次多轉 45 度）' : `黃點細針每次${turn(dThin)}`;
    void lastStep;
    return {
      id: qid('dial'), tag: `dial-${dThin}-${dThick}`, dim: 'logic', type: '圖形推理', level, prompt: '圖中的藍色箭頭與黃點細針各自依規律轉動，空格處應為下列哪一個圖形？', layout: 'grid',
      stem: <Board cols={5} cell={100} cells={[...frames.slice(0, 4).map(([x, y], i) => <Dial key={i} thin={x} thick={y} />), null]} />,
      options: items.map(([x, y]) => <Dial thin={x} thick={y} size={84} />),
      optionKeys: items.map((v) => v.join()), answer,
      explain: `${thinText}，藍色箭頭每次${turn(dThick)}。`,
    };
  });
}

// ================= 圖形推理：找出不同類 =================
function PolyDots({ sides, dots, fill = 'yellow', size }: { sides: number; dots: number; fill?: Fill; size?: number }) {
  const pts = Array.from({ length: sides }, (_, i) => { const a = ((-90 + (360 * i) / sides) * Math.PI) / 180; return `${50 + 36 * Math.cos(a)},${52 + 36 * Math.sin(a)}`; }).join(' ');
  return (
    <Fig size={size} label={`${sides} 邊形，裡面有 ${dots} 個圓點`}>
      <polygon points={pts} fill={FILL[fill]} {...strokeProps} />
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
function Trio({ kinds, fill, size }: { kinds: ShapeKind[]; fill: Fill; size?: number }) {
  return (
    <Fig size={size} label={`三個圖形：${kinds.join('、')}`}>
      {kinds.map((k, i) => <Shape key={i} kind={k} cx={22 + i * 28} cy={50} r={10} fill={FILL[fill]} />)}
    </Fig>
  );
}

export function oddOneQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const base = { id: qid('odd'), tag: `odd-${level}`, dim: 'logic' as const, type: '圖形推理', level, prompt: '下列哪一個圖形與其他四個不同類？', layout: 'grid' as const };
    if (level === 1) {
      // 每個圖都是同一種形狀排三個，只有一個混進了不同的形狀
      const fills = rng.sample(FILLS, 3);
      const normal = rng.sample(SHAPES.flatMap((k) => fills.map((f) => ({ kinds: [k, k, k] as ShapeKind[], fill: f }))), 4);
      const k = rng.pick(SHAPES), other = rng.pick(SHAPES.filter((x) => x !== k));
      const kinds: ShapeKind[] = [k, k, k]; kinds[rng.int(0, 2)] = other;
      const odd = { kinds, fill: rng.pick(fills) };
      const key = (v: { kinds: ShapeKind[]; fill: Fill }) => v.kinds.join() + v.fill;
      const { items, answer } = assemble(rng, odd, normal, key);
      return { ...base, options: items.map((v) => <Trio kinds={v.kinds} fill={v.fill} size={88} />), optionKeys: items.map(key), answer, explain: '其他四個圖形裡的三個形狀都一樣，只有這一個混了不同的形狀。' };
    }
    if (level === 2) {
      const more = rng.next() < 0.5; // true：其他四個藍色比較多
      const pairs: [number, number][] = [];
      while (pairs.length < 4) {
        const a = rng.int(1, 4), b = rng.int(1, 4);
        if (a === b) continue;
        const p: [number, number] = more ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
        if (!pairs.some((q) => q.join() === p.join())) pairs.push(p);
      }
      const bs = rng.pick(pairs);
      const odd: [number, number] = [bs[1], bs[0]];
      const { items, answer } = assemble(rng, odd, pairs, (v) => v.join());
      // 奇數項的總數必須和某個正常項相同，避免「總數最多／最少」也說得通
      if (!pairs.map(([a, b]) => a + b).includes(odd[0] + odd[1])) throw new Error('total leak');
      return { ...base, options: items.map(([b, y]) => <TwoRows blue={b} yellow={y} size={88} />), optionKeys: items.map((v) => v.join()), answer, explain: `其他四個圖形都是藍色圓形比黃色方形${more ? '多' : '少'}，只有這一個相反。` };
    }
    // 進階：圓點數和邊數有固定關係（相等，或少一個），底色只是干擾
    const off = rng.pick([0, 1]); // 圓點數＝邊數－off
    const sides = rng.sample([3, 4, 5, 6], 4);
    const oddSides = rng.pick([3, 4, 5, 6]);
    const oddDots = oddSides - off + rng.pick([-1, 1]);
    if (oddDots < 1 || oddDots > 6) throw new Error('range');
    const normal = sides.map((sd) => ({ s: sd, d: sd - off }));
    // 底色分成 3＋2 兩組，奇數圖形放在 3 個那組，避免「顏色不同」也成為答案
    const [c3, c2] = rng.sample(FILLS, 2);
    const fillsN = rng.shuffle([c3, c3, c2, c2]);
    const odd = { s: oddSides, d: oddDots, f: c3 };
    const norm = normal.map((v, i) => ({ ...v, f: fillsN[i] }));
    const key = (v: { s: number; d: number; f: Fill }) => `${v.s}-${v.d}-${v.f}`;
    const { items, answer } = assemble(rng, odd, norm, key);
    return { ...base, options: items.map((v) => <PolyDots sides={v.s} dots={v.d} fill={v.f} size={88} />), optionKeys: items.map(key), answer,
      explain: off === 0 ? '其他四個圖形的圓點數都等於邊數，只有這一個不相等；底色和規律無關。' : '其他四個圖形的圓點數都比邊數少一個，只有這一個不是；底色和規律無關。' };
  });
}

// ================= 歸納推理：字母與數字的規律 =================
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function Chips({ items }: { items: (string | null)[] }) {
  return <Board cols={items.length} cell={76} cells={items.map((t, i) => (t === null ? null : <span key={i} className="chip-text">{t}</span>))} />;
}

export function inductionQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const kind = level === 1 ? rng.pick(['step', 'back', 'slide', 'pos']) : level === 2 ? rng.pick(['pair', 'mix']) : rng.pick(['grow', 'zip', 'square']);
    let seq: string[], ans: string, wrong: string[], explain: string;
    const L = (i: number) => AZ[i];
    if (kind === 'step' || kind === 'back') {
      const step = rng.int(1, 4) + (kind === 'step' ? 1 : 0), dir = kind === 'step' ? 1 : -1;
      const start = dir > 0 ? rng.int(0, 25 - step * 5) : rng.int(step * 5, 25);
      const at = (i: number) => L(start + dir * step * i);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(start + dir * (step * 4 - 1)), L(start + dir * (step * 4 + 1)), L(start + dir * (step * 3 + 1))];
      explain = `每次往${dir > 0 ? '後' : '前'}${step === 1 ? '一' : `跳 ${step}`} 個字母。`.replace('往前一 個', '往前一個').replace('往後一 個', '往後一個');
    } else if (kind === 'slide') {
      const start = rng.int(0, 20);
      const at = (i: number) => L(start + i) + L(start + i + 1);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(start + 4) + L(start + 6), L(start + 5) + L(start + 6), L(start + 3) + L(start + 5)];
      explain = '每一組是兩個相鄰的字母，下一組整體往後移一個字母。';
    } else if (kind === 'pos') {
      const start = rng.int(0, 20);
      const at = (i: number) => L(start + i) + String(start + i + 1);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(start + 4) + String(start + 4), L(start + 4) + String(start + 6), L(start + 5) + String(start + 5)];
      explain = '數字是字母在字母表中的順序（A 是 1、B 是 2…），字母每次往後一個。';
    } else if (kind === 'pair') {
      const start = rng.int(0, 8);
      const at = (i: number) => L(start + i) + L(25 - start - i);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(start + 4) + L(25 - start - 3), L(start + 5) + L(25 - start - 4), L(start + 4) + L(25 - start - 5)];
      explain = '第一個字母每次往後一個，第二個字母從字母表尾端每次往前一個。';
    } else if (kind === 'mix') {
      const ls = rng.int(1, 2), ns = rng.int(2, 3), l0 = rng.int(0, 10), n0 = rng.int(1, 5);
      const at = (i: number) => L(l0 + ls * i) + String(n0 + ns * i);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(l0 + ls * 4) + String(n0 + ns * 4 + 1), L(l0 + ls * 4 + 1) + String(n0 + ns * 4), L(l0 + ls * 3) + String(n0 + ns * 4)];
      explain = `字母每次往後 ${ls} 個，數字每次加 ${ns}。`;
    } else if (kind === 'grow') {
      const dir = rng.pick([1, -1]);
      const start = dir > 0 ? rng.int(0, 15) : rng.int(10, 25);
      const pos = [0, 1, 3, 6, 10].map((d) => start + dir * d);
      seq = pos.slice(0, 4).map(L); ans = L(pos[4]);
      wrong = [L(pos[3] + dir * 3), L(pos[3] + dir * 5), L(pos[3] + dir * 2)];
      explain = `相鄰兩個字母的間隔依序是 1、2、3，下一次要往${dir > 0 ? '後' : '前'}跳 4 個字母。`;
    } else if (kind === 'zip') {
      // 兩組字母交錯：一組往後、一組往前
      const a0 = rng.int(0, 8), b0 = rng.int(17, 25);
      const at = (i: number) => (i % 2 === 0 ? L(a0 + i / 2) : L(b0 - (i - 1) / 2));
      seq = [0, 1, 2, 3, 4].map(at); ans = at(5);
      wrong = [L(b0 - 1), L(a0 + 3), L(b0 - 3)];
      explain = `單數位置是 ${L(a0)} 起每次往後一個，雙數位置是 ${L(b0)} 起每次往前一個，兩組交錯排列。`;
    } else {
      const start = rng.int(0, 20);
      const at = (i: number) => L(start + i) + String((i + 1) ** 2);
      seq = [0, 1, 2, 3].map(at); ans = at(4);
      wrong = [L(start + 4) + '20', L(start + 4) + '24', L(start + 5) + '25'];
      explain = '字母每次往後一個，數字依序是 1、4、9、16（1²、2²、3²、4²），下一個是 25。';
    }
    if ([ans, ...wrong, ...seq].some((x) => x.includes('undefined'))) throw new Error('range');
    const { items, answer } = assemble(rng, ans, wrong, (s) => s);
    return {
      id: qid('induct'), tag: `induct-${kind}`, dim: 'logic', type: '歸納推理', level, prompt: '依照規律，空格處應填入下列哪一項？', layout: 'row',
      stem: <Chips items={[...seq, null]} />, options: items, optionKeys: items, answer, explain,
    };
  });
}

// ================= 演繹推理：三段論 =================
const GROUPS = ['業務部的人', '參加培訓的人', '通過考核的人', '領到證書的人', '會開車的人', '住在市區的人', '戴眼鏡的人', '上早班的人', '參加社團的人', '會說日語的人'];

export function syllogismQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const [A, B, C] = rng.sample(GROUPS, 3);
    const all = (x: string, y: string) => `所有${x}都是${y}`;
    const some = (x: string, y: string) => `有些${x}是${y}`;
    const none = (x: string, y: string) => `沒有${x}是${y}`;
    const someNot = (x: string, y: string) => `有些${x}不是${y}`;
    const NONE = '以上三項都無法確定';
    type Form = { p: string[]; ans: string; wrong: string[]; why: string; fixedLast?: boolean };
    const forms: Record<Level, Form[]> = {
      1: [
        { p: [all(A, B), all(B, C)], ans: all(A, C), wrong: [all(C, A), all(B, A), none(A, C)], why: `${A}全部包含在${B}裡，${B}又全部包含在${C}裡，所以${A}全部都是${C}。` },
        { p: [all(A, B), none(B, C)], ans: none(A, C), wrong: [some(A, C), all(C, A), all(B, A)], why: `${A}全部是${B}，而${B}和${C}完全不重疊，所以${A}也和${C}不重疊。` },
      ],
      2: [
        { p: [all(A, B), some(A, C)], ans: some(B, C), wrong: [all(B, C), all(C, B), none(B, C)], why: `那些同時是${C}的${A}，本身也是${B}，所以至少有些${B}是${C}。` },
        { p: [all(A, B), someNot(C, B)], ans: someNot(C, A), wrong: [all(C, A), someNot(A, B), all(B, A)], why: `不是${B}的那些${C}，一定也不是${A}（因為${A}全部是${B}）。` },
        { p: [none(A, B), all(C, B)], ans: none(C, A), wrong: [some(C, A), all(A, C), all(B, C)], why: `${C}全部是${B}，而${A}和${B}完全不重疊，所以${C}和${A}也不重疊。` },
        { p: [all(A, B), all(C, B)], ans: NONE, wrong: [all(A, C), some(A, C), none(A, C)], why: `${A}和${C}都包含在${B}裡，但兩者可能重疊、也可能完全不重疊，所以前三項都無法確定。`, fixedLast: true },
      ],
      3: [
        { p: [all(A, B), some(B, C)], ans: NONE, wrong: [some(A, C), all(C, B), none(A, C)], why: `是${C}的那些${B}，可能是${A}，也可能不是，所以前三項都無法確定。`, fixedLast: true },
        { p: [some(A, B), some(B, C)], ans: NONE, wrong: [some(A, C), some(C, A), none(A, C)], why: `兩句話都只說「有些」，${A}和${C}之間沒有必然的關係，所以前三項都無法確定。`, fixedLast: true },
        { p: [all(A, B), none(C, A)], ans: NONE, wrong: [none(C, B), some(C, B), all(B, A)], why: `${C}不是${A}，但仍可能是${A}以外的${B}，也可能不是，所以前三項都無法確定。`, fixedLast: true },
        { p: [none(A, B), some(C, A)], ans: someNot(C, B), wrong: [none(C, B), some(C, B), all(C, A)], why: `那些是${A}的${C}，一定不是${B}，所以至少有些${C}不是${B}。` },
        { p: [some(A, B), all(B, C)], ans: some(A, C), wrong: [all(A, C), none(A, C), all(C, A)], why: `那些是${B}的${A}，因為${B}全部是${C}，所以也是${C}；因此有些${A}是${C}。` },
        { p: [none(A, B), some(C, B)], ans: someNot(C, A), wrong: [none(C, A), some(C, A), all(A, C)], why: `那些是${B}的${C}，一定不是${A}（因為${A}和${B}不重疊），所以有些${C}不是${A}。` },
      ],
    };
    const f = rng.pick(forms[level]);
    let items: string[], answer: number;
    if (f.fixedLast) { items = [...rng.shuffle(f.wrong), f.ans]; answer = 3; }
    else if (level === 3 || (level === 2 && rng.next() < 0.5)) {
      // 「以上三項都無法確定」也要常常是錯誤選項，否則只要看到它就能猜中答案
      items = [...rng.shuffle([f.ans, f.wrong[0], f.wrong[1]]), NONE];
      answer = items.indexOf(f.ans);
    } else ({ items, answer } = assemble(rng, f.ans, f.wrong, (s) => s));
    return {
      id: qid('syl'), tag: `syl-${level}-${forms[level].indexOf(f)}`, dim: 'logic', type: '演繹推理', level, prompt: '根據以上兩句話，下列哪一項一定正確？', layout: 'list',
      stem: <div className="stem">{f.p.map((s, i) => <div key={i}>{s}。</div>)}</div>,
      options: items, optionKeys: items, answer, explain: f.why,
    };
  });
}

// ================= 演繹推理：排序 =================
const NAMES = ['小安', '小白', '小陳', '小丁', '小方', '小高', '小何', '小江'];
export function orderQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const n = level + 2; // 3、4、5 人
    const dim = rng.pick([{ more: '高', less: '矮' }, { more: '重', less: '輕' }, { more: '快', less: '慢' }, { more: '年長', less: '年輕' }]);
    const order = rng.sample(NAMES, n); // 由多到少
    const clues = rng.shuffle(Array.from({ length: n - 1 }, (_, i) => i)).map((i) => (rng.next() < 0.5 ? `${order[i]}比${order[i + 1]}${dim.more}` : `${order[i + 1]}比${order[i]}${dim.less}`));
    const asks = [{ t: `最${dim.more}`, i: 0 }, { t: `最${dim.less}`, i: n - 1 }, { t: `第二${dim.more}`, i: 1 }];
    if (n === 5) asks.push({ t: `排在正中間（第三${dim.more}）`, i: 2 });
    const ask = level === 1 ? asks[rng.int(0, 1)] : rng.pick(asks);
    const others = rng.sample(order.filter((_, i) => i !== ask.i), 3);
    const { items, answer } = assemble(rng, order[ask.i], others, (s) => s);
    return {
      id: qid('order'), tag: `order-${n}-${ask.t}`, dim: 'logic', type: '演繹推理', level, prompt: `${n} 個人當中，誰${ask.t}？`, layout: 'row',
      stem: <div className="stem">{clues.map((s, i) => <div key={i}>{s}。</div>)}</div>,
      options: items, optionKeys: items, answer, explain: `由${dim.more}到${dim.less}依序是：${order.join('、')}。`,
    };
  });
}

// ================= 條件排程：找出大家都有空的會議時段 =================
const T = (slot: number) => { const m = 9 * 60 + slot * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export function scheduleQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const SLOTS = 18; // 09:00–18:00，每格 30 分鐘
    const people = rng.sample(NAMES, level === 1 ? 3 : 4);
    const dur = level === 3 ? 3 : 2; // 進階 90 分鐘，其餘 60 分鐘
    const lunch = level === 3; // 進階：不能和 12:00–13:00 午休重疊
    const busy: [number, number][][] = people.map(() => []);
    const okStart = (s: number) => s + dur <= SLOTS && (!lunch || s + dur <= 6 || s >= 8);
    const ans = rng.pick(Array.from({ length: SLOTS }, (_, i) => i).filter(okStart));
    // 每人隨機排 2～3 個行程，但都避開答案時段
    for (const b of busy) {
      const k = rng.int(2, level === 1 ? 2 : 3);
      for (let t = 0; t < 40 && b.length < k; t++) {
        const s = rng.int(0, SLOTS - 1), len = rng.int(1, 3), e = Math.min(SLOTS, s + len);
        if (e > ans && s < ans + dur) continue;
        if (b.some(([x, y]) => s < y + 1 && e > x - 1)) continue;
        b.push([s, e]);
      }
      b.sort((x, y) => x[0] - y[0]);
    }
    const conflicts = (s: number) => {
      const who = people.filter((_, i) => busy[i].some(([x, y]) => s < y && s + dur > x));
      if (!okStart(s)) who.push(s + dur > SLOTS ? '超過下班時間' : '午休時間');
      return who;
    };
    if (conflicts(ans).length) throw new Error('bad');
    // 干擾選項：只被一個人卡住的時段最難分辨
    const cands = rng.shuffle(Array.from({ length: SLOTS - dur + 1 }, (_, i) => i).filter((s) => s !== ans && conflicts(s).length > 0));
    const tight = cands.filter((s) => conflicts(s).length === 1);
    const wrong = [...tight, ...cands.filter((s) => !tight.includes(s))].slice(0, 3);
    if (wrong.length < 3) throw new Error('few');
    const allValid = Array.from({ length: SLOTS }, (_, i) => i).filter((s) => okStart(s) && conflicts(s).length === 0);
    if (allValid.length > (level === 1 ? 5 : level === 2 ? 3 : 2)) throw new Error('too easy');
    const { items, answer } = assemble(rng, ans, wrong, String);
    const durText = dur === 3 ? '1 小時 30 分鐘' : '1 小時';
    return {
      id: qid('sched'), tag: `sched-${level}-${ans < 6 ? 'am' : 'pm'}`, dim: 'logic', type: '條件排程', level,
      prompt: `${people.length} 個人要開一場 ${durText}的會議，時間在 09:00 到 18:00 之間${lunch ? '，而且不能占用 12:00–13:00 的午休' : ''}。根據每個人已經排定的行程，會議可以從幾點開始？`,
      layout: 'row',
      stem: (
        <div className="stem">
          {people.map((p, i) => <div key={p}>{p}：{busy[i].map(([s, e]) => `${T(s)}–${T(e)}`).join('、')}</div>)}
        </div>
      ),
      options: items.map((s) => `${T(s)} 開始`), optionKeys: items.map(String), answer,
      explain: `從 ${T(ans)} 開始到 ${T(ans + dur)}，所有人都沒有行程。` + wrong.map((s) => `${T(s)} 開始會和${conflicts(s).join('、')}衝突`).join('；') + '。',
    };
  });
}
