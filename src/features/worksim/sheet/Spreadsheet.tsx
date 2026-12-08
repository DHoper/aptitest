import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { IconCheck } from '@tabler/icons-react';
import { addr, colName, display, FMT_LABEL, isErr, shiftFormula, sortChanges, type Fmt, type Sheet, type SortKey } from './engine';

/* =====================================================================
 * 試算表介面。操作方式照 Excel：
 *   點選或方向鍵移動，Shift 擴大選取；直接打字開始輸入，Enter 往下、Tab 往右，Esc 取消
 *   F2 或連點兩下編輯原有內容；上方公式列也可以編輯
 *   輸入公式時點其他儲存格（或拖曳範圍）會插入參照，F4 切換絕對參照
 *   Ctrl+C／X／V 複製剪下貼上（公式的相對參照會跟著移動），Ctrl+D 向下填滿、Ctrl+R 向右填滿
 *   拖曳選取框右下角的填滿控點複製公式；Delete 清除；Ctrl+Z／Ctrl+Y 復原、重做
 *   工具列：數值格式（Ctrl+1）、遞增／遞減排序、自訂排序（可設第二層）
 * 不依賴網站其他部分，可以單獨搬去別的專案。
 * ===================================================================== */

export type Mark = 'ok' | 'bad';
export interface SpreadsheetProps {
  sheet: Sheet;
  /** 每次內容改變時遞增，讓畫面重新計算 */
  rev: number;
  onChange: () => void;
  /** 欄寬（像素） */
  widths: number[];
  /** 題目給的資料：不能修改 */
  locked?: Set<string>;
  /** 作答區：淡黃色底 */
  answer?: Set<string>;
  fmt?: Record<string, Fmt>;
  /** 有提供時才能設定數值格式（題目給的資料也可以設定格式） */
  onFormat?: (cells: string[], f: Fmt) => void;
  /** 粗體（標題列） */
  bold?: Set<string>;
  marks?: Record<string, Mark>;
  readOnly?: boolean;
}

type Pos = { c: number; r: number };
const ROW_H = 28;
const HEAD_W = 44;
const HEAD_H = 26;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** 游標前面是這些符號時，點儲存格是插入參照而不是結束輸入 */
const canPoint = (text: string, caret: number) => text.startsWith('=') && /[=(,+\-*/^&<>:]\s*$/.test(text.slice(0, caret));

interface Edit { text: string; from: 'cell' | 'bar'; caret: number; point?: { start: number; end: number; anchor: Pos } }
interface Clip { cells: string[][]; origin: Pos; tsv: string }

export function Spreadsheet({ sheet, rev, onChange, widths, locked, answer, fmt = {}, onFormat, bold, marks, readOnly }: SpreadsheetProps) {
  const cols = sheet.cols, rows = sheet.rows;
  const [act, setAct] = useState<Pos>({ c: 0, r: 0 });
  const [anc, setAnc] = useState<Pos>({ c: 0, r: 0 });
  const [edit, setEdit] = useState<Edit | null>(null);
  const [fill, setFill] = useState<Pos | null>(null);
  const [notice, setNotice] = useState('');
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [fnOpen, setFnOpen] = useState(false);
  const [dlg, setDlg] = useState<null | 'format' | 'sort'>(null);
  const sink = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<'select' | 'point' | 'fill' | null>(null);
  const undo = useRef<[string, string, string][][]>([]);
  const redo = useRef<[string, string, string][][]>([]);
  const clip = useRef<Clip | null>(null);

  const left = useMemo(() => widths.reduce<number[]>((a, w, i) => (a.push((a[i - 1] ?? 0) + (i ? widths[i - 1] : 0)), a), []), [widths]);
  const sel = { c1: Math.min(act.c, anc.c), c2: Math.max(act.c, anc.c), r1: Math.min(act.r, anc.r), r2: Math.max(act.r, anc.r) };
  const rawOf = (a: string) => sheet.raw(a) ?? '';
  const flash = (t: string) => { setNotice(t); window.setTimeout(() => setNotice((n) => (n === t ? '' : n)), 2600); };

  /** 寫入多格（一次復原） */
  const apply = useCallback((changes: [string, string][]) => {
    const real: [string, string, string][] = [];
    let blocked = false;
    for (const [a, raw] of changes) {
      if (locked?.has(a)) { blocked = true; continue; }
      const before = rawOf(a);
      if (before !== raw) real.push([a, before, raw]);
    }
    if (blocked) flash('題目給的資料不能修改，請在淡黃色的作答區作答');
    if (!real.length) return;
    for (const [a, , after] of real) sheet.set(a, after);
    undo.current.push(real); redo.current = [];
    onChange();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, locked, onChange]);

  const focusSink = () => window.setTimeout(() => sink.current?.focus({ preventScroll: true }), 0);
  const moveTo = (p: Pos, extend = false) => {
    const q = { c: clamp(p.c, 0, cols - 1), r: clamp(p.r, 0, rows - 1) };
    setAct(q); if (!extend) setAnc(q);
    // 讓目前的格子出現在畫面內
    const el = scroller.current;
    if (el) {
      const x = HEAD_W + left[q.c], y = HEAD_H + q.r * ROW_H;
      if (x < el.scrollLeft + HEAD_W) el.scrollLeft = x - HEAD_W;
      else if (x + widths[q.c] > el.scrollLeft + el.clientWidth) el.scrollLeft = x + widths[q.c] - el.clientWidth;
      if (y < el.scrollTop + HEAD_H) el.scrollTop = y - HEAD_H;
      else if (y + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW_H - el.clientHeight;
    }
  };

  const commit = (dir: Pos | null) => {
    if (!edit) return;
    apply([[addr(act.c, act.r), edit.text.trim() === '' ? '' : edit.text]]);
    setEdit(null);
    if (dir) moveTo({ c: act.c + dir.c, r: act.r + dir.r });
    focusSink();
  };
  const cancel = () => { setEdit(null); focusSink(); };
  const startEdit = (text: string, from: 'cell' | 'bar' = 'cell') => {
    if (readOnly) return;
    if (locked?.has(addr(act.c, act.r))) { flash('題目給的資料不能修改，請在淡黃色的作答區作答'); return; }
    setAnc(act);
    setEdit({ text, from, caret: text.length });
  };

  // ---------- 複製、貼上、填滿 ----------
  const block = (): string[][] => { const out: string[][] = []; for (let r = sel.r1; r <= sel.r2; r++) { const row: string[] = []; for (let c = sel.c1; c <= sel.c2; c++) row.push(rawOf(addr(c, r))); out.push(row); } return out; };
  const doCopy = (cut: boolean) => {
    const cells = block();
    const tsv = cells.map((r) => r.join('\t')).join('\n');
    clip.current = { cells, origin: { c: sel.c1, r: sel.r1 }, tsv };
    if (cut && !readOnly) { const ch: [string, string][] = []; for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) ch.push([addr(c, r), '']); apply(ch); }
    return tsv;
  };
  const doPaste = (text: string | null) => {
    if (readOnly) return;
    const own = clip.current && (text === null || text.replace(/\r/g, '').trimEnd() === clip.current.tsv.trimEnd()) ? clip.current : null;
    const cells = own ? own.cells : (text ?? '').replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    const h = cells.length, w = cells[0]?.length ?? 0;
    if (!h || !w) return;
    // 選取範圍是來源大小的整數倍時重複貼滿（Excel 的行為），否則從左上角貼一份
    const selH = sel.r2 - sel.r1 + 1, selW = sel.c2 - sel.c1 + 1;
    const H = selH % h === 0 ? selH : h, W = selW % w === 0 ? selW : w;
    const ch: [string, string][] = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const tr = sel.r1 + r, tc = sel.c1 + c;
      if (tr >= rows || tc >= cols) continue;
      const src = cells[r % h][c % w];
      ch.push([addr(tc, tr), own ? shiftFormula(src, tc - (own.origin.c + (c % w)), tr - (own.origin.r + (r % h))) : src]);
    }
    apply(ch);
    setAct({ c: sel.c1, r: sel.r1 }); setAnc({ c: Math.min(cols - 1, sel.c1 + W - 1), r: Math.min(rows - 1, sel.r1 + H - 1) });
  };
  /** 用選取範圍的第一列（或第一欄）往下（往右）填滿 */
  const fillFrom = (src: { c1: number; c2: number; r1: number; r2: number }, to: { c1: number; c2: number; r1: number; r2: number }) => {
    const ch: [string, string][] = [];
    const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
    for (let r = to.r1; r <= to.r2; r++) for (let c = to.c1; c <= to.c2; c++) {
      if (r >= src.r1 && r <= src.r2 && c >= src.c1 && c <= src.c2) continue;
      const sr = src.r1 + ((((r - src.r1) % h) + h) % h), sc = src.c1 + ((((c - src.c1) % w) + w) % w);
      ch.push([addr(c, r), shiftFormula(rawOf(addr(sc, sr)), c - sc, r - sr)]);
    }
    apply(ch);
  };

  /** 右鍵選單的貼上：先用網頁內複製的內容，沒有的話讀系統剪貼簿 */
  const pasteFromMenu = async () => {
    if (clip.current) { doPaste(null); return; }
    try { const t = await navigator.clipboard.readText(); if (t) doPaste(t); } catch { flash('瀏覽器不允許讀取剪貼簿，請改用 Ctrl+V'); }
  };
  const copyFromMenu = (cut: boolean) => { const t = doCopy(cut); navigator.clipboard?.writeText(t).catch(() => {}); };
  const clearSel = () => { const ch: [string, string][] = []; for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) if (!locked?.has(addr(c, r))) ch.push([addr(c, r), '']); apply(ch); };
  /** 函數清單：插入「=函數(」開始輸入 */
  const insertFn = (name: string) => {
    setFnOpen(false);
    if (readOnly) return;
    if (locked?.has(addr(act.c, act.r))) { flash('題目給的資料不能修改，請在淡黃色的作答區作答'); return; }
    const cur = edit?.text ?? '';
    const text = cur.startsWith('=') ? `${cur}${name}(` : `=${name}(`;
    setAnc(act);
    setEdit({ text, from: 'cell', caret: text.length });
    window.setTimeout(() => { sink.current?.focus(); sink.current?.setSelectionRange(text.length, text.length); }, 0);
  };

  // ---------- 格式、排序 ----------
  const selCells = () => { const out: string[] = []; for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) out.push(addr(c, r)); return out; };
  const setFormat = (f: Fmt) => { if (readOnly || !onFormat) return; onFormat(selCells(), f); };
  const filledAt = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && !!sheet.raw(addr(c, r));
  /** 從目前格往外擴到相連的資料區（Excel 的「目前區域」） */
  const currentRegion = (p: Pos) => {
    let c1 = p.c, c2 = p.c, r1 = p.r, r2 = p.r, grew = true;
    while (grew) {
      grew = false;
      const any = (cs: number[], rs: number[]) => cs.some((c) => rs.some((r) => filledAt(c, r)));
      const span = (a: number, b: number) => Array.from({ length: b - a + 3 }, (_, i) => a - 1 + i);
      if (r1 > 0 && any(span(c1, c2), [r1 - 1])) { r1--; grew = true; }
      if (r2 < rows - 1 && any(span(c1, c2), [r2 + 1])) { r2++; grew = true; }
      if (c1 > 0 && any([c1 - 1], span(r1, r2))) { c1--; grew = true; }
      if (c2 < cols - 1 && any([c2 + 1], span(r1, r2))) { c2++; grew = true; }
    }
    return { c1, c2, r1, r2 };
  };
  /** 第一列都是粗體（標題）就當作有標題列 */
  const hasHeader = (g: { c1: number; c2: number; r1: number }) => { let n = 0; for (let c = g.c1; c <= g.c2; c++) { const a = addr(c, g.r1); if (sheet.raw(a)) { if (!bold?.has(a)) return false; n++; } } return n > 0; };
  /** 排序時要用的範圍：選了多格就用選取範圍，只選一格就擴到整個資料區 */
  const sortTarget = () => {
    if (sel.c1 !== sel.c2 || sel.r1 !== sel.r2) return { ...sel };
    const g = currentRegion(act);
    // 表格上方緊貼的大標題（整列只有一格有字）不算在表格裡
    while (g.r1 < act.r && g.c2 > g.c1) { let n = 0; for (let c = g.c1; c <= g.c2; c++) if (filledAt(c, g.r1)) n++; if (n > 1) break; g.r1++; }
    return g;
  };
  const doSort = (g: { c1: number; c2: number; r1: number; r2: number }, header: boolean, keys: SortKey[]) => {
    if (readOnly) return;
    const r1 = g.r1 + (header ? 1 : 0);
    if (r1 >= g.r2) return;
    for (let r = r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) if (locked?.has(addr(c, r))) { flash('範圍內有不能修改的題目資料，不能排序'); return; }
    apply(sortChanges(sheet, { ...g, r1 }, keys));
    setAnc({ c: g.c1, r: g.r1 }); setAct({ c: g.c2, r: g.r2 });
    // 只選一欄、旁邊還有資料時提醒（Excel 會問要不要擴充選取範圍）
    const wide = currentRegion({ c: g.c1, r: g.r1 });
    if (wide.c1 < g.c1 || wide.c2 > g.c2) flash('只排序了選取的欄，旁邊欄位的資料沒有跟著移動；如果不對請按 Ctrl+Z 復原');
  };
  const quickSort = (desc: boolean) => { const g = sortTarget(); doSort(g, hasHeader(g), [{ c: act.c, desc }]); };

  // ---------- 鍵盤 ----------
  const onKey = (e: KeyboardEvent<HTMLInputElement>, from: 'cell' | 'bar') => {
    if (e.nativeEvent.isComposing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (edit) {
      if (k === 'Enter') { e.preventDefault(); commit({ c: 0, r: e.shiftKey ? -1 : 1 }); }
      else if (k === 'Tab') { e.preventDefault(); commit({ c: e.shiftKey ? -1 : 1, r: 0 }); }
      else if (k === 'Escape') { e.preventDefault(); cancel(); }
      else if (k === 'F4') { e.preventDefault(); toggleAbs(e.currentTarget); }
      return;
    }
    if (from === 'bar') return;
    const arrows: Record<string, Pos> = { ArrowUp: { c: 0, r: -1 }, ArrowDown: { c: 0, r: 1 }, ArrowLeft: { c: -1, r: 0 }, ArrowRight: { c: 1, r: 0 } };
    if (k in arrows) {
      e.preventDefault();
      const d = arrows[k];
      if (ctrl) { moveTo({ c: d.c ? (d.c > 0 ? cols - 1 : 0) : act.c, r: d.r ? (d.r > 0 ? lastFilled(act.c) : 0) : act.r }, e.shiftKey); return; }
      moveTo({ c: act.c + d.c, r: act.r + d.r }, e.shiftKey);
      return;
    }
    if (k === 'Enter') { e.preventDefault(); moveTo({ c: act.c, r: act.r + (e.shiftKey ? -1 : 1) }); return; }
    if (k === 'Tab') { e.preventDefault(); moveTo({ c: act.c + (e.shiftKey ? -1 : 1), r: act.r }); return; }
    if (k === 'F2') { e.preventDefault(); startEdit(rawOf(addr(act.c, act.r))); return; }
    if (k === 'Delete' || k === 'Backspace') {
      e.preventDefault();
      if (readOnly) return;
      const ch: [string, string][] = [];
      for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) if (!locked?.has(addr(c, r))) ch.push([addr(c, r), '']);
      apply(ch);
      return;
    }
    if (ctrl && (k === 'z' || k === 'Z') && !e.shiftKey) { e.preventDefault(); history(undo.current, redo.current, 1); return; }
    if (ctrl && (k === 'y' || k === 'Y' || ((k === 'z' || k === 'Z') && e.shiftKey))) { e.preventDefault(); history(redo.current, undo.current, 2); return; }
    if (ctrl && (k === 'd' || k === 'D')) { e.preventDefault(); if (!readOnly && sel.r2 > sel.r1) fillFrom({ ...sel, r2: sel.r1 }, sel); return; }
    if (ctrl && (k === 'r' || k === 'R')) { e.preventDefault(); if (!readOnly && sel.c2 > sel.c1) fillFrom({ ...sel, c2: sel.c1 }, sel); return; }
    if (ctrl && k === '1') { e.preventDefault(); if (onFormat && !readOnly) setDlg('format'); return; }
    if (ctrl && (k === 'a' || k === 'A')) { e.preventDefault(); setAnc({ c: 0, r: 0 }); setAct({ c: cols - 1, r: rows - 1 }); return; }
  };
  const lastFilled = (c: number) => { let last = 0; for (let r = 0; r < rows; r++) if (sheet.raw(addr(c, r))) last = r; return last; };
  const history = (from: [string, string, string][][], to: [string, string, string][][], dir: 1 | 2) => {
    const step = from.pop();
    if (!step) return;
    for (const ch of step) sheet.set(ch[0], ch[dir]);
    to.push(step);
    onChange();
    const p = /^([A-Z]+)(\d+)$/.exec(step[0][0]);
    if (p) moveTo({ c: [...p[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, r: Number(p[2]) - 1 });
  };
  /** F4：游標所在的參照依序切換 A1 → $A$1 → A$1 → $A1 */
  const toggleAbs = (input: HTMLInputElement) => {
    if (!edit) return;
    const t = edit.text, pos = input.selectionStart ?? t.length;
    const re = /\$?[A-Za-z]{1,3}\$?\d+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      if (pos >= m.index && pos <= m.index + m[0].length) {
        const p = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(m[0])!;
        const next = !p[1] && !p[3] ? `$${p[2]}$${p[4]}` : p[1] && p[3] ? `${p[2]}$${p[4]}` : !p[1] && p[3] ? `$${p[2]}${p[4]}` : `${p[2]}${p[4]}`;
        const text = t.slice(0, m.index) + next + t.slice(m.index + m[0].length);
        const caret = m.index + next.length;
        setEdit({ ...edit, text, caret, point: undefined });
        window.setTimeout(() => input.setSelectionRange(caret, caret), 0);
        return;
      }
    }
  };

  // ---------- 滑鼠 ----------
  const cellAt = (e: MouseEvent): Pos | null => {
    const el = scroller.current;
    if (!el) return null;
    const box = el.getBoundingClientRect();
    const x = e.clientX - box.left + el.scrollLeft - HEAD_W, y = e.clientY - box.top + el.scrollTop - HEAD_H;
    if (x < 0 || y < 0) return null;
    let c = left.findIndex((l, i) => x >= l && x < l + widths[i]);
    if (c < 0) c = cols - 1;
    return { c, r: clamp(Math.floor(y / ROW_H), 0, rows - 1) };
  };
  const refText = (a: Pos, b: Pos) => (a.c === b.c && a.r === b.r ? addr(a.c, a.r) : `${addr(Math.min(a.c, b.c), Math.min(a.r, b.r))}:${addr(Math.max(a.c, b.c), Math.max(a.r, b.r))}`);
  const insertRef = (anchor: Pos, to: Pos) => {
    if (!edit) return;
    const input = edit.from === 'bar' ? bar.current : sink.current;
    const ref = refText(anchor, to);
    const start = edit.point ? edit.point.start : (input?.selectionStart ?? edit.caret);
    const end = edit.point ? edit.point.end : (input?.selectionEnd ?? edit.caret);
    const text = edit.text.slice(0, start) + ref + edit.text.slice(end);
    setEdit({ ...edit, text, caret: start + ref.length, point: { start, end: start + ref.length, anchor } });
    window.setTimeout(() => { input?.focus(); input?.setSelectionRange(start + ref.length, start + ref.length); }, 0);
  };
  const onDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    const p = cellAt(e);
    if (!p) return;
    if (edit) {
      const input = edit.from === 'bar' ? bar.current : sink.current;
      const caret = edit.point ? edit.point.start : (input?.selectionStart ?? edit.caret);
      if (edit.point || canPoint(edit.text, caret)) { e.preventDefault(); drag.current = 'point'; insertRef(p, p); return; }
      commit(null);
    }
    e.preventDefault();
    drag.current = 'select';
    moveTo(p, e.shiftKey);
    focusSink();
  };
  const onMove = (e: MouseEvent) => {
    if (!drag.current) return;
    const p = cellAt(e);
    if (!p) return;
    if (drag.current === 'select') moveTo(p, true);
    else if (drag.current === 'point' && edit?.point) insertRef(edit.point.anchor, p);
    else if (drag.current === 'fill') {
      // 往下或往右，取拖得比較遠的方向
      const dr = p.r - sel.r2, dc = p.c - sel.c2;
      setFill(dr >= dc ? { c: sel.c2, r: Math.max(sel.r2, p.r) } : { c: Math.max(sel.c2, p.c), r: sel.r2 });
    }
  };
  useEffect(() => {
    const up = () => {
      if (drag.current === 'fill' && fill) {
        const to = { c1: sel.c1, c2: Math.max(sel.c2, fill.c), r1: sel.r1, r2: Math.max(sel.r2, fill.r) };
        if (to.c2 !== sel.c2 || to.r2 !== sel.r2) { fillFrom(sel, to); setAnc({ c: to.c1, r: to.r1 }); setAct({ c: to.c2, r: to.r2 }); }
        setFill(null);
        focusSink();
      }
      if (drag.current === 'point' && edit?.point) setEdit({ ...edit, point: { ...edit.point } });
      drag.current = null;
    };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  });
  useEffect(() => { focusSink(); }, []);

  // ---------- 畫面 ----------
  const activeAddr = addr(act.c, act.r);
  const nameBox = sel.c1 === sel.c2 && sel.r1 === sel.r2 ? activeAddr : `${addr(sel.c1, sel.r1)}:${addr(sel.c2, sel.r2)}`;
  const barText = edit ? edit.text : rawOf(activeAddr);
  const parseErr = !edit ? sheet.parseError(activeAddr) : null;
  const totalW = HEAD_W + widths.reduce((a, b) => a + b, 0);
  const rect = (c1: number, r1: number, c2: number, r2: number) => ({ left: HEAD_W + left[c1], top: HEAD_H + r1 * ROW_H, width: left[c2] + widths[c2] - left[c1], height: (r2 - r1 + 1) * ROW_H });
  const fillRect = fill ? rect(sel.c1, sel.r1, Math.max(sel.c2, fill.c), Math.max(sel.r2, fill.r)) : null;
  void rev;

  return (
    <div className="xl-wrap">
      <div className="xl-bar">
        <span className="xl-name" aria-label="目前位置">{nameBox}</span>
        <div className="relative self-stretch">
          <button type="button" className="xl-fx" onMouseDown={(e) => e.preventDefault()} onClick={() => setFnOpen((o) => !o)} title="插入函數" aria-expanded={fnOpen}>fx</button>
          {fnOpen && (
            <div className="xl-fnlist" role="menu">
              <p className="px-3 pt-2 pb-1 text-xs text-muted">點選函數開始輸入公式</p>
              {FN_HELP.map(([n, syn, d]) => (
                <button key={n} type="button" role="menuitem" className="xl-fnitem" onMouseDown={(e) => e.preventDefault()} onClick={() => insertFn(n)}>
                  <code className="font-semibold">{syn}</code><span className="text-xs text-muted">{d}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <input
          ref={bar}
          className="xl-formula"
          value={barText}
          readOnly={readOnly || locked?.has(activeAddr)}
          aria-label="公式列"
          spellCheck={false}
          onFocus={() => { if (!edit && !readOnly && !locked?.has(activeAddr)) setEdit({ text: rawOf(activeAddr), from: 'bar', caret: rawOf(activeAddr).length }); }}
          onChange={(e) => setEdit({ text: e.target.value, from: 'bar', caret: e.target.selectionStart ?? e.target.value.length })}
          onSelect={(e) => { const t = e.currentTarget; if (edit && !drag.current) setEdit((x) => (x ? { ...x, caret: t.selectionStart ?? x.caret, point: undefined } : x)); }}
          onKeyDown={(e) => onKey(e, 'bar')}
          onBlur={() => { if (edit?.from === 'bar' && !drag.current) commit(null); }}
        />
      </div>
      {!readOnly && (
        <div className="xl-tools">
          {onFormat && (
            <label className="xl-tool">
              <span className="text-muted">數值格式</span>
              <select className="xl-select" value={fmt[activeAddr] ?? 'general'} onChange={(e) => { setFormat(e.target.value as Fmt); focusSink(); }} aria-label="數值格式">
                {(Object.keys(FMT_LABEL) as Fmt[]).map((f) => <option key={f} value={f}>{FMT_LABEL[f]}</option>)}
              </select>
            </label>
          )}
          <span className="xl-sep" />
          <button type="button" className="xl-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => { quickSort(false); focusSink(); }} title="依目前這一欄由小到大排序">遞增排序 ↑</button>
          <button type="button" className="xl-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => { quickSort(true); focusSink(); }} title="依目前這一欄由大到小排序">遞減排序 ↓</button>
          <button type="button" className="xl-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => setDlg('sort')} title="設定排序範圍與多層排序">自訂排序…</button>
        </div>
      )}
      <div ref={scroller} className="xl-scroll" onMouseDown={onDown} onMouseMove={onMove} onDoubleClick={() => !edit && startEdit(rawOf(activeAddr))}
        onContextMenu={(e) => {
          e.preventDefault();
          if (edit) commit(null);
          const p = cellAt(e);
          if (p && (p.c < sel.c1 || p.c > sel.c2 || p.r < sel.r1 || p.r > sel.r2)) moveTo(p);
          setMenu({ x: e.clientX, y: e.clientY });
        }}>
        <div className="xl-canvas" style={{ width: totalW, height: HEAD_H + rows * ROW_H }}>
          {/* 欄標題 */}
          <div className="xl-colheads" style={{ height: HEAD_H, width: totalW }}>
            <div className="xl-corner" style={{ width: HEAD_W }} />
            {widths.map((w, c) => <div key={c} className={`xl-head ${c >= sel.c1 && c <= sel.c2 ? 'on' : ''}`} style={{ width: w }}>{colName(c)}</div>)}
          </div>
          {/* 列 */}
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className="xl-row" style={{ top: HEAD_H + r * ROW_H, height: ROW_H }}>
              <div className={`xl-rowhead ${r >= sel.r1 && r <= sel.r2 ? 'on' : ''}`} style={{ width: HEAD_W }}>{r + 1}</div>
              {widths.map((w, c) => {
                const a = addr(c, r);
                const v = sheet.value(a);
                const isNum = typeof v === 'number';
                const cls = [
                  'xl-cell',
                  isNum ? 'num' : isErr(v) ? 'err' : '',
                  answer?.has(a) ? 'ans' : '',
                  locked?.has(a) ? 'lock' : '',
                  bold?.has(a) ? 'bold' : '',
                  marks?.[a] ?? '',
                ].join(' ');
                // 文字比格子寬、右邊又是空格時，像 Excel 一樣延伸顯示到右邊
                let span = w;
                if (typeof v === 'string') for (let k = c + 1; k < cols && !sheet.raw(addr(k, r)) && !answer?.has(addr(k, r)); k++) span += widths[k];
                return (
                  <div key={c} className={`${cls} ${span > w ? 'spill' : ''}`} style={{ width: w }}>
                    {span > w ? <span style={{ width: span - 12 }}>{display(v, fmt[a])}</span> : display(v, fmt[a])}
                  </div>
                );
              })}
            </div>
          ))}
          {/* 選取範圍與目前格 */}
          <div className="xl-sel" style={rect(sel.c1, sel.r1, sel.c2, sel.r2)} />
          <div className="xl-act" style={rect(act.c, act.r, act.c, act.r)} />
          {fillRect && <div className="xl-fillrect" style={fillRect} />}
          {edit?.point && (() => { const m = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(edit.text.slice(edit.point.start, edit.point.end)); if (!m) return null; const ci = (s: string) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1; const c1 = ci(m[1]), r1 = Number(m[2]) - 1, c2 = m[3] ? ci(m[3]) : c1, r2 = m[4] ? Number(m[4]) - 1 : r1; return <div className="xl-point" style={rect(Math.min(c1, c2), Math.min(r1, r2), Math.max(c1, c2), Math.max(r1, r2))} />; })()}
          {!readOnly && !edit && (
            <div className="xl-handle" style={{ left: HEAD_W + left[sel.c2] + widths[sel.c2] - 4, top: HEAD_H + (sel.r2 + 1) * ROW_H - 4 }}
              onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); drag.current = 'fill'; setFill({ c: sel.c2, r: sel.r2 }); }} title="拖曳複製到相鄰的儲存格" />
          )}
          {/* 輸入框：沒在編輯時是隱形的鍵盤接收器（中文輸入法也能直接開始打字），編輯時就是儲存格的輸入框 */}
          <input
            ref={sink}
            className={`xl-editor ${edit ? 'on' : ''}`}
            style={{ ...rect(act.c, act.r, act.c, act.r), minWidth: widths[act.c] }}
            value={edit ? edit.text : ''}
            spellCheck={false}
            aria-label={`儲存格 ${activeAddr}`}
            onChange={(e) => {
              const t = e.target.value;
              if (!edit) { if (readOnly || locked?.has(activeAddr)) { e.target.value = ''; flash('題目給的資料不能修改，請在淡黃色的作答區作答'); return; } setAnc(act); }
              setEdit({ text: t, from: 'cell', caret: e.target.selectionStart ?? t.length });
            }}
            onSelect={(e) => { const t = e.currentTarget; if (edit && !drag.current) setEdit((x) => (x ? { ...x, caret: t.selectionStart ?? x.caret, point: undefined } : x)); }}
            onKeyDown={(e) => onKey(e, 'cell')}
            onCopy={(e: ClipboardEvent) => { if (edit) return; e.preventDefault(); e.clipboardData.setData('text/plain', doCopy(false)); }}
            onCut={(e: ClipboardEvent) => { if (edit) return; e.preventDefault(); e.clipboardData.setData('text/plain', doCopy(true)); }}
            onPaste={(e: ClipboardEvent) => { if (edit) return; e.preventDefault(); doPaste(e.clipboardData.getData('text/plain') || null); }}
          />
        </div>
      </div>
      {(menu || fnOpen) && <div className="fixed inset-0 z-40" onMouseDown={() => { setMenu(null); setFnOpen(false); focusSink(); }} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />}
      {menu && (
        <div className="xl-menu" style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.min(menu.y, window.innerHeight - 300) }} role="menu">
          {([
            ['剪下', 'Ctrl+X', () => copyFromMenu(true), readOnly],
            ['複製', 'Ctrl+C', () => copyFromMenu(false), false],
            ['貼上', 'Ctrl+V', () => { void pasteFromMenu(); }, readOnly],
            null,
            ['向下填滿', 'Ctrl+D', () => fillFrom({ ...sel, r2: sel.r1 }, sel), readOnly || sel.r2 === sel.r1],
            ['向右填滿', 'Ctrl+R', () => fillFrom({ ...sel, c2: sel.c1 }, sel), readOnly || sel.c2 === sel.c1],
            ['清除內容', 'Delete', clearSel, readOnly],
            null,
            ['儲存格格式…', 'Ctrl+1', () => setDlg('format'), readOnly || !onFormat],
            ['排序…', '', () => setDlg('sort'), readOnly],
            null,
            ['復原', 'Ctrl+Z', () => history(undo.current, redo.current, 1), readOnly || !undo.current.length],
          ] as const).map((it, i) => it === null
            ? <hr key={i} className="my-1 border-line" />
            : <button key={it[0]} type="button" role="menuitem" className="xl-menuitem" disabled={it[3]} onMouseDown={(e) => e.preventDefault()} onClick={() => { it[2](); setMenu(null); focusSink(); }}><span>{it[0]}</span><kbd>{it[1]}</kbd></button>)}
        </div>
      )}
      {dlg === 'format' && <FormatDialog current={fmt[activeAddr] ?? 'general'} sample={sheet.value(activeAddr)} range={nameBox} onPick={(f) => { setFormat(f); setDlg(null); focusSink(); }} onClose={() => { setDlg(null); focusSink(); }} />}
      {dlg === 'sort' && (() => {
        const g = sortTarget();
        const head = hasHeader(g);
        const names = Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => { const c = g.c1 + i; const h = sheet.value(addr(c, g.r1)); return { c, label: `${colName(c)} 欄`, head: typeof h === 'string' && h ? h : '' }; });
        return <SortDialog range={`${addr(g.c1, g.r1)}:${addr(g.c2, g.r2)}`} header={head} cols={names} first={act.c >= g.c1 && act.c <= g.c2 ? act.c : g.c1}
          onSort={(h, keys) => { doSort(g, h, keys); setDlg(null); focusSink(); }} onClose={() => { setDlg(null); focusSink(); }} />;
      })()}
      <div className="xl-status" aria-live="polite">
        {notice || (parseErr ? `公式有誤：${parseErr}` : statusOf(sheet, sel))}
      </div>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30" onMouseDown={onClose}>
      <div className="xl-dialog" role="dialog" aria-label={title} onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <p className="mb-3 font-bold">{title}</p>
        {children}
      </div>
    </div>
  );
}

/** 儲存格格式（只做「數值」分類） */
function FormatDialog({ current, sample, range, onPick, onClose }: { current: Fmt; sample: ReturnType<Sheet['value']>; range: string; onPick: (f: Fmt) => void; onClose: () => void }) {
  const [f, setF] = useState<Fmt>(current);
  const demo = typeof sample === 'number' ? sample : 1234.567;
  return (
    <Modal title={`儲存格格式（${range}）`} onClose={onClose}>
      <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-4">
        <div className="space-y-0.5" role="radiogroup">
          {(Object.keys(FMT_LABEL) as Fmt[]).map((k) => (
            <label key={k} className={`xl-radio ${f === k ? 'on' : ''}`}><input type="radio" name="fmt" className="peer sr-only" checked={f === k} onChange={() => setF(k)} autoFocus={f === k} /><span className="xl-dot" aria-hidden />{FMT_LABEL[k]}</label>
          ))}
        </div>
        <div className="well self-start text-center"><p className="text-xs text-muted">範例</p><p className="mt-1 font-semibold tabular-nums">{display(demo, f)}</p></div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-sm bg-base-100" onClick={onClose}>取消</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => onPick(f)}>確定</button>
      </div>
    </Modal>
  );
}

/** 自訂排序：最多兩層 */
function SortDialog({ range, header, cols, first, onSort, onClose }: { range: string; header: boolean; cols: { c: number; label: string; head: string }[]; first: number; onSort: (header: boolean, keys: SortKey[]) => void; onClose: () => void }) {
  const [h, setH] = useState(header);
  const [k1, setK1] = useState<SortKey>({ c: first, desc: false });
  const [k2, setK2] = useState<SortKey | null>(null);
  const name = (x: { label: string; head: string }) => (h && x.head ? x.head : x.label);
  const row = (label: string, k: SortKey, set: (k: SortKey) => void) => (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-sm text-muted">{label}</span>
      <select className="xl-select flex-1" value={k.c} onChange={(e) => set({ ...k, c: Number(e.target.value) })}>{cols.map((x) => <option key={x.c} value={x.c}>{name(x)}</option>)}</select>
      <select className="xl-select w-32" value={k.desc ? 'd' : 'a'} onChange={(e) => set({ ...k, desc: e.target.value === 'd' })}><option value="a">最小到最大</option><option value="d">最大到最小</option></select>
    </div>
  );
  return (
    <Modal title={`排序（範圍 ${range}）`} onClose={onClose}>
      <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="peer sr-only" checked={h} onChange={(e) => setH(e.target.checked)} /><span className="tick" aria-hidden><IconCheck size={15} stroke={3.2} /></span>範圍的第一列是標題（不參與排序）</label>
      <div className="space-y-2">
        {row('排序方式', k1, setK1)}
        {k2 ? row('次要排序', k2, setK2) : <button type="button" className="btn btn-xs bg-base-100" onClick={() => setK2({ c: cols.find((x) => x.c !== k1.c)?.c ?? k1.c, desc: false })}>＋ 新增層級</button>}
        {k2 && <button type="button" className="btn btn-xs bg-base-100" onClick={() => setK2(null)}>刪除次要排序</button>}
      </div>
      <p className="mt-3 text-xs text-muted">範圍是依目前選取的儲存格決定：只選一格時會自動擴大到整個相連的資料區。</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn btn-sm bg-base-100" onClick={onClose}>取消</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => onSort(h, k2 ? [k1, k2] : [k1])}>確定</button>
      </div>
    </Modal>
  );
}

/** 函數清單（常用、和實作題有關的） */
const FN_HELP: [string, string, string][] = [
  ['SUM', 'SUM(範圍)', '加總'],
  ['AVERAGE', 'AVERAGE(範圍)', '平均'],
  ['MAX', 'MAX(範圍)', '最大值'],
  ['MIN', 'MIN(範圍)', '最小值'],
  ['ROUND', 'ROUND(數值, 位數)', '四捨五入，位數 0 是到整數'],
  ['IF', 'IF(條件, 成立時, 不成立時)', '依條件顯示不同結果'],
  ['COUNTIF', 'COUNTIF(範圍, 條件)', '符合條件的個數'],
  ['SUMIF', 'SUMIF(條件範圍, 條件, 加總範圍)', '符合條件的加總'],
  ['VLOOKUP', 'VLOOKUP(查找值, 表格範圍, 第幾欄, FALSE)', '查表；FALSE 完全符合，TRUE 找級距（第一欄由小到大）'],
  ['RANK', 'RANK(數值, 範圍)', '排名，最大的是第 1 名'],
  ['ROUNDUP', 'ROUNDUP(數值, 位數)', '無條件進位'],
  ['ROUNDDOWN', 'ROUNDDOWN(數值, 位數)', '無條件捨去'],
  ['LEFT', 'LEFT(文字, 字數)', '從左邊取幾個字'],
  ['RIGHT', 'RIGHT(文字, 字數)', '從右邊取幾個字'],
  ['MID', 'MID(文字, 從第幾個字, 字數)', '從中間取幾個字'],
  ['LEN', 'LEN(文字)', '字數'],
  ['SUMPRODUCT', 'SUMPRODUCT(範圍1, 範圍2)', '對應相乘後加總'],
  ['COUNT', 'COUNT(範圍)', '數字的個數'],
  ['COUNTA', 'COUNTA(範圍)', '非空白的個數'],
  ['AND', 'AND(條件1, 條件2)', '條件都成立'],
  ['OR', 'OR(條件1, 條件2)', '任一條件成立'],
  ['IFERROR', 'IFERROR(公式, 錯誤時)', '公式出錯時改顯示'],
  ['INDEX', 'INDEX(範圍, 列, 欄)', '取範圍裡第幾列第幾欄'],
  ['MATCH', 'MATCH(查找值, 範圍, 0)', '找出在第幾個位置'],
  ['VALUE', 'VALUE(文字)', '把數字形式的文字轉成數值'],
  ['XLOOKUP', 'XLOOKUP(查找值, 查找範圍, 傳回範圍, 找不到時)', '查表（新版 Excel），不必數第幾欄'],
  ['SUMIFS', 'SUMIFS(加總範圍, 條件範圍1, 條件1, …)', '多個條件的加總'],
  ['COUNTIFS', 'COUNTIFS(條件範圍1, 條件1, …)', '多個條件的個數'],
  ['MAXIFS', 'MAXIFS(範圍, 條件範圍, 條件)', '符合條件的最大值'],
  ['TRIM', 'TRIM(文字)', '去掉前後與多餘的空白'],
  ['SUBSTITUTE', 'SUBSTITUTE(文字, 舊字, 新字)', '取代文字'],
  ['FIND', 'FIND(要找的字, 文字)', '找出某個字在第幾個位置'],
  ['TEXT', 'TEXT(值, "格式")', '把數字、日期轉成指定格式的文字'],
  ['TEXTJOIN', 'TEXTJOIN(分隔符號, TRUE, 範圍)', '用分隔符號串接多格文字'],
  ['IFS', 'IFS(條件1, 結果1, 條件2, 結果2, …)', '多個條件依序判斷'],
  ['DATE', 'DATE(年, 月, 日)', '組成日期'],
  ['YEAR', 'YEAR(日期)', '取出年（MONTH、DAY 取月、日）'],
  ['EDATE', 'EDATE(日期, 月數)', '幾個月後的同一天（到期日）'],
  ['EOMONTH', 'EOMONTH(日期, 月數)', '幾個月後的月底'],
  ['NETWORKDAYS', 'NETWORKDAYS(開始, 結束, 假日)', '兩個日期之間的工作天數'],
  ['DATEDIF', 'DATEDIF(開始, 結束, "Y")', '相差幾年（"M" 月、"D" 天）'],
  ['WORKDAY', 'WORKDAY(開始, 工作天數, 假日)', '往後（負數往前）數幾個工作天'],
  ['MINIFS', 'MINIFS(範圍, 條件範圍, 條件)', '符合條件的最小值'],
  ['MONTH', 'MONTH(日期)', '取出月份'],
  ['WEEKDAY', 'WEEKDAY(日期, 2)', '星期幾（星期一為 1）'],
];

/** 狀態列：選取多格數字時顯示加總、平均、個數（和 Excel 一樣） */
function statusOf(sheet: Sheet, s: { c1: number; c2: number; r1: number; r2: number }) {
  if (s.c1 === s.c2 && s.r1 === s.r2) return '';
  const xs: number[] = [];
  let n = 0;
  for (let r = s.r1; r <= s.r2; r++) for (let c = s.c1; c <= s.c2; c++) { const v = sheet.value(addr(c, r)); if (v !== null && v !== '') n++; if (typeof v === 'number') xs.push(v); }
  if (!xs.length) return n ? `項目個數：${n}` : '';
  const sum = xs.reduce((a, b) => a + b, 0);
  return `平均值：${display(sum / xs.length)}　項目個數：${n}　加總：${display(sum)}`;
}
