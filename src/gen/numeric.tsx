import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { BLUE, Board, Fig, INK, strokeProps, YELLOW } from '../engine/draw';

// ================= 數字推理：數列 =================
type Fam = { name: string; predict: (xs: number[]) => number | null };
const eq = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const diffs = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]);

/** 常見的數列規則。凡是能解釋題目數字的規則，推出的答案都必須相同，否則換一題 */
export const FAMILIES: Fam[] = [
  { name: '等差', predict: (xs) => { const d = diffs(xs); return d.every((x) => x === d[0]) ? xs.at(-1)! + d[0] : null; } },
  { name: '等比', predict: (xs) => { if (xs.some((x) => x === 0)) return null; const r = xs[1] / xs[0]; return xs.every((x, i) => i === 0 || eq(x / xs[i - 1], r)) ? xs.at(-1)! * r : null; } },
  { name: '二階等差', predict: (xs) => { const d = diffs(xs); const dd = diffs(d); return dd.every((x) => x === dd[0]) ? xs.at(-1)! + d.at(-1)! + dd[0] : null; } },
  { name: '三階等差', predict: (xs) => { const d3 = diffs(diffs(diffs(xs))); if (d3.length < 2 || !d3.every((x) => x === d3[0])) return null; const d = diffs(xs), dd = diffs(d); return xs.at(-1)! + d.at(-1)! + dd.at(-1)! + d3[0]; } },
  { name: '前兩項相加', predict: (xs) => (xs.every((x, i) => i < 2 || x === xs[i - 1] + xs[i - 2]) ? xs.at(-1)! + xs.at(-2)! : null) },
  { name: '交錯', predict: (xs) => { const n = xs.length; const sub = xs.filter((_, i) => i % 2 === n % 2); const d = diffs(sub); return sub.length >= 3 && d.every((x) => x === d[0]) ? sub.at(-1)! + d[0] : null; } },
  { name: '乘加', predict: (xs) => {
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
const SERIES_BY_LEVEL: Record<Level, number[]> = { 1: [0, 1], 2: [2, 3, 5], 3: [4, 6, 7] };
function makeSeries(rng: Rng, level: Level): Made {
  const k = rng.pick(SERIES_BY_LEVEL[level]);
  if (k === 0) { const a = rng.int(2, 30), d = rng.pick([2, 3, 4, 5, 6, 7, 8, 9, -3, -4, -5, -6]); const s = [0, 1, 2, 3, 4, 5].map((i) => a + d * i + (d < 0 ? 50 : 0)); return { xs: s.slice(0, 5), ans: s[5], why: `後一項比前一項${d > 0 ? '多' : '少'} ${Math.abs(d)}。` }; }
  if (k === 1) { const a = rng.int(1, 5), r = rng.pick([2, 3]); const s = [0, 1, 2, 3, 4, 5].map((i) => a * r ** i); return { xs: s.slice(0, 5), ans: s[5], why: `後一項是前一項的 ${r} 倍。` }; }
  if (k === 2) { const a = rng.int(1, 20), d0 = rng.int(1, 5), dd = rng.int(1, 3); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] + d0 + dd * i); return { xs: s.slice(0, 5), ans: s[5], why: `相鄰兩項的差依序是 ${diffs(s).join('、')}，每次多 ${dd}。` }; }
  if (k === 3) { const a = rng.int(1, 6), b = rng.int(a, a + 6); const s = [a, b]; for (let i = 2; i < 6; i++) s.push(s[i - 1] + s[i - 2]); return { xs: s.slice(0, 5), ans: s[5], why: '從第三項開始，每一項是前兩項的和。' }; }
  if (k === 4) {
    const a = rng.int(1, 9), d1 = rng.int(2, 5), b = rng.int(20, 40), d2 = -rng.int(2, 5);
    const s = [0, 1, 2, 3, 4, 5, 6].map((i) => (i % 2 === 0 ? a + d1 * (i / 2) : b + d2 * ((i - 1) / 2)));
    return { xs: s.slice(0, 6), ans: s[6], why: `單數項是 ${a} 起每次加 ${d1}，雙數項是 ${b} 起每次減 ${-d2}，兩組交錯排列。` };
  }
  if (k === 5) { const off = rng.int(-3, 3), st = rng.int(1, 4); const s = [0, 1, 2, 3, 4, 5].map((i) => (st + i) ** 2 + off); return { xs: s.slice(0, 5), ans: s[5], why: `依序是 ${[0, 1, 2, 3, 4, 5].map((i) => `${st + i}²`).join('、')}${off ? `，各${off > 0 ? '加' : '減'} ${Math.abs(off)}` : ''}。` }; }
  if (k === 6) { const a = rng.int(1, 4), m = rng.pick([2, 3]), c = rng.pick([1, -1, 2]); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] * m + c); return { xs: s.slice(0, 5), ans: s[5], why: `前一項乘以 ${m} 再${c > 0 ? '加' : '減'} ${Math.abs(c)}，得到下一項。` }; }
  const a = rng.int(1, 10), d0 = rng.pick([1, 2, 3]); const s = [a]; for (let i = 0; i < 5; i++) s.push(s[i] + d0 * 2 ** i);
  return { xs: s.slice(0, 5), ans: s[5], why: `相鄰兩項的差依序是 ${diffs(s).join('、')}，每次變成兩倍。` };
}

export function seriesQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const { xs, ans, why } = makeSeries(rng, level);
    const fits = seriesAnswers(xs);
    if (fits.size !== 1 || !fits.has(ans)) throw new Error('ambiguous series');
    const d = Math.abs(xs.at(-1)! - xs.at(-2)!) || 2;
    const pool = [ans + 1, ans - 1, ans + 2, ans - 2, xs.at(-1)! + d, ans + d, ans - d, ans + 10, ans - 10].filter((x) => x !== ans && x >= 0 && !fits.has(x));
    const wrong = rng.sample([...new Set(pool)], 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, wrong, String);
    return {
      id: qid('series'), dim: 'numeric', type: '數字推理', level, prompt: '依照規律，空格處應填入哪一個數字？', layout: 'row',
      stem: <Board cols={xs.length + 1} cell={72} cells={[...xs.map((x, i) => <span key={i} className="chip-text">{x}</span>), null]} />,
      options: items.map(String), optionKeys: items.map(String), answer, explain: why,
    };
  });
}

// ================= 圖形推理：三角形數字 =================
type TriRule = { f: (a: number, b: number, c: number) => number; text: string; level: Level };
export const TRI_RULES: TriRule[] = [
  { f: (a, b, c) => a + b + c, text: '三個角的數字相加', level: 1 },
  { f: (a, b, c) => a + b - c, text: '上方加左下，再減去右下', level: 1 },
  { f: (a, b, c) => a * b + c, text: '上方乘以左下，再加上右下', level: 2 },
  { f: (a, b, c) => a * b - c, text: '上方乘以左下，再減去右下', level: 2 },
  { f: (a, b, c) => (a + b) * c, text: '上方加左下，再乘以右下', level: 3 },
  { f: (a, b, c) => a * (b + c), text: '左下加右下，再乘以上方', level: 3 },
];

function Tri({ a, b, c, mid, size = 120 }: { a: number; b: number; c: number; mid: number | null; size?: number }) {
  return (
    <Fig size={size} pad={10} label={`三角形，上方 ${a}，左下 ${b}，右下 ${c}，中間${mid === null ? '空格' : ` ${mid}`}`}>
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

export function triangleQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const rule = rng.pick(TRI_RULES.filter((r) => r.level === level));
    const tri = () => [rng.int(1, 9), rng.int(1, 9), rng.int(1, 9)] as [number, number, number];
    const ts = [tri(), tri(), tri()];
    const vals = ts.map(([a, b, c]) => rule.f(a, b, c));
    if (vals.some((v) => v < 0 || v > 99) || new Set(vals).size < 3) throw new Error('range');
    for (const r of TRI_RULES) if (r !== rule && [0, 1].every((i) => r.f(...ts[i]) === vals[i])) throw new Error('ambiguous');
    const ans = vals[2];
    const pool = TRI_RULES.filter((r) => r !== rule).map((r) => r.f(...ts[2])).concat([ans + 1, ans - 1, ans + 2]).filter((x) => x !== ans && x >= 0);
    const wrong = rng.sample([...new Set(pool)], 3);
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, wrong, String);
    const [a, b, c] = ts[2];
    return {
      id: qid('tri'), dim: 'numeric', type: '圖形推理', level, prompt: '三角形中間的數字由三個角的數字算出來。空格處應填入哪一個數字？', layout: 'row',
      stem: <div className="fig-row">{ts.map((t, i) => <Tri key={i} a={t[0]} b={t[1]} c={t[2]} mid={i === 2 ? null : vals[i]} />)}</div>,
      options: items.map(String), optionKeys: items.map(String), answer,
      explain: `規則是${rule.text}。最後一個三角形：上方 ${a}、左下 ${b}、右下 ${c}，算出來是 ${ans}。`,
    };
  });
}

// ================= 應用計算 =================
interface Applied { text: string; ans: number; wrong: number[]; unit: string; why: string; fmt?: (n: number) => string }
const comma = (n: number) => n.toLocaleString('en-US');
const hhmm = (min: number) => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const APPLIED: Record<Level, ((rng: Rng) => Applied)[]> = {
  1: [
    (rng) => { const p = rng.int(12, 45), n = rng.int(3, 8), pay = Math.ceil((p * n + 1) / 100) * 100; const ans = pay - p * n;
      return { text: `一支筆 ${p} 元，買 ${n} 支，付了 ${pay} 元，應該找回多少元？`, ans, wrong: [pay - p, p * n, ans + 10, ans - 10], unit: '元', why: `${n} 支共 ${p}×${n}＝${p * n} 元，找回 ${pay}－${p * n}＝${ans} 元。` }; },
    (rng) => { const total = rng.pick([200, 300, 400, 500, 600, 800]), pct = rng.pick([5, 10, 15, 20, 25]); const bad = (total * pct) / 100; const ans = total - bad;
      return { text: `一批貨共 ${total} 件，其中 ${pct}% 是瑕疵品。沒有瑕疵的有幾件？`, ans, wrong: [bad, total - pct, ans + 10, ans - 10], unit: '件', why: `瑕疵品 ${total}×${pct}%＝${bad} 件，沒有瑕疵的是 ${total}－${bad}＝${ans} 件。` }; },
    (rng) => { const r = rng.int(25, 60), h = rng.int(3, 9); const ans = r * h;
      return { text: `一位店員每小時可以包裝 ${r} 份禮盒，連續工作 ${h} 小時，可以包裝幾份？`, ans, wrong: [r + h, r * (h - 1), r * (h + 1), ans + 10], unit: '份', why: `${r}×${h}＝${ans} 份。` }; },
  ],
  2: [
    (rng) => { const a = rng.int(20, 45) * 10, b = rng.int(15, 40) * 10, h = rng.int(6, 30); const target = (a + b) * h;
      return { text: `A 機台每小時生產 ${a} 個，B 機台每小時生產 ${b} 個。兩台同時開工，要生產 ${comma(target)} 個，需要幾小時？`, ans: h, wrong: [Math.round(target / a), Math.round(target / b), h + 2, h - 2], unit: '小時', why: `兩台每小時合計 ${a}＋${b}＝${a + b} 個，${comma(target)}÷${a + b}＝${h} 小時。` }; },
    (rng) => { const pct = rng.pick([4, 5, 8, 10, 12, 15, 20, 25]); const total = rng.int(4, 40) * (100 / gcd(100, pct)) * 5; const bad = (total * pct) / 100;
      return { text: `某產品的不良率是 ${pct}%，這批產品中有 ${comma(bad)} 個不良品。這批產品原本共生產幾個？`, ans: total, wrong: [bad * pct, Math.round(bad * (1 + pct / 100)), total - bad, total + bad], unit: '個', fmt: comma, why: `總數×${pct}%＝${comma(bad)}，所以總數＝${comma(bad)}÷${pct}%＝${comma(total)} 個。` }; },
    (rng) => { const price = rng.int(12, 40) * 100, off = rng.pick([7, 8, 9]), minus = rng.pick([100, 200, 300]); const ans = (price * off) / 10 - minus;
      return { text: `一件外套原價 ${comma(price)} 元，先打 ${off} 折，結帳時再折抵 ${minus} 元。最後要付多少元？`, ans, wrong: [((price - minus) * off) / 10, (price * (10 - off)) / 10 - minus, price - minus - (price * off) / 100, ans + 100], unit: '元', fmt: comma, why: `打 ${off} 折是 ${comma(price)}×0.${off}＝${comma((price * off) / 10)} 元，再折抵 ${minus} 元，付 ${comma(ans)} 元。` }; },
    (rng) => { const n = 5, avg = rng.int(12, 25); const vals = Array.from({ length: n - 1 }, () => rng.int(avg - 8, avg + 8)); const miss = avg * n - vals.reduce((s, x) => s + x, 0);
      if (miss <= 0 || miss > 60) throw new Error('range'); const k = rng.int(0, n - 1); const shown = [...vals]; shown.splice(k, 0, NaN);
      const months = ['一月', '二月', '三月', '四月', '五月'];
      return { text: `某部門一月到五月平均每月新進 ${avg} 人。各月新進人數如下：${months.map((m, i) => `${m} ${Number.isNaN(shown[i]) ? '？' : shown[i]} 人`).join('、')}。${months[k]}新進幾人？`, ans: miss, wrong: [avg, miss + 5, miss - 5, Math.round((vals.reduce((s, x) => s + x, 0)) / 4)], unit: '人', why: `五個月合計 ${avg}×5＝${avg * 5} 人，扣掉其他四個月的 ${vals.reduce((s, x) => s + x, 0)} 人，${months[k]}是 ${miss} 人。` }; },
  ],
  3: [
    (rng) => { const dep = rng.int(8, 22) * 60 + rng.pick([0, 10, 20, 30, 40, 50]), delay = rng.int(1, 3) * 60 + rng.pick([0, 10, 20, 40]), fly = rng.int(11, 15) * 60 + rng.pick([0, 10, 30, 50]), diff = rng.pick([6, 7, 8]);
      const ans = dep + delay + fly - diff * 60;
      return { text: `一班飛機預定 ${hhmm(dep)} 從台北起飛，延誤了 ${Math.floor(delay / 60)} 小時${delay % 60 ? ` ${delay % 60} 分` : ''}才出發，飛行 ${Math.floor(fly / 60)} 小時${fly % 60 ? ` ${fly % 60} 分` : ''}後抵達目的地。目的地時間比台灣慢 ${diff} 小時，抵達時當地是幾點？（24 小時制）`,
        ans, wrong: [ans + diff * 120, ans - delay, ans + diff * 60, ans + 60], unit: '', fmt: hhmm, why: `台灣時間 ${hhmm(dep)}＋延誤＋飛行＝${hhmm(dep + delay + fly)}，當地慢 ${diff} 小時，是 ${hhmm(ans)}。` }; },
    (rng) => { const va = rng.int(60, 75), vb = rng.int(80, 95), head = rng.int(2, 6) * 30; const t = head / (vb - va); if (!Number.isInteger(t)) throw new Error('int');
      return { text: `小林以每分鐘 ${va} 公尺的速度先出發，領先小王 ${head} 公尺。小王以每分鐘 ${vb} 公尺從後面同方向追趕，幾分鐘後追上小林？`, ans: t, wrong: [Math.round(head / vb), Math.round(head / va), t + 2, Math.max(1, t - 2)], unit: '分鐘', why: `每分鐘縮短 ${vb}－${va}＝${vb - va} 公尺，${head}÷${vb - va}＝${t} 分鐘。` }; },
    (rng) => { const up = rng.pick([10, 20, 25, 50]), down = rng.pick([10, 20, 25, 40, 50]); const ans = Math.round(((1 + up / 100) * (1 - down / 100) - 1) * 1000) / 10;
      if (ans === 0) throw new Error('zero');
      const f = (n: number) => `${n > 0 ? '增加' : '減少'} ${Math.abs(n)}%`;
      return { text: `某商品的價格先上漲 ${up}%，之後又下跌 ${down}%。和原價相比，現在的價格變化是多少？`, ans, wrong: [up - down, -ans, ans + (ans > 0 ? 5 : -5), -Math.round((up * down) / 10) / 10], unit: '', fmt: f, why: `原價×(1＋${up}%)×(1－${down}%)＝原價×${((1 + up / 100) * (1 - down / 100)).toFixed(3).replace(/0+$/, '')}，${f(ans)}。` }; },
    (rng) => { const pairs = [[3, 6, 2], [4, 12, 3], [6, 12, 4], [10, 15, 6], [12, 24, 8], [20, 30, 12], [6, 3, 2], [12, 4, 3]]; const [a, b, t] = rng.pick(pairs);
      return { text: `一件工作，小陳單獨做要 ${a} 天完成，小吳單獨做要 ${b} 天完成。兩人一起做，要幾天完成？`, ans: t, wrong: [(a + b) / 2, Math.abs(a - b) || 1, a + b, t + 1], unit: '天', why: `小陳每天做 1/${a}，小吳每天做 1/${b}，合起來每天做 1/${t}，所以要 ${t} 天。` }; },
  ],
};
function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a; }

export function appliedQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const k = rng.int(0, APPLIED[level].length - 1);
    const p = APPLIED[level][k](rng);
    const fmt = p.fmt ?? ((n: number) => comma(n));
    const show = (n: number) => `${fmt(n)}${p.unit ? ` ${p.unit}` : ''}`;
    // 有單位的（金額、人數、時間長度）必須是正數；百分比與時刻沒有單位，可以是負的
    const wrong = [...new Set(p.wrong.filter((w) => Number.isFinite(w) && w !== p.ans && w !== 0 && (p.unit === '' || w > 0)).map((w) => Math.round(w * 10) / 10))];
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, p.ans, rng.sample(wrong, 3), (n) => show(n));
    return {
      id: qid('applied'), tag: `applied-${level}-${k}`, dim: 'numeric', type: '應用計算', level, prompt: p.text, layout: 'row',
      options: items.map(show), optionKeys: items.map(show), answer, explain: p.why,
    };
  });
}

// ================= 圖表判讀 =================
const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月'];
function BarChart({ labels, values, unit }: { labels: string[]; values: number[]; unit: string }) {
  const W = 360, H = 220, left = 40, bottom = 190, top = 20, max = Math.ceil(Math.max(...values) / 20) * 20;
  const bw = (W - left - 20) / values.length;
  const y = (v: number) => bottom - ((bottom - top) * v) / max;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} role="img" aria-label={`長條圖：${labels.map((l, i) => `${l} ${values[i]}${unit}`).join('，')}`} style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={left} x2={W - 10} y1={y(max * f)} y2={y(max * f)} stroke="#E3E1DC" strokeWidth={1} />
          <text x={left - 6} y={y(max * f) + 4} textAnchor="end" className="fig-num" style={{ fontSize: 10, fontWeight: 400 }}>{max * f}</text>
        </g>
      ))}
      {values.map((v, i) => (
        <g key={i}>
          <rect x={left + i * bw + bw * 0.2} y={y(v)} width={bw * 0.6} height={bottom - y(v)} fill={i % 2 ? YELLOW : BLUE} stroke={INK} strokeWidth={1.6} />
          <text x={left + i * bw + bw / 2} y={y(v) - 5} textAnchor="middle" className="fig-num" style={{ fontSize: 11 }}>{v}</text>
          <text x={left + i * bw + bw / 2} y={bottom + 16} textAnchor="middle" className="fig-num" style={{ fontSize: 11, fontWeight: 500 }}>{labels[i]}</text>
        </g>
      ))}
      <line x1={left} x2={W - 10} y1={bottom} y2={bottom} stroke={INK} strokeWidth={1.8} />
    </svg>
  );
}

export function chartQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const n = 5, labels = MONTHS.slice(0, n);
    const values = Array.from({ length: n }, () => rng.int(12, 95));
    if (new Set(values).size < n) throw new Error('dup');
    const item = rng.pick(['銷售量', '來客數', '訂單數', '報名人數']);
    const unit = { 銷售量: '件', 來客數: '人', 訂單數: '筆', 報名人數: '人' }[item]!;
    let prompt: string, options: string[], ans: string, why: string;
    if (level === 1) {
      const hi = rng.next() < 0.5;
      const best = hi ? Math.max(...values) : Math.min(...values);
      const sorted = [...values].sort((a, b) => a - b);
      if (hi ? sorted[n - 1] - sorted[n - 2] < 4 : sorted[1] - sorted[0] < 4) throw new Error('close');
      ans = labels[values.indexOf(best)];
      options = rng.sample(labels.filter((l) => l !== ans), 3).concat(ans);
      prompt = `下圖是某門市一月到五月的${item}。哪一個月的${item}最${hi ? '高' : '低'}？`;
      why = `${ans}是 ${best} ${unit}，是五個月中最${hi ? '高' : '低'}的。`;
    } else if (level === 2) {
      if (rng.next() < 0.5) {
        const k = rng.int(1, n - 1), d = values[k] - values[k - 1];
        if (d === 0) throw new Error('zero');
        ans = `${d > 0 ? '增加' : '減少'} ${Math.abs(d)} ${unit}`;
        options = [ans, `${d > 0 ? '減少' : '增加'} ${Math.abs(d)} ${unit}`, `${d > 0 ? '增加' : '減少'} ${Math.abs(d) + 10} ${unit}`, `${d > 0 ? '增加' : '減少'} ${Math.abs(values[k] - values[Math.max(0, k - 2)]) || Math.abs(d) + 5} ${unit}`];
        prompt = `下圖是某門市一月到五月的${item}。${labels[k]}和${labels[k - 1]}相比，${item}的變化是多少？`;
        why = `${labels[k]} ${values[k]}，${labels[k - 1]} ${values[k - 1]}，相差 ${Math.abs(d)} ${unit}。`;
      } else {
        const sum = values.reduce((s, x) => s + x, 0);
        if (sum % n) throw new Error('avg');
        const avg = sum / n;
        ans = `${avg} ${unit}`;
        options = [ans, `${avg + 2} ${unit}`, `${avg - 3} ${unit}`, `${Math.round((sum - values[0]) / (n - 1))} ${unit}`];
        prompt = `下圖是某門市一月到五月的${item}。這五個月平均每月是多少？`;
        why = `五個月合計 ${values.join('＋')}＝${sum}，平均 ${sum}÷5＝${avg} ${unit}。`;
      }
    } else {
      const rates = values.slice(1).map((v, i) => (v - values[i]) / values[i]);
      const sorted = [...rates].sort((a, b) => b - a);
      if (sorted[0] <= 0 || sorted[0] - sorted[1] < 0.08) throw new Error('close');
      const k = rates.indexOf(sorted[0]) + 1;
      // 增加量最大的月份不能剛好也是成長率最高的月份，才能考出「成長率」和「增加量」的差別
      const incs = values.slice(1).map((v, i) => v - values[i]);
      if (incs.indexOf(Math.max(...incs)) + 1 === k) throw new Error('same');
      ans = labels[k];
      options = labels.slice(1).filter((l) => l !== ans).slice(0, 3).concat(ans);
      prompt = `下圖是某門市一月到五月的${item}。和前一個月相比，哪一個月的成長率最高？`;
      why = `成長率＝(本月－上月)÷上月。${labels[k]}是 (${values[k]}－${values[k - 1]})÷${values[k - 1]}≈${Math.round(sorted[0] * 100)}%，是最高的。注意增加量最多的月份不一定成長率最高。`;
    }
    if (new Set(options).size !== 4) throw new Error('dup options');
    const { items, answer } = assemble(rng, ans, options.filter((o) => o !== ans), (s) => s);
    return {
      id: qid('chart'), tag: `chart-${prompt.replace(/銷售量|來客數|訂單數|報名人數|[一二三四五六]月/g, '')}`, dim: 'numeric', type: '圖表判讀', level, prompt, layout: 'row',
      stem: <BarChart labels={labels} values={values} unit={unit} />,
      options: items, optionKeys: items, answer, explain: why,
    };
  });
}
