import { assemble, qid, retry, Rng, type Question } from '../engine/core';
import { Board, Fig, INK, strokeProps, YELLOW } from '../engine/draw';

// ---------- 數字推理：數列 ----------
type Fam = { name: string; predict: (xs: number[]) => number | null };
const eq = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const diffs = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]);

/** 常見的數列規則。用來檢查：凡是能解釋題目數字的規則，推出的答案都必須相同 */
export const FAMILIES: Fam[] = [
  { name: '等差', predict: (xs) => { const d = diffs(xs); return d.every((x) => x === d[0]) ? xs.at(-1)! + d[0] : null; } },
  { name: '等比', predict: (xs) => { if (xs.some((x) => x === 0)) return null; const r = xs[1] / xs[0]; return xs.every((x, i) => i === 0 || eq(x / xs[i - 1], r)) ? xs.at(-1)! * r : null; } },
  { name: '二階等差', predict: (xs) => { const d = diffs(xs); const dd = diffs(d); return dd.every((x) => x === dd[0]) ? xs.at(-1)! + d.at(-1)! + dd[0] : null; } },
  { name: '三階等差', predict: (xs) => { const d3 = diffs(diffs(diffs(xs))); if (d3.length < 2 || !d3.every((x) => x === d3[0])) return null; const d = diffs(xs), dd = diffs(d); return xs.at(-1)! + d.at(-1)! + dd.at(-1)! + d3[0]; } },
  { name: '前兩項相加', predict: (xs) => (xs.every((x, i) => i < 2 || x === xs[i - 1] + xs[i - 2]) ? xs.at(-1)! + xs.at(-2)! : null) },
  { name: '交錯', predict: (xs) => { const n = xs.length; const sub = xs.filter((_, i) => i % 2 === n % 2); const d = diffs(sub); return sub.length >= 3 && d.every((x) => x === d[0]) ? sub.at(-1)! + d[0] : null; } },
  { name: '乘加', predict: (xs) => { // x(n+1) = a·x(n) + b
    const [x0, x1, x2] = xs; if (x1 === x0) return null; const a = (x2 - x1) / (x1 - x0); const b = x1 - a * x0;
    if (!Number.isInteger(a) || !Number.isInteger(b)) return null; return xs.every((x, i) => i === 0 || eq(x, a * xs[i - 1] + b)) ? a * xs.at(-1)! + b : null; } },
  { name: '差為等比', predict: (xs) => { const d = diffs(xs); if (d.some((x) => x === 0)) return null; const r = d[1] / d[0]; return d.every((x, i) => i === 0 || eq(x / d[i - 1], r)) && Number.isInteger(d.at(-1)! * r) ? xs.at(-1)! + d.at(-1)! * r : null; } },
];

export function seriesAnswers(xs: number[]): Set<number> {
  const s = new Set<number>();
  for (const f of FAMILIES) { const p = f.predict(xs); if (p !== null && Number.isFinite(p)) s.add(Math.round(p * 1e6) / 1e6); }
  return s;
}

interface Made { xs: number[]; ans: number; why: string }
function makeSeries(rng: Rng): Made {
  const k = rng.int(0, 7);
  if (k === 0) { const a = rng.int(2, 30), d = rng.pick([3, 4, 6, 7, 8, 9, 11, 13, -3, -4, -6, -7]); const s = [0, 1, 2, 3, 4, 5].map((i) => a + d * i + (d < 0 ? 60 : 0)); return { xs: s.slice(0, 5), ans: s[5], why: `每一項都${d > 0 ? '加' : '減'} ${Math.abs(d)}。` }; }
  if (k === 1) { const a = rng.int(1, 5), r = rng.pick([2, 3]); const s = [0, 1, 2, 3, 4, 5].map((i) => a * r ** i); return { xs: s.slice(0, 5), ans: s[5], why: `每一項都乘以 ${r}。` }; }
  if (k === 2) { const a = rng.int(1, 20), d0 = rng.int(1, 5), dd = rng.int(1, 3); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] + d0 + dd * i); return { xs: s.slice(0, 5), ans: s[5], why: `相鄰兩項的差依序是 ${diffs(s).join('、')}，每次多 ${dd}。` }; }
  if (k === 3) { const a = rng.int(1, 6), b = rng.int(a, a + 6); const s = [a, b]; for (let i = 2; i < 6; i++) s.push(s[i - 1] + s[i - 2]); return { xs: s.slice(0, 5), ans: s[5], why: '從第三項開始，每一項都是前兩項相加。' }; }
  if (k === 4) { // 兩組交錯
    const a = rng.int(1, 9), d1 = rng.int(2, 5), b = rng.int(20, 40), d2 = -rng.int(2, 5);
    const s = [0, 1, 2, 3, 4, 5, 6].map((i) => (i % 2 === 0 ? a + d1 * (i / 2) : b + d2 * ((i - 1) / 2)));
    return { xs: s.slice(0, 6), ans: s[6], why: `單數項是 ${a} 起每次加 ${d1}，雙數項是 ${b} 起每次減 ${-d2}，兩組交錯排列。` };
  }
  if (k === 5) { const off = rng.int(-3, 3), st = rng.int(1, 4); const s = [0, 1, 2, 3, 4, 5].map((i) => (st + i) ** 2 + off); return { xs: s.slice(0, 5), ans: s[5], why: `依序是 ${[0, 1, 2, 3, 4, 5].map((i) => `${st + i}²`).join('、')}${off ? `，再${off > 0 ? '加' : '減'} ${Math.abs(off)}` : ''}。` }; }
  if (k === 6) { const a = rng.int(1, 4), m = rng.pick([2, 3]), c = rng.pick([1, -1, 2]); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] * m + c); return { xs: s.slice(0, 5), ans: s[5], why: `每一項乘以 ${m} 再${c > 0 ? '加' : '減'} ${Math.abs(c)}。` }; }
  const a = rng.int(1, 10), d0 = rng.pick([1, 2, 3]); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] + d0 * 2 ** i);
  return { xs: s.slice(0, 5), ans: s[5], why: `相鄰兩項的差依序是 ${diffs(s).join('、')}，每次變成兩倍。` };
}

export function seriesQ(rng: Rng): Question {
  return retry(() => {
    const { xs, ans, why } = makeSeries(rng);
    const fits = seriesAnswers(xs);
    if (fits.size !== 1 || !fits.has(ans)) throw new Error('ambiguous series');
    const d = Math.abs(xs.at(-1)! - xs.at(-2)!) || 2;
    const pool = [ans + 1, ans - 1, ans + 2, ans - 2, xs.at(-1)! + d, ans + d, ans - d, ans + 10, ans - 10].filter((x) => x !== ans && x >= 0 && !fits.has(x));
    const wrong = rng.sample([...new Set(pool)], 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, wrong, String);
    return {
      id: qid('series'), dim: 'numeric', type: '數字推理', prompt: '依照規律，空格處應填入哪一個數字？', layout: 'row',
      stem: <Board cols={xs.length + 1} cell={72} cells={[...xs.map((x, i) => <span key={i} className="chip-text">{x}</span>), null]} />,
      options: items.map(String), optionKeys: items.map(String), answer, explain: why,
    };
  });
}

// ---------- 圖形推理：三角形數字 ----------
type TriRule = { f: (a: number, b: number, c: number) => number; text: string };
export const TRI_RULES: TriRule[] = [
  { f: (a, b, c) => a + b + c, text: '三個角的數字相加' },
  { f: (a, b, c) => a * b - c, text: '上方的數字乘以左下的數字，再減去右下的數字' },
  { f: (a, b, c) => (a + b) * c, text: '上方加左下，再乘以右下' },
  { f: (a, b, c) => a * b + c, text: '上方乘以左下，再加上右下' },
  { f: (a, b, c) => a * (b + c), text: '左下加右下，再乘以上方' },
  { f: (a, b, c) => a + b - c, text: '上方加左下，再減去右下' },
];

function Tri({ a, b, c, mid, size = 120 }: { a: number; b: number; c: number; mid: number | null; size?: number }) {
  return (
    <Fig size={size} label={`三角形，上方 ${a}，左下 ${b}，右下 ${c}，中間${mid === null ? '空格' : ` ${mid}`}`}>
      <polygon points="50,14 12,84 88,84" fill="#fff" {...strokeProps} />
      <text x={50} y={9} className="fig-num" textAnchor="middle">{a}</text>
      <text x={7} y={96} className="fig-num" textAnchor="middle">{b}</text>
      <text x={93} y={96} className="fig-num" textAnchor="middle">{c}</text>
      {mid === null ? (
        <rect x={37} y={50} width={26} height={22} rx={3} fill="url(#hatch)" stroke={INK} strokeWidth={1.4} />
      ) : (
        <>
          <rect x={35} y={49} width={30} height={24} rx={4} fill={YELLOW} stroke={INK} strokeWidth={1.4} />
          <text x={50} y={66} className="fig-num" textAnchor="middle">{mid}</text>
        </>
      )}
    </Fig>
  );
}

export function triangleQ(rng: Rng): Question {
  return retry(() => {
    const rule = rng.pick(TRI_RULES);
    const tri = () => [rng.int(1, 9), rng.int(1, 9), rng.int(1, 9)] as [number, number, number];
    const ts = [tri(), tri(), tri()];
    const vals = ts.map(([a, b, c]) => rule.f(a, b, c));
    if (vals.some((v) => v < 0 || v > 99) || new Set(vals).size < 3) throw new Error('range');
    // 其他規則如果也能解釋前兩個三角形，就換一組數字
    for (const r of TRI_RULES) if (r !== rule && [0, 1].every((i) => r.f(...ts[i]) === vals[i])) throw new Error('ambiguous');
    const ans = vals[2];
    const pool = TRI_RULES.filter((r) => r !== rule).map((r) => r.f(...ts[2])).concat([ans + 1, ans - 1, ans + 2]).filter((x) => x !== ans && x >= 0);
    const wrong = rng.sample([...new Set(pool)], 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, wrong, String);
    const [a, b, c] = ts[2];
    return {
      id: qid('tri'), dim: 'numeric', type: '圖形推理', prompt: '三角形中間的數字由三個角的數字算出來。空格處應填入哪一個數字？', layout: 'row',
      stem: <div className="fig-row">{ts.map((t, i) => <Tri key={i} a={t[0]} b={t[1]} c={t[2]} mid={i === 2 ? null : vals[i]} />)}</div>,
      options: items.map(String), optionKeys: items.map(String), answer,
      explain: `規則是${rule.text}。最後一個三角形：上方 ${a}、左下 ${b}、右下 ${c}，算出來是 ${ans}。`,
    };
  });
}
