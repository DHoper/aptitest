import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { addr, colName, display, isErr, shiftFormula, type Fmt, type Sheet } from './engine';

/* =====================================================================
 * 試算表介面。操作方式照 Excel：
 *   點選或方向鍵移動，Shift 擴大選取；直接打字開始輸入，Enter 往下、Tab 往右，Esc 取消
 *   F2 或連點兩下編輯原有內容；上方公式列也可以編輯
 *   輸入公式時點其他儲存格（或拖曳範圍）會插入參照，F4 切換絕對參照
 *   Ctrl+C／X／V 複製剪下貼上（公式的相對參照會跟著移動），Ctrl+D 向下填滿、Ctrl+R 向右填滿
 *   拖曳選取框右下角的填滿控點複製公式；Delete 清除；Ctrl+Z／Ctrl+Y 復原、重做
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

export function Spreadsheet({ sheet, rev, onChange, widths, locked, answer, fmt = {}, bold, marks, readOnly }: SpreadsheetProps) {
  const cols = sheet.cols, rows = sheet.rows;
  const [act, setAct] = useState<Pos>({ c: 0, r: 0 });
  const [anc, setAnc] = useState<Pos>({ c: 0, r: 0 });
  const [edit, setEdit] = useState<Edit | null>(null);
  const [fill, setFill] = useState<Pos | null>(null);
  const [notice, setNotice] = useState('');
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [fnOpen, setFnOpen] = useState(false);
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
            ['復原', 'Ctrl+Z', () => history(undo.current, redo.current, 1), readOnly || !undo.current.length],
          ] as const).map((it, i) => it === null
            ? <hr key={i} className="my-1 border-line" />
            : <button key={it[0]} type="button" role="menuitem" className="xl-menuitem" disabled={it[3]} onMouseDown={(e) => e.preventDefault()} onClick={() => { it[2](); setMenu(null); focusSink(); }}><span>{it[0]}</span><kbd>{it[1]}</kbd></button>)}
        </div>
      )}
      <div className="xl-status" aria-live="polite">
        {notice || (parseErr ? `公式有誤：${parseErr}` : statusOf(sheet, sel))}
      </div>
    </div>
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
