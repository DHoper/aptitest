import { assemble, qid, retry, type Level, type Question, type Rng } from '../../engine/core';

/**
 * 產線計算。題型依據科技廠技術員筆試的考生回憶整理：
 * 產量與目標、不良率與良率反推、折扣反推、行程與停機、航班時差。
 * 數字每次重新產生；題目不是任何一家公司的原題。
 */
interface Calc { text: string; ans: number; wrong: number[]; unit: string; why: string; fmt?: (n: number) => string }
const c = (n: number) => n.toLocaleString('en-US');
const hhmm = (min: number) => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dur = (min: number) => `${Math.floor(min / 60)} 小時${min % 60 ? ` ${min % 60} 分` : ''}`;
const ITEM = ['片', '個', '件'];

const CALC: Record<Level, ((rng: Rng) => Calc)[]> = {
  1: [
    (rng) => { const r = rng.int(18, 45) * 10, h = rng.int(6, 12), s = rng.int(3, 20) * 100, T = r * h + s, u = rng.pick(ITEM);
      return { text: `機台每小時生產 ${r} ${u}，今天的目標是 ${c(T)} ${u}。已經生產了 ${h} 小時，還差多少${u}才達到目標？`, ans: s, wrong: [r * h, T - r, s + r, Math.abs(s - r) || s + 50], unit: u, why: `已生產 ${r}×${h}＝${c(r * h)} ${u}，${c(T)}－${c(r * h)}＝${c(s)} ${u}。` }; },
    (rng) => { const a = rng.int(20, 45) * 10, b = rng.int(46, 65) * 10, h = rng.int(4, 12), u = rng.pick(ITEM);
      return { text: `甲機台每小時生產 ${a} ${u}，乙機台每小時生產 ${b} ${u}。兩台同時運作 ${h} 小時，一共生產多少${u}？`, ans: (a + b) * h, wrong: [a * h, b * h, (a + b) * (h + 1), (a + b) * (h - 1)], unit: u, why: `兩台每小時合計 ${a}＋${b}＝${a + b} ${u}，${a + b}×${h}＝${c((a + b) * h)} ${u}。` }; },
    (rng) => { const N = rng.int(2, 40) * 5000, p = rng.pick([2, 3, 4, 5, 6, 8, 9]), bad = (N * p) / 100, u = rng.pick(ITEM);
      return { text: `這批產品共生產 ${c(N)} ${u}，不良品占總產量的 ${p}%。不良品有多少${u}？`, ans: bad, wrong: [N - bad, bad * 10, bad / 10, (N * (p + 1)) / 100], unit: u, why: `${c(N)}×${p}%＝${c(bad)} ${u}。` }; },
    (rng) => { const a = rng.int(30, 45) * 10, b = rng.int(15, 28) * 10, t = rng.int(3, 9);
      return { text: `小明每分鐘跑 ${a} 公尺，小美每分鐘跑 ${b} 公尺。兩人同時從同一地點、往同一方向出發，${t} 分鐘後相距多少公尺？`, ans: (a - b) * t, wrong: [(a + b) * t, a * t, b * t, a - b], unit: '公尺', why: `每分鐘拉開 ${a}－${b}＝${a - b} 公尺，${a - b}×${t}＝${c((a - b) * t)} 公尺。` }; },
    (rng) => { const per = rng.pick([12, 20, 25, 50]), k = rng.int(6, 40), u = rng.pick(['片', '個']);
      return { text: `每一盒裝 ${per} ${u}，一共有 ${k} 盒，總共是多少${u}？`, ans: per * k, wrong: [per + k, per * (k - 1), per * (k + 1), per * k + per * 2], unit: u, why: `${per}×${k}＝${c(per * k)} ${u}。` }; },
    (rng) => { const s0 = rng.pick([7, 8, 9]) * 60 + rng.pick([0, 30]), len = rng.int(8, 10) * 60 + rng.pick([0, 30]), rest = rng.pick([60, 90]); const work = len - rest;
      if (work % 30) throw new Error('half');
      return { text: `早上 ${hhmm(s0)} 上班，${hhmm(s0 + len)} 下班，中間休息 ${rest} 分鐘。實際工作多少小時？`, ans: work / 60, wrong: [len / 60, (len - 60) / 60 === work / 60 ? (len - 90) / 60 : (len - 60) / 60, work / 60 + 1, work / 60 - 1], unit: '小時', fmt: (n) => String(n), why: `${hhmm(s0)} 到 ${hhmm(s0 + len)} 是 ${len / 60} 小時，扣掉休息 ${rest} 分鐘，實際工作 ${work / 60} 小時。` }; },
  ],
  2: [
    (rng) => { const r = rng.int(25, 48) * 10, h = rng.int(7, 13), s = rng.int(4, 18) * 100, T = r * h + s, u = rng.pick(ITEM);
      return { text: `機台每小時生產 ${r} ${u}，已經生產 ${h} 小時，還差 ${c(s)} ${u}才達到今天的目標。今天的目標是多少${u}？`, ans: T, wrong: [r * h, r * h - s, r * (h + 1) + s, T + r], unit: u, why: `已生產 ${r}×${h}＝${c(r * h)} ${u}，再加上還差的 ${c(s)} ${u}，目標是 ${c(T)} ${u}。` }; },
    (rng) => { const p = rng.pick([4, 5, 8, 10, 12, 15]), N = rng.int(4, 40) * 1000, bad = (N * p) / 100, u = rng.pick(ITEM);
      if (!Number.isInteger(bad)) throw new Error('int');
      return { text: `這次生產有 ${c(bad)} ${u}不良品，已知不良率是 ${p}%。這次總共生產多少${u}？`, ans: N, wrong: [bad * p, Math.round(bad * (1 + p / 100)), N - bad, N + bad], unit: u, why: `總數×${p}%＝${c(bad)}，總數＝${c(bad)}÷${p / 100}＝${c(N)} ${u}。` }; },
    (rng) => { const [pct, label] = rng.pick([[65, '65 折'], [70, '7 折'], [75, '75 折'], [80, '8 折'], [85, '85 折'], [90, '9 折']] as [number, string][]); const orig = rng.int(3, 60) * 20, sale = (orig * pct) / 100;
      if (!Number.isInteger(sale)) throw new Error('int');
      return { text: `一件商品打 ${label}後是 ${c(sale)} 元。原價是多少元？`, ans: orig, wrong: [Math.round((sale * pct) / 100), sale + (100 - pct), Math.round(sale * (1 + (100 - pct) / 100)), orig + 20], unit: '元', why: `原價×${pct / 100}＝${c(sale)}，原價＝${c(sale)}÷${pct / 100}＝${c(orig)} 元。` }; },
    (rng) => { const a = rng.int(25, 40) * 10, b = rng.int(41, 60) * 10, h = rng.int(6, 16), T = (a + b) * h - rng.int(1, 8) * 50, u = rng.pick(ITEM);
      if (Math.ceil(T / (a + b)) !== h) throw new Error('ceil');
      return { text: `甲機台每小時生產 ${a} ${u}，乙機台每小時生產 ${b} ${u}。兩台同時運作，要達到 ${c(T)} ${u}的產量，至少需要生產幾小時？（以整數小時計）`, ans: h, wrong: [h - 1, h + 1, Math.ceil(T / a), Math.ceil(T / b)], unit: '小時', why: `兩台每小時合計 ${c(a + b)} ${u}，${c(T)}÷${c(a + b)}≈${(T / (a + b)).toFixed(1)}，不足一小時也要算一小時，所以至少 ${h} 小時。` }; },
    (rng) => { const r = rng.int(20, 45) * 10, h = rng.int(8, 14), D = r * h + rng.int(3, 25) * 50 + rng.int(1, 4) * 10, u = rng.pick(ITEM);
      return { text: `晶片一天需要生產 ${c(D)} ${u}，每小時可以生產 ${r} ${u}。生產 ${h} 小時後，還差多少${u}？`, ans: D - r * h, wrong: [r * h, D - r * (h - 1), D - r * (h + 1), D - r], unit: u, why: `${h} 小時生產 ${r}×${h}＝${c(r * h)} ${u}，${c(D)}－${c(r * h)}＝${c(D - r * h)} ${u}。` }; },
    (rng) => { const per = rng.pick([24, 25, 50]), need = rng.int(5, 40) * per + rng.int(1, per - 1);
      const boxes = Math.ceil(need / per);
      return { text: `晶舟盒每盒最多裝 ${per} 片晶圓，要裝 ${c(need)} 片，至少需要幾個晶舟盒？`, ans: boxes, wrong: [boxes - 1, boxes + 1, Math.round(need / per) === boxes ? boxes + 2 : Math.round(need / per)], unit: '盒', why: `${c(need)}÷${per}≈${(need / per).toFixed(1)}，裝不滿的也要一盒，所以至少 ${boxes} 盒。` }; },
    (rng) => { const r = rng.int(25, 45) * 10, h = 8, ot = rng.pick([2, 3, 4]), u = rng.pick(ITEM);
      return { text: `機台每小時生產 ${r} ${u}。正常班 ${h} 小時，今天又加班 ${ot} 小時，今天一共生產多少${u}？`, ans: r * (h + ot), wrong: [r * h, r * ot, r * (h + ot) + r, r * h + ot], unit: u, why: `${r}×(${h}＋${ot})＝${c(r * (h + ot))} ${u}。` }; },
  ],
  3: [
    (rng) => { const p = rng.pick([2, 4, 5, 8, 10, 12, 14, 15, 20]), N = rng.int(5, 60) * 500, good = (N * (100 - p)) / 100, u = rng.pick(ITEM);
      if (!Number.isInteger(good)) throw new Error('int');
      return { text: `產品的不良率是 ${p}%，最後產出 ${c(good)} ${u}良品。原本總共生產多少${u}？`, ans: N, wrong: [Math.round(good * (1 + p / 100)), Math.round((good * p) / 100), good + p * 100, N + 500], unit: u, why: `良品占 ${100 - p}%，總數×${(100 - p) / 100}＝${c(good)}，總數＝${c(good)}÷${(100 - p) / 100}＝${c(N)} ${u}。注意不能直接把良品數加上 ${p}%。` }; },
    (rng) => { const v = rng.pick([80, 100, 120]), k = rng.pick([300, 400, 500]), run = rng.int(8, 20), D = v * run; const stops = Math.ceil(D / k) - 1;
      if (stops < 1) throw new Error('none');
      return { text: `甲地到乙地距離 ${c(D)} 公里。一部車以時速 ${v} 公里從甲地開往乙地，每開 ${k} 公里要停下來保養 1 小時。到達乙地一共需要幾小時？`, ans: run + stops, wrong: [run, run + Math.floor(D / k) + (D % k === 0 ? 0 : 1), run + stops - 1 === run ? run + stops + 2 : run + stops - 1, run + stops + (D % k === 0 ? 2 : 3)], unit: '小時', why: `行駛 ${c(D)}÷${v}＝${run} 小時。途中在第 ${Array.from({ length: stops }, (_, i) => c(k * (i + 1))).join('、')} 公里處保養，共 ${stops} 次${D % k === 0 ? '（到達終點那一次不用停）' : ''}，所以是 ${run}＋${stops}＝${run + stops} 小時。` }; },
    (rng) => { const dep = rng.int(7, 22) * 60 + rng.pick([0, 10, 20, 40, 50]), delay = rng.pick([20, 30, 40, 50, 70, 90]), fly = rng.int(10, 14) * 60 + rng.pick([0, 20, 30, 40]), diff = rng.pick([6, 7, 8]); const ans = dep + delay + fly - diff * 60;
      return { text: `台灣飛往歐洲的班機預定 ${hhmm(dep)} 出發，延遲 ${delay} 分鐘才起飛，飛行 ${dur(fly)}。當地時間比台灣慢 ${diff} 小時，抵達時當地是幾點？（24 小時制）`, ans, wrong: [ans + diff * 120, ans - delay, ans + diff * 60, ans + 60], unit: '', fmt: hhmm, why: `台灣時間 ${hhmm(dep)}＋${delay} 分＋${dur(fly)}＝${hhmm(dep + delay + fly)}，當地慢 ${diff} 小時，是 ${hhmm(ans)}。` }; },
    (rng) => { const down = rng.pick([1.2, 2.4, 3, 3.6, 4.8, 6]); const ans = Math.round(((24 - down) / 24) * 1000) / 10;
      return { text: `一台機台一天 24 小時運轉，今天因為保養和故障共停機 ${down} 小時。這台機台今天的稼動率是多少？`, ans, wrong: [Math.round((down / 24) * 1000) / 10, Math.round(((24 - down) / 20) * 1000) / 10, 100 - down, Math.round(ans - 5)], unit: '', fmt: (n) => `${n}%`, why: `稼動率＝實際運轉時間÷可運轉時間＝(24－${down})÷24≈${ans}%。` }; },
    (rng) => { const a = rng.int(2, 6) * 1000, b = rng.int(2, 6) * 1000, ya = rng.pick([90, 92, 95, 96, 98]), yb = rng.pick([85, 88, 90, 94]); if (ya === yb) throw new Error('same');
      const good = (a * ya + b * yb) / 100, ans = Math.round((good / (a + b)) * 1000) / 10;
      return { text: `A 產線生產 ${c(a)} 片，良率 ${ya}%；B 產線生產 ${c(b)} 片，良率 ${yb}%。兩條產線合起來的良率是多少？`, ans, wrong: [(ya + yb) / 2 === ans ? ans + 1 : (ya + yb) / 2, Math.max(ya, yb), Math.min(ya, yb), Math.round(ans + 2)], unit: '', fmt: (n) => `${n}%`, why: `良品 ${c((a * ya) / 100)}＋${c((b * yb) / 100)}＝${c(good)} 片，總產量 ${c(a + b)} 片，${c(good)}÷${c(a + b)}≈${ans}%。產量不同時，不能直接把兩個良率平均。` }; },
    (rng) => { const r = rng.int(30, 60) * 10, hand = rng.pick([20, 30, 40]); const eff = 8 * 60 - hand; const ans = (3 * eff * r) / 60;
      if (!Number.isInteger(ans)) throw new Error('int');
      return { text: `工廠三班制，每班 8 小時，每班開始時交接 ${hand} 分鐘不能生產。機台每小時生產 ${r} 片，一天最多生產多少片？`, ans, wrong: [24 * r, (3 * (8 * 60 - 2 * hand) * r) / 60, ans - r, ans + (hand * r) / 60], unit: '片', why: `每班實際生產 8 小時－${hand} 分鐘＝${eff} 分鐘，三班共 ${c(3 * eff)} 分鐘＝${(3 * eff) / 60} 小時，${(3 * eff) / 60}×${r}＝${c(ans)} 片。` }; },
  ],
};

export function prodMathQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const k = rng.int(0, CALC[level].length - 1);
    const p = CALC[level][k](rng);
    const fmt = p.fmt ?? c;
    const show = (n: number) => `${fmt(n)}${p.unit ? ` ${p.unit}` : ''}`;
    const wrong = [...new Set(p.wrong.filter((w) => Number.isFinite(w) && Number.isInteger(w) && w !== p.ans && (p.unit === '' || w > 0)))];
    if (wrong.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, p.ans, rng.sample(wrong, 3), show);
    return { id: qid('prod'), tag: `prod-${level}-${k}`, dim: 'prodmath', type: '應用計算', level, prompt: p.text, layout: 'row', options: items.map(show), optionKeys: items.map(show), answer, explain: p.why };
  });
}
