import type { ReactElement } from 'react';
import { assemble, qid, retry, Rng, type Level, type Question } from '../engine/core';
import { Fig, INK } from '../engine/draw';

/* =====================================================================
 * 機械推理：齒輪、皮帶、槓桿、滑輪。答案都由物理關係算出（理想狀況：不計摩擦與滑輪重量）。
 * ===================================================================== */

const BLUE_L = '#BCCBFC', YEL = '#FFD23F', RED = '#E0484E', GREY = '#EEEDE9';

// ---------- 齒輪 ----------
function gearPath(cx: number, cy: number, r: number, teeth: number) {
  const pts: string[] = [];
  const t = r * 0.16;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r - t : r;
    pts.push(`${(cx + rr * Math.cos(a0)).toFixed(2)},${(cy + rr * Math.sin(a0)).toFixed(2)}`, `${(cx + rr * Math.cos(a1)).toFixed(2)},${(cy + rr * Math.sin(a1)).toFixed(2)}`);
  }
  return pts.join(' ');
}
/** 旋轉方向的弧形箭頭 */
function Spin({ cx, cy, r, cw, color = RED }: { cx: number; cy: number; r: number; cw: boolean; color?: string }) {
  const a0 = -Math.PI * 0.85, a1 = -Math.PI * 0.15;
  const [s, e] = cw ? [a0, a1] : [a1, a0];
  const P = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = P(s), [x1, y1] = P(e);
  const tang = cw ? e + Math.PI / 2 : e - Math.PI / 2;
  const L = 4.5;
  const head = [[x1, y1], [x1 - L * Math.cos(tang - 0.5), y1 - L * Math.sin(tang - 0.5)], [x1 - L * Math.cos(tang + 0.5), y1 - L * Math.sin(tang + 0.5)]];
  return (
    <g>
      <path d={`M${x0},${y0} A${r},${r} 0 0 ${cw ? 1 : 0} ${x1},${y1}`} fill="none" stroke={color} strokeWidth={2} />
      <polygon points={head.map((p) => p.join(',')).join(' ')} fill={color} />
    </g>
  );
}
interface Gear { x: number; y: number; r: number; label: string }
function GearsFig({ gears, spin, size = 220, belt }: { gears: Gear[]; spin?: { i: number; cw: boolean }; size?: number; belt?: 'open' | 'cross' }) {
  return (
    <Fig size={size} label="齒輪">
      {belt && (() => {
        const [a, b] = gears;
        if (belt === 'open') return <g stroke={INK} strokeWidth={1.6}><line x1={a.x} y1={a.y - a.r} x2={b.x} y2={b.y - b.r} /><line x1={a.x} y1={a.y + a.r} x2={b.x} y2={b.y + b.r} /></g>;
        return <g stroke={INK} strokeWidth={1.6}><line x1={a.x} y1={a.y - a.r} x2={b.x} y2={b.y + b.r} /><line x1={a.x} y1={a.y + a.r} x2={b.x} y2={b.y - b.r} /></g>;
      })()}
      {gears.map((g, i) => (
        <g key={i}>
          {belt ? <circle cx={g.x} cy={g.y} r={g.r} fill={i === 0 ? YEL : BLUE_L} stroke={INK} strokeWidth={1.6} /> : <polygon points={gearPath(g.x, g.y, g.r, Math.max(8, Math.round(g.r * 0.9)))} fill={i === 0 ? YEL : BLUE_L} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />}
          <circle cx={g.x} cy={g.y} r={Math.min(4.5, g.r * 0.35)} fill="#fff" stroke={INK} strokeWidth={1.2} />
          <text x={g.x} y={g.y + g.r * 0.55 + 3} textAnchor="middle" fontSize={7} fontWeight={700} fill={INK}>{g.label}</text>
        </g>
      ))}
      {spin && <Spin cx={gears[spin.i].x} cy={gears[spin.i].y} r={gears[spin.i].r + 4} cw={spin.cw} />}
    </Fig>
  );
}

const LET = 'ABCDEF';
const DIRS = ['順時針', '逆時針'];

/** 一排咬合的齒輪：相鄰的轉向相反 */
function gearChainQ(rng: Rng, level: Level): Question {
  return retry(() => gearChain(rng, level));
}
function gearChain(rng: Rng, level: Level): Question {
  const n = level === 1 ? 3 : level === 2 ? rng.int(4, 5) : 6;
  // 齒輪排成一條折線，相鄰兩個剛好咬合
  const gears: Gear[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const r = rng.pick([7, 8, 9, 10]);
    if (i > 0) { const p = gears[i - 1]; const d = p.r + r - 1.5; const ang = rng.pick([-0.5, -0.25, 0, 0.25, 0.5]); x = p.x + d * Math.cos(ang); y = p.y + d * Math.sin(ang); }
    gears.push({ x, y, r, label: LET[i] });
  }
  // 齒輪之間（不相鄰的）不能碰到
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (Math.hypot(gears[i].x - gears[j].x, gears[i].y - gears[j].y) < gears[i].r + gears[j].r + 2) throw new Error('overlap');
  fit(gears);
  const cw = rng.next() < 0.5;
  const target = rng.int(Math.max(1, n - 3), n - 1);
  const ansCw = target % 2 === 0 ? cw : !cw;
  const opts = ['順時針', '逆時針', '不會轉動', '無法判斷'];
  const ans = ansCw ? '順時針' : '逆時針';
  const { items, answer } = assemble(rng, ans, opts.filter((o) => o !== ans), (s) => s);
  return {
    id: qid('mech'), dim: 'mech', type: '齒輪', level, tag: 'gear-chain',
    prompt: `齒輪 A 依箭頭方向（${cw ? '順時針' : '逆時針'}）轉動，齒輪 ${LET[target]} 會往哪個方向轉？`, layout: 'row',
    stem: <GearsFig gears={gears} spin={{ i: 0, cw }} />, options: items, optionKeys: items, answer,
    explain: `互相咬合的兩個齒輪轉向相反。從 A 開始每經過一個齒輪方向就反過來一次：A ${DIRS[cw ? 0 : 1]}，${gears.slice(1).map((g, i) => `${g.label} ${DIRS[(i % 2 === 0) === cw ? 1 : 0]}`).join('，')}。所以 ${LET[target]} 是${ans}。`.replace(/，([A-F]) /g, '，$1 '),
  };
}

/** 三個齒輪兩兩咬合成一圈：會卡住 */
function gearLoopQ(rng: Rng, level: Level): Question {
  const r = 11;
  const d = 2 * r - 1.5;
  const gears: Gear[] = [{ x: 0, y: 0, r, label: 'A' }, { x: d, y: 0, r, label: 'B' }, { x: d / 2, y: -d * 0.866, r, label: 'C' }];
  // 四個齒輪排成一圈（偶數）就可以轉
  const four = rng.next() < 0.5;
  const g4: Gear[] = [{ x: 0, y: 0, r, label: 'A' }, { x: d, y: 0, r, label: 'B' }, { x: d, y: d, r, label: 'C' }, { x: 0, y: d, r, label: 'D' }];
  const gs = four ? g4 : gears;
  fit(gs);
  const cw = rng.next() < 0.5;
  const ans = four ? (cw ? '順時針' : '逆時針') : '卡住不會轉動';
  const opts = ['順時針', '逆時針', '卡住不會轉動', '時而順時針、時而逆時針'];
  const { items, answer } = assemble(rng, ans, opts.filter((o) => o !== ans), (s) => s);
  const last = four ? 'C' : 'C';
  return {
    id: qid('mech'), dim: 'mech', type: '齒輪', level, tag: four ? 'gear-loop4' : 'gear-loop3',
    prompt: `圖中的齒輪${four ? '排成一圈，相鄰的兩兩咬合' : '兩兩互相咬合'}。如果讓 A 依箭頭方向轉動，齒輪 ${last} 會怎樣？`, layout: 'list',
    stem: <GearsFig gears={gs} spin={{ i: 0, cw }} size={180} />, options: items, optionKeys: items, answer,
    explain: four
      ? `四個齒輪排成一圈，A→B→C 每經過一個方向反一次，C 和 A 同方向（${ans}）；再到 D 又相反，D 和 A 也正好相反，一圈下來沒有矛盾，可以轉動。`
      : '三個齒輪兩兩咬合：A 帶動 B 反轉，B 帶動 C 再反轉，所以 C 和 A 同方向；但 C 也直接和 A 咬合，應該和 A 相反。兩個要求矛盾，所以整組會卡住，轉不動。圍成一圈的齒輪數是奇數時都會卡住。',
  };
}

/** 齒數與轉速 */
function gearRatioQ(rng: Rng, level: Level): Question {
  return retry(() => {
    const ta = rng.pick([12, 15, 16, 18, 20, 24, 30, 36, 40]);
    const tb = rng.pick([12, 15, 16, 18, 20, 24, 30, 36, 40, 45, 48, 60]);
    if (ta === tb) throw new Error('same');
    const turns = rng.int(2, level === 1 ? 6 : 12);
    const ansNum = (ta * turns) / tb;
    if (!Number.isInteger(ansNum) && !(level === 3 && Number.isInteger(ansNum * 2))) throw new Error('frac');
    const three = level === 3 && rng.next() < 0.5;
    let tc = 0;
    if (three) { tc = rng.pick([10, 12, 15, 20, 24, 30]); if ((ta * turns) % tc !== 0) throw new Error('frac3'); }
    const ans = three ? (ta * turns) / tc : ansNum;
    const fmt = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)} 圈`;
    const pool = [ans * 2, ans / 2, (tb * turns) / ta, ans + 1, ans - 1, turns].filter((v) => v > 0 && v !== ans && (Number.isInteger(v) || Number.isInteger(v * 2)));
    const uniq = [...new Set(pool.map(fmt))].filter((s) => s !== fmt(ans));
    if (uniq.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, fmt(ans), rng.sample(uniq, 3), (s) => s);
    const gears: Gear[] = three
      ? [{ x: 0, y: 0, r: 4 + ta / 4, label: 'A' }, { x: 4 + ta / 4 + 4 + tb / 4 - 1.5, y: 0, r: 4 + tb / 4, label: 'B' }]
      : [{ x: 0, y: 0, r: 4 + ta / 4, label: 'A' }, { x: 4 + ta / 4 + 4 + tb / 4 - 1.5, y: 0, r: 4 + tb / 4, label: 'B' }];
    if (three) gears.push({ x: gears[1].x + gears[1].r + 4 + tc / 4 - 1.5, y: 0, r: 4 + tc / 4, label: 'C' });
    fit(gears);
    return {
      id: qid('mech'), dim: 'mech', type: '齒輪', level, tag: three ? 'gear-ratio3' : 'gear-ratio',
      prompt: three
        ? `齒輪 A 有 ${ta} 齒、B 有 ${tb} 齒、C 有 ${tc} 齒，依序咬合。A 轉 ${turns} 圈時，C 轉幾圈？`
        : `齒輪 A 有 ${ta} 齒，和 ${tb} 齒的齒輪 B 咬合。A 轉 ${turns} 圈時，B 轉幾圈？`,
      layout: 'row', stem: <GearsFig gears={gears} size={200} />, options: items, optionKeys: items, answer,
      explain: three
        ? `咬合的齒輪轉過的「齒數」相同。A 轉 ${turns} 圈共轉過 ${ta}×${turns}＝${ta * turns} 齒；中間的 B 只是傳遞，不影響 C 的圈數。C 轉 ${ta * turns}÷${tc}＝${fmt(ans)}。`
        : `咬合的齒輪轉過的「齒數」相同。A 轉 ${turns} 圈共轉過 ${ta}×${turns}＝${ta * turns} 齒，B 轉 ${ta * turns}÷${tb}＝${fmt(ans)}。齒數少的轉得快。`,
    };
  });
}

/** 皮帶：一般皮帶同方向，交叉皮帶反方向；可以串兩、三個輪子 */
function beltQ(rng: Rng, level: Level): Question {
  const n = level === 1 ? 2 : rng.int(2, 3);
  const links = Array.from({ length: n - 1 }, () => rng.next() < 0.5);
  const cw = rng.next() < 0.5;
  const radii = Array.from({ length: n }, () => rng.pick([8, 10, 12, 14]));
  const gears: Gear[] = [];
  radii.forEach((r, i) => { const p = gears[i - 1]; gears.push({ x: p ? p.x + p.r + r + 16 : 0, y: 0, r, label: LET[i] }); });
  fit(gears);
  let dir = cw;
  const steps: string[] = [];
  links.forEach((cross, i) => { dir = cross ? !dir : dir; steps.push(`${LET[i]}→${LET[i + 1]} ${cross ? '交叉，方向相反' : '沒有交叉，方向相同'}`); });
  const ans = dir ? '順時針' : '逆時針';
  const opts = ['順時針', '逆時針', '不會轉動', '無法判斷'];
  const { items, answer } = assemble(rng, ans, opts.filter((o) => o !== ans), (s) => s);
  const last = LET[n - 1];
  return {
    id: qid('mech'), dim: 'mech', type: '齒輪', level, tag: `belt-${links.map((x) => (x ? 'x' : 'o')).join('')}`,
    prompt: `輪子之間用皮帶連接，請注意皮帶有沒有交叉。A 依箭頭方向（${cw ? '順時針' : '逆時針'}）轉動時，${last} 往哪個方向轉？`, layout: 'row',
    stem: <BeltFig gears={gears} links={links} cw={cw} />, options: items, optionKeys: items, answer,
    explain: `皮帶沒有交叉時兩輪轉向相同，交叉時轉向相反。${steps.join('；')}。所以 ${last} 是${ans}。`,
  };
}
function BeltFig({ gears, links, cw }: { gears: Gear[]; links: boolean[]; cw: boolean }) {
  return (
    <Fig size={220} label="皮帶與輪子">
      {links.map((cross, i) => {
        const a = gears[i], b = gears[i + 1];
        return cross
          ? <g key={i} stroke={INK} strokeWidth={1.5}><line x1={a.x} y1={a.y - a.r} x2={b.x} y2={b.y + b.r} /><line x1={a.x} y1={a.y + a.r} x2={b.x} y2={b.y - b.r} /></g>
          : <g key={i} stroke={INK} strokeWidth={1.5}><line x1={a.x} y1={a.y - a.r} x2={b.x} y2={b.y - b.r} /><line x1={a.x} y1={a.y + a.r} x2={b.x} y2={b.y + b.r} /></g>;
      })}
      {gears.map((g, i) => (
        <g key={i}>
          <circle cx={g.x} cy={g.y} r={g.r} fill={i === 0 ? YEL : BLUE_L} stroke={INK} strokeWidth={1.6} />
          <circle cx={g.x} cy={g.y} r={Math.min(3.5, g.r * 0.3)} fill="#fff" stroke={INK} strokeWidth={1.1} />
          <text x={g.x} y={g.y + g.r + 8} textAnchor="middle" fontSize={7} fontWeight={700} fill={INK}>{g.label}</text>
        </g>
      ))}
      <Spin cx={gears[0].x} cy={gears[0].y} r={gears[0].r + 4} cw={cw} />
    </Fig>
  );
}

// ---------- 槓桿 ----------
function LeverFig({ left, right, ask }: { left: [number, number][]; right: [number, number][]; ask: number }) {
  const u = 10; // 每格 10
  const y = 46;
  return (
    <Fig size={240} label="槓桿">
      <rect x={5} y={y} width={90} height={3.5} fill={GREY} stroke={INK} strokeWidth={1.3} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={10 + i * u} y1={y} x2={10 + i * u} y2={y + 3.5} stroke={INK} strokeWidth={0.6} />)}
      <polygon points={`50,${y + 3.5} 44,${y + 15} 56,${y + 15}`} fill={YEL} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      <line x1={36} y1={y + 15} x2={64} y2={y + 15} stroke={INK} strokeWidth={1.5} />
      {left.map(([d, m]) => <Weight key={`l${d}`} x={50 - d * u} y={y} m={`${m}`} />)}
      {right.map(([d, m]) => <Weight key={`r${d}`} x={50 + d * u} y={y} m={`${m}`} />)}
      <Weight x={50 + ask * u} y={y} m="?" q />
      {Array.from({ length: 4 }, (_, i) => (
        <g key={i}>
          <text x={50 - (i + 1) * u} y={y + 11} textAnchor="middle" fontSize={4.5} fill="#8a8884">{i + 1}</text>
          <text x={50 + (i + 1) * u} y={y + 11} textAnchor="middle" fontSize={4.5} fill="#8a8884">{i + 1}</text>
        </g>
      ))}
    </Fig>
  );
}
function Weight({ x, y, m, q }: { x: number; y: number; m: string; q?: boolean }) {
  return (
    <g>
      <rect x={x - 4.5} y={y - 9} width={9} height={9} rx={1} fill={q ? '#fff' : BLUE_L} stroke={q ? RED : INK} strokeWidth={1.3} strokeDasharray={q ? '2 1.5' : undefined} />
      <text x={x} y={y - 4.5} textAnchor="middle" dominantBaseline="central" fontSize={5} fontWeight={700} fill={q ? RED : INK}>{m}</text>
    </g>
  );
}
function leverQ(rng: Rng, level: Level): Question {
  return retry(() => {
    const nl = level === 1 ? 1 : 2, nr = level === 3 ? 1 : 0;
    const ld = rng.sample([1, 2, 3, 4], nl), rds = rng.sample([1, 2, 3, 4], nr + 1);
    const left = ld.map((d) => [d, rng.int(1, 6) * (level === 1 ? 1 : 1)] as [number, number]);
    const right = rds.slice(0, nr).map((d) => [d, rng.int(1, 5)] as [number, number]);
    const ask = rds[nr];
    const torque = left.reduce((s, [d, m]) => s + d * m, 0) - right.reduce((s, [d, m]) => s + d * m, 0);
    if (torque <= 0 || torque % ask) throw new Error('not integer');
    const ans = torque / ask;
    if (ans > 24) throw new Error('big');
    const pool = [ans + 1, ans - 1, ans + 2, ans * 2, left.reduce((s, [, m]) => s + m, 0) - right.reduce((s, [, m]) => s + m, 0)].filter((v) => v > 0 && v !== ans);
    const uniq = [...new Set(pool)];
    if (uniq.length < 3) throw new Error('few');
    const { items, answer } = assemble(rng, ans, rng.sample(uniq, 3), String);
    const sumL = left.map(([d, m]) => `${m}×${d}`).join('＋');
    const sumR = right.map(([d, m]) => `${m}×${d}`).join('＋');
    return {
      id: qid('mech'), dim: 'mech', type: '槓桿', level, tag: `lever-${nl}-${nr}`,
      prompt: '槓桿支點在正中間，刻度每格距離相同，方塊上的數字是重量（公斤）。要讓槓桿保持水平，「?」的位置要放幾公斤？', layout: 'row',
      stem: <LeverFig left={left} right={right} ask={ask} />, options: items.map((v) => `${v} 公斤`), optionKeys: items.map(String), answer,
      explain: `槓桿平衡時，左右兩邊「重量×距離」的總和相等。左邊 ${sumL}＝${left.reduce((s, [d, m]) => s + d * m, 0)}${nr ? `；右邊已有 ${sumR}＝${right.reduce((s, [d, m]) => s + d * m, 0)}` : ''}。所以 ? × ${ask}＝${torque}，? ＝ ${ans} 公斤。`,
    };
  });
}

// ---------- 滑輪 ----------
/** n：吊住重物的繩子段數（1 定滑輪、2 一個動滑輪、4 兩個動滑輪） */
function PulleyFig({ n, w }: { n: 1 | 2 | 4; w: number }) {
  const r = 7;
  const ceil = 8;
  const els: ReactElement[] = [];
  const pulley = (x: number, y: number, k: string) => <g key={k}><circle cx={x} cy={y} r={r} fill={BLUE_L} stroke={INK} strokeWidth={1.4} /><circle cx={x} cy={y} r={1.6} fill={INK} /></g>;
  els.push(<rect key="ceil" x={10} y={ceil - 4} width={80} height={4} fill={GREY} stroke={INK} strokeWidth={1.2} />);
  let loadY = 78, loadX = 40;
  if (n === 1) {
    els.push(<line key="h" x1={50} y1={ceil} x2={50} y2={22 - r} stroke={INK} strokeWidth={1.2} />, pulley(50, 22, 'p'));
    els.push(<line key="a" x1={50 - r} y1={22} x2={50 - r} y2={70} stroke={INK} strokeWidth={1.4} />, <line key="b" x1={50 + r} y1={22} x2={50 + r} y2={66} stroke={INK} strokeWidth={1.4} />);
    loadX = 50 - r;
    els.push(<Hand key="f" x={50 + r} y={66} />);
  } else {
    // 動滑輪與定滑輪交錯排列，繩子全部垂直：天花板 → 動滑輪 → 定滑輪 → …… → 手
    const k = n / 2; // 動滑輪個數
    const fy = 20, my = 54, x0 = n === 2 ? 36 : 26;
    const ropes: number[] = [];
    els.push(<line key="anchor" x1={x0 - r} y1={ceil} x2={x0 - r} y2={my} stroke={INK} strokeWidth={1.4} />);
    for (let i = 0; i < k; i++) {
      const m = x0 + i * 4 * r, f = m + 2 * r;
      ropes.push(m);
      els.push(pulley(m, my, `m${i}`), pulley(f, fy, `f${i}`));
      els.push(<line key={`hf${i}`} x1={f} y1={ceil} x2={f} y2={fy - r} stroke={INK} strokeWidth={1.2} />);
      // 動滑輪右側往上到定滑輪左側
      els.push(<line key={`u${i}`} x1={m + r} y1={my} x2={f - r} y2={fy} stroke={INK} strokeWidth={1.4} />);
      // 定滑輪右側往下：接到下一個動滑輪的左側，最後一個接到手
      const last = i === k - 1;
      els.push(<line key={`d${i}`} x1={f + r} y1={fy} x2={f + r} y2={last ? 70 : my} stroke={INK} strokeWidth={1.4} />);
      if (last) els.push(<Hand key="f" x={f + r} y={70} />);
    }
    // 動滑輪用橫桿連在一起，重物吊在中間
    const first = ropes[0], lastM = ropes[ropes.length - 1];
    loadX = (first + lastM) / 2;
    for (const m of ropes) els.push(<line key={`v${m}`} x1={m} y1={my + r} x2={m} y2={68} stroke={INK} strokeWidth={1.2} />);
    if (k > 1) els.push(<line key="bar" x1={first} y1={68} x2={lastM} y2={68} stroke={INK} strokeWidth={1.4} />);
    els.push(<line key="lk2" x1={loadX} y1={68} x2={loadX} y2={74} stroke={INK} strokeWidth={1.2} />);
    loadY = 82;
  }
  els.push(<rect key="load" x={loadX - 12} y={loadY - 8} width={24} height={14} rx={1.5} fill={YEL} stroke={INK} strokeWidth={1.4} />, <text key="lt" x={loadX} y={loadY - 1} textAnchor="middle" dominantBaseline="central" fontSize={5.6} fontWeight={700} fill={INK}>{w} kg</text>);
  if (n === 1) els.push(<line key="lk" x1={loadX} y1={70} x2={loadX} y2={loadY - 8} stroke={INK} strokeWidth={1.2} />);
  return <Fig size={200} label="滑輪">{els}</Fig>;
}
function Hand({ x, y }: { x: number; y: number }) {
  return <g><polygon points={`${x},${y + 8} ${x - 3},${y + 3} ${x + 3},${y + 3}`} fill={RED} /><text x={x + 5} y={y + 6} fontSize={6} fontWeight={700} fill={RED}>拉</text></g>;
}
function pulleyQ(rng: Rng, level: Level): Question {
  const n = (level === 1 ? rng.pick([1, 2]) : level === 2 ? 2 : rng.pick([2, 4])) as 1 | 2 | 4;
  const w = rng.pick(n === 4 ? [40, 60, 80, 100, 120, 160, 200] : [20, 30, 40, 50, 60, 70, 80, 90, 100, 120]);
  const ans = w / n;
  const pool = [w, w / 2, w / 4, w * 2, w / 3].filter((v) => v !== ans && Number.isInteger(v));
  const { items, answer } = assemble(rng, ans, rng.sample([...new Set(pool)], 3), String);
  return {
    id: qid('mech'), dim: 'mech', type: '滑輪', level, tag: `pulley-${n}`,
    prompt: '用圖中的滑輪組把重物吊起來（不計滑輪重量與摩擦），至少要用多少公斤重的力拉繩子？', layout: 'row',
    stem: <PulleyFig n={n} w={w} />, options: items.map((v) => `${v} 公斤重`), optionKeys: items.map(String), answer,
    explain: n === 1
      ? `只有一個固定在天花板上的定滑輪，它只改變拉的方向，不省力，所以要用 ${w} 公斤重的力。`
      : `數一數有幾段繩子把重物（連同動滑輪）往上吊：共 ${n} 段，每段平均分擔，拉力是 ${w}÷${n}＝${ans} 公斤重。定滑輪只改變方向，動滑輪才省力。`,
  };
}

/** 讓一組齒輪置中並縮放到 100×100 畫布內 */
function fit(gs: Gear[]) {
  const minX = Math.min(...gs.map((g) => g.x - g.r)), maxX = Math.max(...gs.map((g) => g.x + g.r));
  const minY = Math.min(...gs.map((g) => g.y - g.r)), maxY = Math.max(...gs.map((g) => g.y + g.r));
  const k = Math.min(80 / (maxX - minX), 80 / (maxY - minY), 2.4);
  for (const g of gs) { g.x = 50 + (g.x - (minX + maxX) / 2) * k; g.y = 50 + (g.y - (minY + maxY) / 2) * k; g.r *= k; }
}

export function mechQ(rng: Rng, level: Level = 2): Question {
  const r = rng.next();
  if (r < 0.22) return gearChainQ(rng, level);
  // 齒輪圍成一圈（會不會卡住）是概念陷阱題，只在進階出
  if (r < 0.34) return level === 3 ? gearLoopQ(rng, level) : beltQ(rng, level);
  if (r < 0.5) return gearRatioQ(rng, level);
  if (r < 0.6) return beltQ(rng, level);
  if (r < 0.82) return leverQ(rng, level);
  return pulleyQ(rng, level);
}
