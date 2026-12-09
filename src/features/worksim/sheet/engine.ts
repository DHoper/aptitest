/* =====================================================================
 * 試算表計算核心：解析並計算 Excel 公式。
 * 不依賴網站其他部分，可以單獨搬去別的專案使用。
 *
 * 支援：
 *   參照 A1、$A$1、A$1、$A1，範圍 A1:B5
 *   運算 + - * / ^ &、比較 = <> < > <= >=、百分比 50%、括號、負號
 *   函數見 FUNCS（Excel 常用的統計、邏輯、查表、文字、日期函數）
 *   日期和 Excel 一樣用序列值（1900 日期系統，1900/1/1 = 1）；輸入 2026/12/8、2026-12-08 會轉成日期
 *   錯誤值 #DIV/0!、#N/A、#VALUE!、#REF!、#NAME?、#NUM!，循環參照
 * 行為以 Excel 為準：空白在算術裡是 0、ROUND 是四捨五入（.5 遠離 0）、
 * SUM 忽略範圍裡的文字、VLOOKUP 第四個參數省略時是近似比對。
 * ===================================================================== */

export type ErrCode = '#DIV/0!' | '#N/A' | '#VALUE!' | '#REF!' | '#NAME?' | '#NUM!' | '#CIRC!';
export class Err { constructor(public code: ErrCode) {} toString() { return this.code; } }
export type Value = number | string | boolean | Err | null;
type Grid2 = Value[][];

const err = (c: ErrCode) => new Err(c);
export const isErr = (v: unknown): v is Err => v instanceof Err;

// ---------- 位址 ----------
export const colName = (c: number) => { let s = ''; let n = c + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const colIndex = (s: string) => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export const addr = (c: number, r: number) => `${colName(c)}${r + 1}`;
export function parseAddr(a: string): { c: number; r: number } | null {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(a.trim());
  return m ? { c: colIndex(m[1]), r: Number(m[2]) - 1 } : null;
}
/** A1:C3 這類範圍的所有位址 */
export function rangeCells(a: string): string[] {
  const [x, y = x] = a.split(':');
  const p = parseAddr(x)!, q = parseAddr(y)!;
  const out: string[] = [];
  for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) out.push(addr(c, r));
  return out;
}

// ---------- 輸入 ----------
/** 儲存格輸入的內容不是公式時，轉成數字、布林或文字（像 Excel 一樣接受 1,200、15%） */
export function literal(raw: string): Value {
  const t = raw.trim();
  if (t === '') return null;
  // 開頭加 ' 表示強制當成文字（和 Excel 一樣），例如 '0912345678
  if (raw.startsWith("'")) return raw.slice(1);
  const tm = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (tm && +tm[1] < 24 && +tm[2] < 60) return (+tm[1] * 60 + +tm[2]) / 1440;
  const d = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(t);
  if (d) { const sn = serialOf(+d[1], +d[2], +d[3]); if (sn !== null) return sn; }
  if (/^[+-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?%?$/.test(t) || /^[+-]?\.\d+%?$/.test(t)) {
    const pct = t.endsWith('%');
    const n = Number(t.replace(/[,%]/g, ''));
    return pct ? n / 100 : n;
  }
  if (/^(true|false)$/i.test(t)) return t.toUpperCase() === 'TRUE';
  return raw;
}

// ---------- 日期 ----------
const EPOCH = Date.UTC(1899, 11, 30);
/** 年月日轉成 Excel 序列值；月、日超出範圍時像 DATE 一樣往後進位 */
export function serialOf(y: number, m: number, d: number): number | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCMonth() !== m - 1) return null;
  return Math.round((t - EPOCH) / 864e5);
}
export const dateOf = (sn: number) => new Date(EPOCH + Math.floor(sn) * 864e5);
const ymd = (sn: number) => { const d = dateOf(sn); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
export const fmtDate = (sn: number) => { const [y, m, d] = ymd(sn); return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`; };
const serialRaw = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 864e5);

// ---------- 斷詞 ----------
type Tok =
  | { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'bool'; v: boolean }
  | { t: 'ref'; v: string } | { t: 'fn'; v: string } | { t: 'op'; v: string }
  | { t: '('; v: '(' } | { t: ')'; v: ')' } | { t: ','; v: ',' } | { t: 'err'; v: ErrCode };

const REF = /^\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?/;

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let s = ''; i++;
      while (i < src.length) { if (src[i] === '"') { if (src[i + 1] === '"') { s += '"'; i += 2; continue; } break; } s += src[i++]; }
      if (src[i] !== '"') throw new SyntaxError('字串少了結尾的引號');
      i++; out.push({ t: 'str', v: s }); continue;
    }
    if (ch === '#') {
      const m = /^#(DIV\/0!|N\/A|VALUE!|REF!|NAME\?|NUM!)/.exec(src.slice(i));
      if (!m) throw new SyntaxError('看不懂的錯誤值');
      out.push({ t: 'err', v: m[0] as ErrCode }); i += m[0].length; continue;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
    if (num && !/^[A-Za-z$]/.test(src.slice(i + num[0].length))) { out.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    const fn = /^[A-Za-z][A-Za-z0-9.]*(?=\s*\()/.exec(src.slice(i));
    if (fn) { out.push({ t: 'fn', v: fn[0].toUpperCase() }); i += fn[0].length; continue; }
    const ref = REF.exec(src.slice(i));
    if (ref && !/^[A-Za-z0-9_]/.test(src.slice(i + ref[0].length))) { out.push({ t: 'ref', v: ref[0].toUpperCase() }); i += ref[0].length; continue; }
    const word = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
    if (word) {
      const w = word[0].toUpperCase();
      if (w === 'TRUE' || w === 'FALSE') out.push({ t: 'bool', v: w === 'TRUE' });
      else out.push({ t: 'err', v: '#NAME?' });
      i += word[0].length; continue;
    }
    const op2 = src.slice(i, i + 2);
    if (op2 === '<>' || op2 === '<=' || op2 === '>=') { out.push({ t: 'op', v: op2 }); i += 2; continue; }
    if ('+-*/^&=<>%'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    if (ch === '(' || ch === ')' || ch === ',') { out.push({ t: ch, v: ch } as Tok); i++; continue; }
    // 全形符號常見於中文輸入法，直接告訴使用者
    if ('（），＝＋－＊／＂'.includes(ch)) throw new SyntaxError(`公式裡有全形符號「${ch}」，請改用半形`);
    throw new SyntaxError(`看不懂的符號「${ch}」`);
  }
  return out;
}

// ---------- 解析 ----------
export type Node =
  | { k: 'lit'; v: Value } | { k: 'ref'; a: string } | { k: 'range'; a: string; b: string }
  | { k: 'un'; op: string; x: Node } | { k: 'bin'; op: string; l: Node; r: Node }
  | { k: 'pct'; x: Node } | { k: 'call'; fn: string; args: Node[] };

const PREC: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

export function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const expect = (t: string) => { if (peek()?.t !== t) throw new SyntaxError(t === ')' ? '括號沒有成對' : '公式不完整'); p++; };
  const primary = (): Node => {
    const k = toks[p++];
    if (!k) throw new SyntaxError('公式不完整');
    if (k.t === 'num') return { k: 'lit', v: k.v };
    if (k.t === 'str') return { k: 'lit', v: k.v };
    if (k.t === 'bool') return { k: 'lit', v: k.v };
    if (k.t === 'err') return { k: 'lit', v: err(k.v) };
    if (k.t === 'ref') { const [a, b] = k.v.split(':'); return b ? { k: 'range', a, b } : { k: 'ref', a }; }
    if (k.t === '(') { const x = expr(0); expect(')'); return x; }
    if (k.t === 'fn') {
      expect('(');
      const args: Node[] = [];
      if (peek()?.t !== ')') {
        for (;;) {
          // 允許省略的參數，例如 VLOOKUP(A1,B:C,2,)
          if (peek()?.t === ',' || peek()?.t === ')') args.push({ k: 'lit', v: null });
          else args.push(expr(0));
          if (peek()?.t === ',') { p++; continue; }
          break;
        }
      }
      expect(')');
      return { k: 'call', fn: k.v, args };
    }
    if (k.t === 'op' && (k.v === '-' || k.v === '+')) return { k: 'un', op: k.v, x: unary() };
    throw new SyntaxError('公式不完整');
  };
  const postfix = (): Node => { let x = primary(); while (peek()?.t === 'op' && peek()!.v === '%') { p++; x = { k: 'pct', x }; } return x; };
  // Excel 的負號優先於 ^：=-2^2 是 4
  const unary = (): Node => { const k = peek(); if (k?.t === 'op' && (k.v === '-' || k.v === '+')) { p++; return { k: 'un', op: k.v, x: unary() }; } return postfix(); };
  const expr = (min: number): Node => {
    let l = unary();
    for (;;) {
      const k = peek();
      if (k?.t !== 'op' || !(k.v in PREC) || PREC[k.v] < min) break;
      p++;
      // ^ 在 Excel 是由左往右算
      l = { k: 'bin', op: k.v, l, r: expr(PREC[k.v] + 1) };
    }
    return l;
  };
  const n = expr(0);
  if (p < toks.length) throw new SyntaxError(toks[p].t === ')' ? '括號沒有成對' : '公式有多餘的內容');
  return n;
}

// ---------- 計算 ----------
export interface CellSource { raw(a: string): string | undefined }

const num = (v: Value): number | Err => {
  if (isErr(v)) return v;
  if (v === null) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const l = literal(v);
  return typeof l === 'number' ? l : err('#VALUE!');
};
const text = (v: Value): string | Err => (isErr(v) ? v : v === null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? fmtGeneral(v) : v);
const bool = (v: Value): boolean | Err => {
  if (isErr(v)) return v;
  if (v === null) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const u = v.toUpperCase();
  return u === 'TRUE' ? true : u === 'FALSE' ? false : err('#VALUE!');
};
/** 四捨五入到 d 位（.5 遠離 0），處理 1.005 這類浮點誤差 */
export function round(x: number, d: number) {
  const f = 10 ** d;
  const y = Math.abs(x) * f;
  const r = Math.round(Number(y.toPrecision(15)));
  return (Math.sign(x) * r) / f;
}
export function fmtGeneral(n: number): string {
  if (!isFinite(n)) return '#NUM!';
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  const s = Number(n.toPrecision(10)).toString();
  return s.includes('e') ? n.toExponential(4).toUpperCase() : s;
}

/** COUNTIF / SUMIF 的條件：">=100"、"<>A"、"台北"、"台*"、數字 */
function criteria(c: Value): (v: Value) => boolean {
  if (typeof c === 'number' || typeof c === 'boolean') return (v) => v === c || (typeof v === 'string' && literal(v) === c);
  const s = c === null ? '' : isErr(c) ? c.code : String(c);
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(s)!;
  const op = m[1] ?? '=';
  const rhs = literal(m[2]);
  const cmpNum = typeof rhs === 'number';
  const pat = typeof rhs === 'string' ? new RegExp(`^${rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/~\*/g, '\u0001').replace(/~\?/g, '\u0002').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\u0001/g, '\\*').replace(/\u0002/g, '\\?')}$`, 'is') : null;
  return (v) => {
    if (cmpNum) {
      if (typeof v !== 'number') return op === '<>';
      const r = rhs as number;
      return op === '=' ? v === r : op === '<>' ? v !== r : op === '<' ? v < r : op === '>' ? v > r : op === '<=' ? v <= r : v >= r;
    }
    if (rhs === null) return op === '<>' ? v !== null && v !== '' : v === null || v === '';
    const tv = v === null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v);
    if (op === '=' || op === '<>') { const hit = pat!.test(tv) && typeof v !== 'number'; return op === '=' ? hit : !hit; }
    if (typeof v !== 'string') return false;
    const a = tv.toLowerCase(), b = String(rhs).toLowerCase();
    return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
  };
}

/** 兩個值依 Excel 規則比較：數字 < 文字 < 布林，文字不分大小寫 */
function compare(a: Value, b: Value): number {
  const rank = (v: Value) => (typeof v === 'number' || v === null ? 0 : typeof v === 'string' ? 1 : 2);
  const x = a === null ? (typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0) : a;
  const y = b === null ? (typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0) : b;
  if (rank(x) !== rank(y)) return rank(x) - rank(y);
  if (typeof x === 'string') { const p = x.toLowerCase(), q = (y as string).toLowerCase(); return p < q ? -1 : p > q ? 1 : 0; }
  return Number(x) - Number(y);
}

type Arg = { node: Node; ev: () => Value; grid: () => Grid2 | Err };
type Fn = (args: Arg[]) => Value;

/** 範圍或單一值攤平成清單。fromRange 表示值來自儲存格範圍（統計函數會略過其中的文字） */
function flat(args: Arg[]): { v: Value; fromRange: boolean }[] {
  const out: { v: Value; fromRange: boolean }[] = [];
  for (const a of args) {
    if (a.node.k === 'range' || a.node.k === 'ref') { const g = a.grid(); if (isErr(g)) out.push({ v: g, fromRange: true }); else for (const row of g) for (const v of row) out.push({ v, fromRange: true }); }
    else out.push({ v: a.ev(), fromRange: false });
  }
  return out;
}
/** 統計函數用的數字：範圍裡的文字、布林、空白略過；直接寫的參數要能轉數字 */
function nums(args: Arg[]): number[] | Err {
  const out: number[] = [];
  for (const { v, fromRange } of flat(args)) {
    if (isErr(v)) return v;
    if (fromRange) { if (typeof v === 'number') out.push(v); continue; }
    const n = num(v); if (isErr(n)) return n; out.push(n);
  }
  return out;
}
const argc = (args: Arg[], min: number, max: number) => args.length < min || args.length > max;
const n1 = (a: Arg | undefined, dflt?: number): number | Err => (a === undefined || (a.node.k === 'lit' && a.node.v === null && dflt !== undefined) ? dflt ?? 0 : num(a.ev()));

function lookupIdx(key: Value, list: Value[], exact: boolean): number {
  if (exact) {
    const isPat = typeof key === 'string' && /[*?]/.test(key);
    const test = isPat ? criteria(key) : null;
    return list.findIndex((v) => (test ? test(v) : v !== null && compare(v, key) === 0 && typeof v === typeof key));
  }
  // 近似比對：第一欄需由小到大排序，找小於等於 key 的最後一個
  let best = -1;
  for (let i = 0; i < list.length; i++) { const v = list[i]; if (v === null) continue; if (compare(v, key) <= 0 && (typeof v === 'number') === (typeof key === 'number')) best = i; else if (compare(v, key) > 0) break; }
  return best;
}

export const FUNCS: Record<string, Fn> = {
  SUM: (a) => { const n = nums(a); return isErr(n) ? n : n.reduce((s, x) => s + x, 0); },
  AVERAGE: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? n.reduce((s, x) => s + x, 0) / n.length : err('#DIV/0!'); },
  MAX: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? Math.max(...n) : 0; },
  MIN: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? Math.min(...n) : 0; },
  COUNT: (a) => flat(a).filter(({ v, fromRange }) => typeof v === 'number' || (!fromRange && typeof literal(String(v ?? '')) === 'number')).length,
  COUNTA: (a) => flat(a).filter(({ v }) => v !== null && v !== '').length,
  COUNTBLANK: (a) => flat(a).filter(({ v }) => v === null || v === '').length,
  ROUND: (a) => { if (argc(a, 2, 2)) return err('#VALUE!'); const x = n1(a[0]), d = n1(a[1]); return isErr(x) ? x : isErr(d) ? d : round(x, Math.trunc(d)); },
  ROUNDUP: (a) => { const x = n1(a[0]), d = n1(a[1]); if (isErr(x)) return x; if (isErr(d)) return d; const f = 10 ** Math.trunc(d); return (Math.sign(x) * Math.ceil(Number((Math.abs(x) * f).toPrecision(15)))) / f; },
  ROUNDDOWN: (a) => { const x = n1(a[0]), d = n1(a[1]); if (isErr(x)) return x; if (isErr(d)) return d; const f = 10 ** Math.trunc(d); return (Math.sign(x) * Math.floor(Number((Math.abs(x) * f).toPrecision(15)))) / f; },
  INT: (a) => { const x = n1(a[0]); return isErr(x) ? x : Math.floor(x); },
  ABS: (a) => { const x = n1(a[0]); return isErr(x) ? x : Math.abs(x); },
  MOD: (a) => { const x = n1(a[0]), y = n1(a[1]); if (isErr(x)) return x; if (isErr(y)) return y; if (y === 0) return err('#DIV/0!'); return x - y * Math.floor(x / y); },
  IF: (a) => { if (argc(a, 1, 3)) return err('#VALUE!'); const c = bool(a[0].ev()); if (isErr(c)) return c; return c ? (a[1] ? a[1].ev() ?? 0 : true) : a[2] ? a[2].ev() ?? 0 : false; },
  IFERROR: (a) => { const v = a[0].ev(); return isErr(v) ? a[1]?.ev() ?? 0 : v; },
  AND: (a) => { let r = true; for (const { v } of flat(a)) { if (v === null) continue; const b = bool(v); if (isErr(b)) return b; r = r && b; } return r; },
  OR: (a) => { let r = false; for (const { v } of flat(a)) { if (v === null) continue; const b = bool(v); if (isErr(b)) return b; r = r || b; } return r; },
  NOT: (a) => { const b = bool(a[0].ev()); return isErr(b) ? b : !b; },
  COUNTIF: (a) => { if (argc(a, 2, 2)) return err('#VALUE!'); const g = a[0].grid(); if (isErr(g)) return g; const t = criteria(a[1].ev()); return g.flat().filter(t).length; },
  SUMIF: (a) => {
    if (argc(a, 2, 3)) return err('#VALUE!');
    const g = a[0].grid(); if (isErr(g)) return g;
    const s = a[2] ? a[2].grid() : g; if (isErr(s)) return s;
    const t = criteria(a[1].ev());
    let sum = 0;
    g.forEach((row, i) => row.forEach((v, j) => { const x = s[i]?.[j]; if (t(v) && typeof x === 'number') sum += x; }));
    return sum;
  },
  AVERAGEIF: (a) => {
    const g = a[0].grid(); if (isErr(g)) return g;
    const s = a[2] ? a[2].grid() : g; if (isErr(s)) return s;
    const t = criteria(a[1].ev());
    const xs: number[] = [];
    g.forEach((row, i) => row.forEach((v, j) => { const x = s[i]?.[j]; if (t(v) && typeof x === 'number') xs.push(x); }));
    return xs.length ? xs.reduce((p, q) => p + q, 0) / xs.length : err('#DIV/0!');
  },
  COUNTIFS: (a) => {
    if (a.length % 2) return err('#VALUE!');
    const pairs: [Grid2, (v: Value) => boolean][] = [];
    for (let i = 0; i < a.length; i += 2) { const g = a[i].grid(); if (isErr(g)) return g; pairs.push([g, criteria(a[i + 1].ev())]); }
    const [g0] = pairs[0];
    let n = 0;
    g0.forEach((row, i) => row.forEach((_, j) => { if (pairs.every(([g, t]) => t(g[i]?.[j] ?? null))) n++; }));
    return n;
  },
  SUMIFS: (a) => {
    if (a.length < 3 || a.length % 2 === 0) return err('#VALUE!');
    const s = a[0].grid(); if (isErr(s)) return s;
    const pairs: [Grid2, (v: Value) => boolean][] = [];
    for (let i = 1; i < a.length; i += 2) { const g = a[i].grid(); if (isErr(g)) return g; pairs.push([g, criteria(a[i + 1].ev())]); }
    let sum = 0;
    s.forEach((row, i) => row.forEach((x, j) => { if (typeof x === 'number' && pairs.every(([g, t]) => t(g[i]?.[j] ?? null))) sum += x; }));
    return sum;
  },
  VLOOKUP: (a) => {
    if (argc(a, 3, 4)) return err('#VALUE!');
    const key = a[0].ev(); if (isErr(key)) return key;
    const g = a[1].grid(); if (isErr(g)) return g;
    const col = n1(a[2]); if (isErr(col)) return col;
    const exact = a[3] ? (() => { const b = bool(a[3].ev() ?? false); return isErr(b) ? true : !b; })() : false;
    if (col < 1) return err('#VALUE!');
    if (col > (g[0]?.length ?? 0)) return err('#REF!');
    const i = lookupIdx(key, g.map((r) => r[0]), exact);
    return i < 0 ? err('#N/A') : g[i][Math.trunc(col) - 1] ?? 0;
  },
  HLOOKUP: (a) => {
    const key = a[0].ev(); if (isErr(key)) return key;
    const g = a[1].grid(); if (isErr(g)) return g;
    const row = n1(a[2]); if (isErr(row)) return row;
    const exact = a[3] ? (() => { const b = bool(a[3].ev() ?? false); return isErr(b) ? true : !b; })() : false;
    if (row < 1) return err('#VALUE!');
    if (row > g.length) return err('#REF!');
    const i = lookupIdx(key, g[0], exact);
    return i < 0 ? err('#N/A') : g[Math.trunc(row) - 1][i] ?? 0;
  },
  MATCH: (a) => {
    const key = a[0].ev(); if (isErr(key)) return key;
    const g = a[1].grid(); if (isErr(g)) return g;
    const type = n1(a[2], 1); if (isErr(type)) return type;
    const list = g.length === 1 ? g[0] : g.map((r) => r[0]);
    const i = lookupIdx(key, list, type === 0);
    return i < 0 ? err('#N/A') : i + 1;
  },
  INDEX: (a) => {
    const g = a[0].grid(); if (isErr(g)) return g;
    let r = n1(a[1]); if (isErr(r)) return r;
    let c = n1(a[2], 0); if (isErr(c)) return c;
    if (g.length === 1 && a.length === 2) { c = r; r = 1; }
    if (c === 0) c = 1;
    return g[r - 1]?.[c - 1] === undefined ? err('#REF!') : g[r - 1][c - 1];
  },
  RANK: (a) => FUNCS['RANK.EQ'](a),
  'RANK.EQ': (a) => {
    const x = n1(a[0]); if (isErr(x)) return x;
    const g = a[1].grid(); if (isErr(g)) return g;
    const order = n1(a[2], 0); if (isErr(order)) return order;
    const list = g.flat().filter((v): v is number => typeof v === 'number');
    if (!list.includes(x)) return err('#N/A');
    return 1 + list.filter((v) => (order ? v < x : v > x)).length;
  },
  LEFT: (a) => { const s = text(a[0].ev()); const n = n1(a[1], 1); if (isErr(s)) return s; if (isErr(n)) return n; return [...s].slice(0, n).join(''); },
  RIGHT: (a) => { const s = text(a[0].ev()); const n = n1(a[1], 1); if (isErr(s)) return s; if (isErr(n)) return n; return n <= 0 ? '' : [...s].slice(-n).join(''); },
  MID: (a) => { const s = text(a[0].ev()); const st = n1(a[1]), n = n1(a[2]); if (isErr(s)) return s; if (isErr(st)) return st; if (isErr(n)) return n; if (st < 1) return err('#VALUE!'); return [...s].slice(st - 1, st - 1 + n).join(''); },
  LEN: (a) => { const s = text(a[0].ev()); return isErr(s) ? s : [...s].length; },
  CONCATENATE: (a) => { let s = ''; for (const x of a) { const t = text(x.ev()); if (isErr(t)) return t; s += t; } return s; },
  TRIM: (a) => { const s = text(a[0].ev()); return isErr(s) ? s : s.trim().replace(/ {2,}/g, ' '); },
};
FUNCS.CONCAT = FUNCS.CONCATENATE;
FUNCS.VALUE = (a) => { const v = a[0].ev(); if (isErr(v)) return v; if (typeof v === 'number') return v; const l = literal(String(v ?? '')); return typeof l === 'number' ? l : err('#VALUE!'); };
FUNCS.UPPER = (a) => { const s = text(a[0].ev()); return isErr(s) ? s : s.toUpperCase(); };
FUNCS.LOWER = (a) => { const s = text(a[0].ev()); return isErr(s) ? s : s.toLowerCase(); };
FUNCS.SUMPRODUCT = (a) => {
  const gs: Grid2[] = [];
  for (const x of a) { const g = x.grid(); if (isErr(g)) return g; gs.push(g); }
  if (gs.some((g) => g.length !== gs[0].length || g[0].length !== gs[0][0].length)) return err('#VALUE!');
  let sum = 0;
  gs[0].forEach((row, i) => row.forEach((_, j) => { let p = 1; for (const g of gs) { const v = g[i][j]; p *= typeof v === 'number' ? v : 0; } sum += p; }));
  return sum;
};

// ---------- 日期函數 ----------
const dn = (a: Arg | undefined): number | Err => { if (!a) return err('#VALUE!'); const v = a.ev(); if (isErr(v)) return v; const n = num(v); return isErr(n) ? n : Math.floor(n); };
FUNCS.DATE = (a) => { const y = n1(a[0]), m = n1(a[1]), d = n1(a[2]); if (isErr(y)) return y; if (isErr(m)) return m; if (isErr(d)) return d; return serialRaw(Math.trunc(y), Math.trunc(m), Math.trunc(d)); };
FUNCS.YEAR = (a) => { const n = dn(a[0]); return isErr(n) ? n : ymd(n)[0]; };
FUNCS.MONTH = (a) => { const n = dn(a[0]); return isErr(n) ? n : ymd(n)[1]; };
FUNCS.DAY = (a) => { const n = dn(a[0]); return isErr(n) ? n : ymd(n)[2]; };
FUNCS.EDATE = (a) => {
  const n = dn(a[0]), k = n1(a[1]); if (isErr(n)) return n; if (isErr(k)) return k;
  const [y, m, d] = ymd(n); const last = ymd(serialRaw(y, m + Math.trunc(k) + 1, 0))[2];
  return serialRaw(y, m + Math.trunc(k), Math.min(d, last));
};
FUNCS.EOMONTH = (a) => { const n = dn(a[0]), k = n1(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const [y, m] = ymd(n); return serialRaw(y, m + Math.trunc(k) + 1, 0); };
FUNCS.WEEKDAY = (a) => {
  const n = dn(a[0]), t = n1(a[1], 1); if (isErr(n)) return n; if (isErr(t)) return t;
  const w = dateOf(n).getUTCDay(); // 0 = 星期日
  return t === 2 ? (w === 0 ? 7 : w) : t === 3 ? (w === 0 ? 6 : w - 1) : w + 1;
};
FUNCS.NETWORKDAYS = (a) => {
  const s0 = dn(a[0]), e0 = dn(a[1]); if (isErr(s0)) return s0; if (isErr(e0)) return e0;
  const hol = new Set<number>();
  if (a[2]) { const g = a[2].grid(); if (isErr(g)) return g; for (const v of g.flat()) if (typeof v === 'number') hol.add(Math.floor(v)); }
  const [lo, hi, sign] = s0 <= e0 ? [s0, e0, 1] : [e0, s0, -1];
  let n = 0;
  for (let x = lo; x <= hi; x++) { const w = dateOf(x).getUTCDay(); if (w !== 0 && w !== 6 && !hol.has(x)) n++; }
  return n * sign;
};
/** WORKDAY：從開始日往後（負數往前）數幾個工作天，跳過週末與假日 */
FUNCS.WORKDAY = (a) => {
  const s0 = dn(a[0]), k = n1(a[1]); if (isErr(s0)) return s0; if (isErr(k)) return k;
  const hol = new Set<number>();
  if (a[2]) { const g = a[2].grid(); if (isErr(g)) return g; for (const v of g.flat()) if (typeof v === 'number') hol.add(Math.floor(v)); }
  let x = s0, left = Math.trunc(Math.abs(k));
  const step = k < 0 ? -1 : 1;
  while (left > 0) { x += step; const w = dateOf(x).getUTCDay(); if (w !== 0 && w !== 6 && !hol.has(x)) left--; }
  return x;
};
FUNCS.DATEDIF = (a) => {
  const s0 = dn(a[0]), e0 = dn(a[1]); if (isErr(s0)) return s0; if (isErr(e0)) return e0;
  const u = text(a[2]?.ev() ?? null); if (isErr(u)) return u;
  if (s0 > e0) return err('#NUM!');
  const [y1, m1, d1] = ymd(s0), [y2, m2, d2] = ymd(e0);
  let months = (y2 - y1) * 12 + (m2 - m1); if (d2 < d1) months--;
  switch (u.toUpperCase()) {
    case 'Y': return Math.floor(months / 12);
    case 'M': return months;
    case 'D': return e0 - s0;
    case 'YM': return months % 12;
    case 'MD': return d2 >= d1 ? d2 - d1 : e0 - serialRaw(y2, m2 - 1, d1);
    default: return err('#NUM!');
  }
};

FUNCS.DATEVALUE = (a) => { const v = a[0].ev(); if (isErr(v)) return v; if (typeof v === 'number') return v; const l = literal(String(v ?? '')); return typeof l === 'number' ? Math.floor(l) : err('#VALUE!'); };
FUNCS.ROWS = (a) => { const g = a[0].grid(); return isErr(g) ? g : g.length; };
FUNCS.COLUMNS = (a) => { const g = a[0].grid(); return isErr(g) ? g : g[0]?.length ?? 0; };

// ---------- 統計、數學、時間 ----------
const kth = (a: Arg[], large: boolean): Value => {
  const xs = nums([a[0]]); if (isErr(xs)) return xs;
  const k = n1(a[1]); if (isErr(k)) return k;
  const sorted = [...xs].sort((x, y) => (large ? y - x : x - y));
  return k >= 1 && k <= sorted.length ? sorted[Math.trunc(k) - 1] : err('#NUM!');
};
FUNCS.LARGE = (a) => kth(a, true);
FUNCS.SMALL = (a) => kth(a, false);
FUNCS.MEDIAN = (a) => { const xs = nums(a); if (isErr(xs)) return xs; if (!xs.length) return err('#NUM!'); const s2 = [...xs].sort((x, y) => x - y); const m = s2.length >> 1; return s2.length % 2 ? s2[m] : (s2[m - 1] + s2[m]) / 2; };
FUNCS.PRODUCT = (a) => { const xs = nums(a); return isErr(xs) ? xs : xs.reduce((p, q) => p * q, 1); };
FUNCS.POWER = (a) => { const x = n1(a[0]), y = n1(a[1]); if (isErr(x)) return x; if (isErr(y)) return y; return x ** y; };
FUNCS.SQRT = (a) => { const x = n1(a[0]); if (isErr(x)) return x; return x < 0 ? err('#NUM!') : Math.sqrt(x); };
FUNCS.TRUNC = (a) => { const x = n1(a[0]), d = n1(a[1], 0); if (isErr(x)) return x; if (isErr(d)) return d; const f = 10 ** d; return Math.trunc(x * f) / f; };
const toMult = (a: Arg[], fn: (x: number) => number): Value => { const x = n1(a[0]), m = n1(a[1], 1); if (isErr(x)) return x; if (isErr(m)) return m; if (m === 0) return 0; return round(fn(x / m) * m, 10); };
FUNCS.CEILING = (a) => toMult(a, Math.ceil);
FUNCS['CEILING.MATH'] = FUNCS.CEILING;
FUNCS.FLOOR = (a) => toMult(a, Math.floor);
FUNCS['FLOOR.MATH'] = FUNCS.FLOOR;
FUNCS.MROUND = (a) => toMult(a, (x) => Math.sign(x) * Math.round(Math.abs(x)));
FUNCS.CHOOSE = (a) => { const k = n1(a[0]); if (isErr(k)) return k; const i = Math.trunc(k); return i >= 1 && i < a.length ? a[i].ev() ?? 0 : err('#VALUE!'); };
FUNCS.SWITCH = (a) => {
  const v = a[0].ev(); if (isErr(v)) return v;
  let i = 1;
  for (; i + 1 < a.length; i += 2) { const c = a[i].ev(); if (isErr(c)) return c; if (c === v || (typeof c === 'string' && typeof v === 'string' && c.toLowerCase() === v.toLowerCase())) return a[i + 1].ev() ?? 0; }
  return i < a.length ? a[i].ev() ?? 0 : err('#N/A');
};
FUNCS.REPLACE = (a) => {
  const t = text(a[0].ev()), st = n1(a[1]), n = n1(a[2]), nw = text(a[3]?.ev() ?? ''); if (isErr(t)) return t; if (isErr(st)) return st; if (isErr(n)) return n; if (isErr(nw)) return nw;
  const cs = [...t]; cs.splice(Math.trunc(st) - 1, Math.trunc(n), nw); return cs.join('');
};
FUNCS.REPT = (a) => { const t = text(a[0].ev()), n = n1(a[1]); if (isErr(t)) return t; if (isErr(n)) return n; return t.repeat(Math.max(0, Math.trunc(n))); };
FUNCS.EXACT = (a) => { const x = text(a[0].ev()), y = text(a[1].ev()); if (isErr(x)) return x; if (isErr(y)) return y; return x === y; };
FUNCS.LOOKUP = (a) => {
  const key = a[0].ev(); if (isErr(key)) return key;
  const look = a[1].grid(); if (isErr(look)) return look;
  const vert = look.length >= (look[0]?.length ?? 0);
  const list = vert ? look.map((r) => r[0]) : look[0];
  let res: Grid2 | Err = look;
  if (a[2]) res = a[2].grid(); if (isErr(res)) return res;
  const ret = res.length > 1 || (res[0]?.length ?? 0) === 1 ? res.map((r) => r[0]) : res[0];
  let hit = -1;
  for (let i = 0; i < list.length; i++) { const x = list[i]; if (x === null) continue; if (compareValues(x, key, false) <= 0) hit = i; else break; }
  if (hit < 0) return err('#N/A');
  return a[2] ? ret[hit] ?? 0 : (vert ? look[hit][look[hit].length - 1] : look[look.length - 1][hit]) ?? 0;
};
FUNCS.SUBTOTAL = (a) => {
  const k = n1(a[0]); if (isErr(k)) return k;
  const f = ({ 1: 'AVERAGE', 2: 'COUNT', 3: 'COUNTA', 4: 'MAX', 5: 'MIN', 9: 'SUM' } as Record<number, string>)[Math.trunc(k) % 100];
  return f ? FUNCS[f](a.slice(1)) : err('#VALUE!');
};
FUNCS.TIME = (a) => { const h = n1(a[0]), m = n1(a[1]), sec = n1(a[2], 0); if (isErr(h)) return h; if (isErr(m)) return m; if (isErr(sec)) return sec; return ((h * 3600 + m * 60 + sec) / 86400) % 1; };
FUNCS.HOUR = (a) => { const x = n1(a[0]); if (isErr(x)) return x; return Math.floor(round((x % 1) * 24, 9)); };
FUNCS.MINUTE = (a) => { const x = n1(a[0]); if (isErr(x)) return x; return Math.round((x % 1) * 1440) % 60; };
FUNCS.WEEKNUM = (a) => { const n = dn(a[0]); if (isErr(n)) return n; const [y] = ymd(n); const jan1 = serialRaw(y, 1, 1); const w = dateOf(jan1).getUTCDay(); return Math.floor((n - jan1 + w) / 7) + 1; };

// ---------- 其他常用函數 ----------
FUNCS.XLOOKUP = (a) => {
  if (argc(a, 3, 6)) return err('#VALUE!');
  const key = a[0].ev(); if (isErr(key)) return key;
  const look = a[1].grid(); if (isErr(look)) return look;
  const ret = a[2].grid(); if (isErr(ret)) return ret;
  const vertical = look.length > 1 || (look[0]?.length ?? 0) === 1;
  const list = vertical ? look.map((r) => r[0]) : look[0];
  const i = lookupIdx(key, list, true);
  if (i < 0) return a[3] && !(a[3].node.k === 'lit' && a[3].node.v === null) ? a[3].ev() : err('#N/A');
  const v = vertical ? ret[i]?.[0] : ret[0]?.[i];
  return v === undefined ? err('#VALUE!') : v ?? 0;
};
FUNCS.SUBSTITUTE = (a) => {
  const t = text(a[0].ev()), o = text(a[1].ev()), n = text(a[2].ev()); if (isErr(t)) return t; if (isErr(o)) return o; if (isErr(n)) return n;
  if (!o) return t;
  if (a[3]) { const k = n1(a[3]); if (isErr(k)) return k; let idx = -1; for (let j = 0; j < k; j++) { idx = t.indexOf(o, idx + 1); if (idx < 0) return t; } return t.slice(0, idx) + n + t.slice(idx + o.length); }
  return t.split(o).join(n);
};
FUNCS.PROPER = (a) => { const s = text(a[0].ev()); return isErr(s) ? s : s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase()); };
const findIn = (a: Arg[], ci: boolean) => {
  const f = text(a[0].ev()), w = text(a[1].ev()), st = n1(a[2], 1); if (isErr(f)) return f; if (isErr(w)) return w; if (isErr(st)) return st;
  const chars = [...w], start = Math.trunc(st) - 1;
  if (start < 0 || start > chars.length) return err('#VALUE!');
  const hay = chars.slice(start).join(''), needle = f;
  const i = ci ? hay.toLowerCase().indexOf(needle.toLowerCase()) : hay.indexOf(needle);
  return i < 0 ? err('#VALUE!') : start + [...hay.slice(0, i)].length + 1;
};
FUNCS.FIND = (a) => findIn(a, false);
FUNCS.SEARCH = (a) => findIn(a, true);
FUNCS.ISNUMBER = (a) => typeof a[0].ev() === 'number';
FUNCS.ISTEXT = (a) => typeof a[0].ev() === 'string';
FUNCS.ISBLANK = (a) => { const v = a[0].ev(); return v === null; };
FUNCS.ISERROR = (a) => isErr(a[0].ev());
FUNCS.ISNA = (a) => { const v = a[0].ev(); return isErr(v) && v.code === '#N/A'; };
FUNCS.IFNA = (a) => { const v = a[0].ev(); return isErr(v) && v.code === '#N/A' ? a[1]?.ev() ?? 0 : v; };
const extremeIfs = (a: Arg[], pick: (xs: number[]) => number): Value => {
  if (a.length < 3 || a.length % 2 === 0) return err('#VALUE!');
  const s = a[0].grid(); if (isErr(s)) return s;
  const pairs: [Grid2, (v: Value) => boolean][] = [];
  for (let i = 1; i < a.length; i += 2) { const g = a[i].grid(); if (isErr(g)) return g; pairs.push([g, criteria(a[i + 1].ev())]); }
  const xs: number[] = [];
  s.forEach((row, i) => row.forEach((x, j) => { if (typeof x === 'number' && pairs.every(([g, t]) => t(g[i]?.[j] ?? null))) xs.push(x); }));
  return xs.length ? pick(xs) : 0;
};
FUNCS.MAXIFS = (a) => extremeIfs(a, (xs) => Math.max(...xs));
FUNCS.MINIFS = (a) => extremeIfs(a, (xs) => Math.min(...xs));
FUNCS.AVERAGEIFS = (a) => {
  if (a.length < 3 || a.length % 2 === 0) return err('#VALUE!');
  const s = a[0].grid(); if (isErr(s)) return s;
  const pairs: [Grid2, (v: Value) => boolean][] = [];
  for (let i = 1; i < a.length; i += 2) { const g = a[i].grid(); if (isErr(g)) return g; pairs.push([g, criteria(a[i + 1].ev())]); }
  const xs: number[] = [];
  s.forEach((row, i) => row.forEach((x, j) => { if (typeof x === 'number' && pairs.every(([g, t]) => t(g[i]?.[j] ?? null))) xs.push(x); }));
  return xs.length ? xs.reduce((p, q) => p + q, 0) / xs.length : err('#DIV/0!');
};
FUNCS.IFS = (a) => {
  if (a.length < 2 || a.length % 2) return err('#VALUE!');
  for (let i = 0; i < a.length; i += 2) { const c = bool(a[i].ev()); if (isErr(c)) return c; if (c) return a[i + 1].ev() ?? 0; }
  return err('#N/A');
};
FUNCS.TEXTJOIN = (a) => {
  const d = text(a[0].ev()), ig = bool(a[1].ev()); if (isErr(d)) return d; if (isErr(ig)) return ig;
  const parts: string[] = [];
  for (const { v } of flat(a.slice(2))) { if (isErr(v)) return v; const t = text(v) as string; if (ig && t === '') continue; parts.push(t); }
  return parts.join(d);
};
/** TEXT 只支援常見格式：yyyy/mm/dd、yyyy-mm-dd、mm/dd、0、0.0、#,##0、0%、0.0% */
FUNCS.TEXT = (a) => {
  const v = a[0].ev(); if (isErr(v)) return v;
  const f = text(a[1].ev()); if (isErr(f)) return f;
  const n = num(v); if (isErr(n)) return typeof v === 'string' ? v : n;
  if (/[yd]/i.test(f) || /^m+\/d+$/i.test(f)) {
    const [y, m, d] = ymd(Math.floor(n));
    return f.replace(/yyyy/i, String(y)).replace(/yy/i, String(y).slice(2)).replace(/mm/i, String(m).padStart(2, '0')).replace(/(?<![a-z])m(?![a-z])/i, String(m)).replace(/dd/i, String(d).padStart(2, '0')).replace(/(?<![a-z])d(?![a-z])/i, String(d));
  }
  const pct = f.endsWith('%');
  const dec = (/\.(0+)/.exec(f)?.[1].length) ?? 0;
  const x = round(pct ? n * 100 : n, dec);
  const body = f.includes(',') ? x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : x.toFixed(dec);
  return body + (pct ? '%' : '');
};

/** 一張工作表：存放每格輸入的原始內容，計算時快取結果 */
export class Sheet implements CellSource {
  cells = new Map<string, string>();
  private cache = new Map<string, Value>();
  private parsed = new Map<string, Node | SyntaxError>();
  private stack = new Set<string>();
  constructor(public cols: number, public rows: number, init?: Record<string, string>) { if (init) for (const [k, v] of Object.entries(init)) this.set(k, v); }

  raw(a: string) { return this.cells.get(a); }
  set(a: string, raw: string) { if (raw === '') this.cells.delete(a); else this.cells.set(a, raw); this.cache.clear(); }
  clone() { const s = new Sheet(this.cols, this.rows); s.cells = new Map(this.cells); return s; }
  inBounds(a: string) { const p = parseAddr(a); return !!p && p.c < this.cols && p.r < this.rows; }

  /** 公式解析錯誤時的說明（給介面顯示） */
  parseError(a: string): string | null { const raw = this.cells.get(a); if (!raw?.startsWith('=')) return null; const n = this.node(a, raw); return n instanceof SyntaxError ? n.message : null; }
  private node(a: string, raw: string) {
    let n = this.parsed.get(a + '\u0000' + raw);
    if (!n) { try { n = parse(raw.slice(1)); } catch (e) { n = e instanceof SyntaxError ? e : new SyntaxError('公式有誤'); } this.parsed.set(a + '\u0000' + raw, n); }
    return n;
  }

  value(a: string): Value {
    if (this.cache.has(a)) return this.cache.get(a)!;
    const raw = this.cells.get(a);
    let v: Value;
    if (raw === undefined) v = null;
    else if (!raw.startsWith('=') || raw.length === 1) v = literal(raw);
    else if (this.stack.has(a)) return err('#CIRC!');
    else {
      const n = this.node(a, raw);
      this.stack.add(a);
      try { v = n instanceof SyntaxError ? err('#NAME?') : this.single(this.evalNode(n)); }
      finally { this.stack.delete(a); }
      if (v === null) v = 0;
      if (typeof v === 'number' && !isFinite(v)) v = err('#NUM!');
    }
    this.cache.set(a, v);
    return v;
  }

  private grid(a: string, b: string): Grid2 | Err {
    const p = parseAddr(a), q = parseAddr(b);
    if (!p || !q) return err('#REF!');
    const out: Grid2 = [];
    for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) {
      const row: Value[] = [];
      for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) row.push(this.value(addr(c, r)));
      out.push(row);
    }
    return out;
  }
  /** 公式結果是範圍時（例如 =A1:A3），只取第一格 */
  private single(v: Value | Grid2): Value { return Array.isArray(v) ? (v[0]?.[0] ?? null) : v; }

  private evalNode(n: Node): Value | Grid2 {
    switch (n.k) {
      case 'lit': return n.v;
      case 'ref': { const a = n.a.replace(/\$/g, ''); return this.inBounds(a) ? this.value(a) : err('#REF!'); }
      case 'range': return this.grid(n.a.replace(/\$/g, ''), n.b.replace(/\$/g, ''));
      case 'pct': { const x = num(this.single(this.evalNode(n.x))); return isErr(x) ? x : x / 100; }
      case 'un': { const x = num(this.single(this.evalNode(n.x))); return isErr(x) ? x : n.op === '-' ? -x : x; }
      case 'bin': {
        const l = this.single(this.evalNode(n.l)), r = this.single(this.evalNode(n.r));
        if (isErr(l)) return l;
        if (isErr(r)) return r;
        if (n.op === '&') { const a = text(l), b = text(r); return isErr(a) ? a : isErr(b) ? b : a + b; }
        if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) {
          const c = compare(l, r);
          return n.op === '=' ? c === 0 : n.op === '<>' ? c !== 0 : n.op === '<' ? c < 0 : n.op === '>' ? c > 0 : n.op === '<=' ? c <= 0 : c >= 0;
        }
        const x = num(l), y = num(r);
        if (isErr(x)) return x;
        if (isErr(y)) return y;
        switch (n.op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/': return y === 0 ? err('#DIV/0!') : x / y;
          case '^': return x ** y;
        }
        return err('#VALUE!');
      }
      case 'call': {
        const f = FUNCS[n.fn];
        if (!f) return err('#NAME?');
        const args: Arg[] = n.args.map((node) => ({
          node,
          ev: () => this.single(this.evalNode(node)),
          grid: () => {
            if (node.k === 'range') return this.grid(node.a.replace(/\$/g, ''), node.b.replace(/\$/g, ''));
            if (node.k === 'ref') { const a = node.a.replace(/\$/g, ''); return this.inBounds(a) ? [[this.value(a)]] : err('#REF!'); }
            const v = this.single(this.evalNode(node));
            return isErr(v) ? v : [[v]];
          },
        }));
        return f(args);
      }
    }
  }
}

// ---------- 複製公式：相對參照跟著移動 ----------
/** 把公式從一格複製到相差 dc 欄、dr 列的另一格；超出工作表的參照變成 #REF! */
export function shiftFormula(raw: string, dc: number, dr: number): string {
  if (!raw.startsWith('=')) return raw;
  let toks: Tok[];
  try { toks = tokenize(raw.slice(1)); } catch { return raw; }
  if (!toks.some((t) => t.t === 'ref')) return raw;
  // 依原字串逐段替換參照，保留使用者的空白與寫法
  let out = '';
  let i = 1;
  const src = raw;
  while (i < src.length) {
    const rest = src.slice(i);
    if (rest[0] === '"') { const m = /^"(?:[^"]|"")*"?/.exec(rest)!; out += m[0]; i += m[0].length; continue; }
    const prev = src[i - 1];
    const ref = /^[A-Za-z0-9_$]/.test(prev) && i > 1 ? null : REF.exec(rest);
    const after = ref ? rest[ref[0].length] : '';
    if (ref && !/^[A-Za-z0-9_(]/.test(after ?? '')) {
      out += ref[0].split(':').map((part) => {
        const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(part)!;
        const c = m[1] ? colIndex(m[2]) : colIndex(m[2]) + dc;
        const r = m[3] ? Number(m[4]) - 1 : Number(m[4]) - 1 + dr;
        if (c < 0 || r < 0) return '#REF!';
        return `${m[1]}${colName(c)}${m[3]}${r + 1}`;
      }).join(':');
      i += ref[0].length;
      continue;
    }
    out += rest[0]; i++;
  }
  return '=' + out.replace(/#REF!:[^,)\s]*|[^,(\s]*:#REF!/g, '#REF!');
}

// ---------- 顯示格式 ----------
export type Fmt = 'general' | 'int' | 'dec1' | 'dec2' | 'pct' | 'pct1' | 'money' | 'date' | 'time';
export function display(v: Value, fmt: Fmt = 'general'): string {
  if (v === null) return '';
  if (isErr(v)) return v.code === '#CIRC!' ? '循環參照' : v.code;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'string') return v;
  const g = (d: number) => round(v, d).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  switch (fmt) {
    case 'int': return g(0);
    case 'money': return v < 0 ? `-$${g(0).slice(1)}` : `$${g(0)}`;
    case 'dec1': return g(1);
    case 'dec2': return g(2);
    case 'pct': return `${round(v * 100, 0)}%`;
    case 'pct1': return `${round(v * 100, 1).toFixed(1)}%`;
    case 'date': return v >= 1 && v < 2958466 ? fmtDate(v) : '#####';
    case 'time': { if (v < 0) return '#####'; const m = Math.round((v % 1) * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
    default: return fmtGeneral(v);
  }
}

/** 公式裡用到的函數名稱 */
export const functionsIn = (raw: string): string[] => { try { return tokenize(raw.slice(1)).filter((t) => t.t === 'fn').map((t) => String(t.v)); } catch { return []; } };

/** 儲存格格式對話框的選項（和 Excel「數值」分類對應） */
export const FMT_LABEL: Record<Fmt, string> = {
  general: '通用格式',
  int: '數值（千分位、0 位小數）',
  dec1: '數值（千分位、1 位小數）',
  dec2: '數值（千分位、2 位小數）',
  money: '貨幣（$、0 位小數）',
  pct: '百分比（0 位小數）',
  pct1: '百分比（1 位小數）',
  date: '日期（2026/12/08）',
  time: '時間（08:30）',
};

// ---------- 排序 ----------
export interface SortKey { c: number; desc: boolean }
const textCmp = new Intl.Collator('zh-Hant-TW', { numeric: true });
/** Excel 的排序規則：數字 < 文字 < 邏輯值；空白不論遞增遞減都排在最後 */
export function compareValues(x: Value, y: Value, desc: boolean): number {
  const blank = (v: Value) => v === null || v === '';
  if (blank(x) || blank(y)) return blank(x) === blank(y) ? 0 : blank(x) ? 1 : -1;
  const rank = (v: Value) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : 3);
  let d = rank(x) - rank(y);
  if (!d) {
    if (typeof x === 'number' && typeof y === 'number') d = x - y;
    else if (typeof x === 'string' && typeof y === 'string') d = textCmp.compare(x, y);
    else if (typeof x === 'boolean' && typeof y === 'boolean') d = Number(x) - Number(y);
  }
  return desc ? -d : d;
}
/** 範圍內各列（r1..r2）依 keys 排序後的新順序：回傳排序後每個位置原本是第幾列 */
export function sortOrder(sheet: Sheet, r1: number, r2: number, keys: SortKey[]): number[] {
  const rowsIdx = Array.from({ length: r2 - r1 + 1 }, (_, i) => r1 + i);
  return rowsIdx.sort((a, b) => {
    for (const k of keys) { const d = compareValues(sheet.value(addr(k.c, a)), sheet.value(addr(k.c, b)), k.desc); if (d) return d; }
    return a - b;
  });
}
/** 排序一個範圍（r1..r2 是要排序的列，不含標題）：回傳要寫入的內容；公式的相對參照跟著列移動（和 Excel 一樣） */
export function sortChanges(sheet: Sheet, g: { c1: number; c2: number; r1: number; r2: number }, keys: SortKey[]): [string, string][] {
  const order = sortOrder(sheet, g.r1, g.r2, keys);
  const ch: [string, string][] = [];
  order.forEach((src, i) => {
    const to = g.r1 + i;
    for (let c = g.c1; c <= g.c2; c++) { const raw = sheet.raw(addr(c, src)) ?? ''; ch.push([addr(c, to), raw.startsWith('=') ? shiftFormula(raw, 0, to - src) : raw]); }
  });
  return ch;
}
