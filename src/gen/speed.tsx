import { assemble, qid, Rng, type Level, type Question } from '../engine/core';

// ---------- 校對作業：左右兩組是否完全相同 ----------
const LOOKALIKE: Record<string, string[]> = {
  '0': ['8', '6', '9'], '1': ['7', '4'], '2': ['5', '7'], '3': ['8', '5'], '4': ['1', '9'], '5': ['6', '3', '2'], '6': ['0', '5', '8'],
  '7': ['1', '2'], '8': ['0', '3', '6'], '9': ['4', '0'], A: ['R', 'H'], B: ['P', 'R'], C: ['G', 'O'], D: ['O', 'P'], E: ['F'], F: ['E', 'P'],
  G: ['C', 'Q'], H: ['N', 'A'], K: ['X', 'R'], M: ['N', 'W'], N: ['M', 'H'], P: ['R', 'F'], Q: ['O', 'G'], R: ['P', 'K'], T: ['Y', 'F'],
  W: ['M', 'V'], X: ['K', 'Y'], Y: ['V', 'T'], V: ['Y', 'W'], U: ['V', 'O'], O: ['Q', 'D'], S: ['5'],
};
const LET = 'ABCDEFGHKMNPRTUVWXY';
const DIG = '0123456789';
const SURN = ['王', '林', '陳', '張', '黃', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪'];
const GIVEN = ['志明', '雅婷', '俊傑', '怡君', '家豪', '淑芬', '冠宇', '佩珊', '宗翰', '詩涵', '建宏', '欣怡', '彥廷', '美玲'];
const ROAD = ['中山路', '中正路', '民生路', '民權路', '建國路', '復興路', '光明路', '仁愛路', '和平路', '信義路'];

function makeString(rng: Rng, level: Level): string {
  const k = rng.int(0, 3);
  const rd = (n: number) => Array.from({ length: n }, () => rng.pick([...DIG])).join('');
  const rl = (n: number) => Array.from({ length: n }, () => rng.pick([...LET])).join('');
  // 基礎：短的編號或電話；進階：長編號
  if (level === 1) return k < 2 ? `${rd(4)}-${rd(4)}` : `${rl(2)}${rd(4)}`;
  if (level === 3 && k < 2) return `${rl(3)}${rd(2)}-${rd(4)}-${rl(2)}${rd(3)}`;
  if (k === 0) return `${rl(2)}${rd(1)}-${rd(4)}-${rl(1)}${rd(2)}`;
  if (k === 1) return `${rng.pick(SURN)}${rng.pick(GIVEN)}　09${rd(2)}-${rd(3)}-${rd(3)}`;
  if (k === 2) return `${rng.pick(ROAD)}${rng.int(1, 6)}段${rng.int(2, 399)}號${rng.int(2, 15)}樓`;
  return `${rd(3)}.${rd(2)}　${rl(3)}${rd(4)}`;
}

export function alter(rng: Rng, s: string, level: Level = 2): string {
  for (let t = 0; t < 50; t++) {
    const chars = [...s];
    const i = rng.int(0, chars.length - 1);
    const c = chars[i];
    // 進階一律用長得像的字替換（例如 8 和 3、O 和 Q），最難看出來
    if ((level === 3 || rng.next() < 0.7) && LOOKALIKE[c]) { chars[i] = rng.pick(LOOKALIKE[c]); return chars.join(''); }
    if (level === 3) continue;
    if (/[0-9A-Z]/.test(c) && i + 1 < chars.length && /[0-9A-Z]/.test(chars[i + 1]) && chars[i + 1] !== c) { [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]]; return chars.join(''); }
    if (GIVEN.some((g) => s.includes(g)) && rng.next() < 0.3) { const g = GIVEN.find((x) => s.includes(x))!; const g2 = rng.pick(GIVEN.filter((x) => x !== g && x[0] === g[0]).concat(GIVEN.filter((x) => x !== g))); return s.replace(g, g2); }
  }
  throw new Error('cannot alter');
}

const SAME = ['相同', '不同'];
export function proofQ(rng: Rng, level: Level = 2): Question {
  const a = makeString(rng, level);
  const same = rng.next() < 0.5;
  const b = same ? a : alter(rng, a, level);
  const diffAt = [...a].findIndex((c, i) => c !== [...b][i]);
  return {
    id: qid('proof'), dim: 'speed', type: '校對作業', level, prompt: '左右兩邊的內容是否完全相同？', layout: 'row',
    stem: <div className="pairs"><span>{a}</span><span>{b}</span></div>,
    options: SAME, optionKeys: SAME, answer: same ? 0 : 1,
    explain: same ? '兩邊完全一樣。' : `第 ${diffAt + 1} 個字不同：左邊是「${[...a][diffAt]}」，右邊是「${[...b][diffAt]}」。`,
  };
}

// ---------- 比較作業：找出最大的數 ----------
export function compareQ(rng: Rng, level: Level = 2): Question {
  for (;;) {
    const len = level + 2 + rng.int(0, 1); // 基礎 3～4 位、標準 4～5 位、進階 5～6 位
    const digits = Array.from({ length: len }, (_, i) => (i === 0 ? rng.int(1, 9) : rng.int(0, 9)));
    // 用同一組數字重新排列，彼此很像
    const variants = new Set<string>([digits.join('')]);
    let guard = 0;
    while (variants.size < 4 && guard++ < 100) {
      const d = [...digits];
      const i = rng.int(1, len - 1), j = rng.int(0, len - 1);
      [d[i], d[j]] = [d[j], d[i]];
      if (d[0] !== 0) variants.add(d.join(''));
    }
    if (variants.size < 4) continue;
    const nums = [...variants].map(Number);
    const max = Math.max(...nums);
    const showDecimal = level === 3 ? rng.next() < 0.5 : level === 2 ? rng.next() < 0.2 : false;
    const fmt = (n: number) => (showDecimal ? (n / 100).toFixed(2) : n.toLocaleString('en-US'));
    const items = rng.shuffle(nums);
    return {
      id: qid('cmp'), dim: 'speed', type: '比較作業', level, prompt: '下列哪一個數字最大？', layout: 'row',
      options: items.map(fmt), optionKeys: items.map(String), answer: items.indexOf(max),
      explain: `${fmt(max)} 最大。`,
    };
  }
}

export { assemble };
