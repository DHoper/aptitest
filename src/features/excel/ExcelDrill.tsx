import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { IconArrowRight, IconBulb, IconCheck, IconCircleCheckFilled, IconCircleXFilled, IconEye, IconRefresh, IconX } from '@tabler/icons-react';
import { useFocusMode } from '../../shell/AppShell';
import { NotFoundPage } from '../../shell/pages';
import { Page } from '../../ui/page';
import { Rng } from '../../engine/core';
import { grade, type ItemResult } from '../worksim/papers';
import { Sheet, display, type Fmt } from '../worksim/sheet/engine';
import { Spreadsheet, type Mark } from '../worksim/sheet/Spreadsheet';
import { useDesktop } from '../worksim/useDesktop';
import { DesktopOnly } from '../worksim/DesktopOnly';
import { SKILLS, groupOfSkill, skillOf, type Skill } from './skills';
import { addDone } from './store';
import { iconOfGroup } from './ExcelHub';

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** 一個技能的練習 #/excel/<技能> */
export function ExcelDrill() {
  const { skill } = useParams();
  const s = skillOf(skill);
  const desktop = useDesktop();
  if (!s) return <NotFoundPage />;
  if (!desktop) return <Page title={s.name} back={{ to: '/excel', label: 'Excel 練習' }}><DesktopOnly /></Page>;
  return <Drill key={s.key} s={s} />;
}

function Drill({ s }: { s: Skill }) {
  useFocusMode();
  const navigate = useNavigate();
  const [seed, setSeed] = useState(newSeed);
  const built = useMemo(() => s.build(new Rng(seed)), [s, seed]);
  const sheet = useRef(new Sheet(built.cols, built.rows, built.cells));
  const [rev, setRev] = useState(0);
  const [fmt, setFmt] = useState<Record<string, Fmt>>(() => ({ ...built.fmt }));
  const [res, setRes] = useState<ItemResult[] | null>(null);
  const [hint, setHint] = useState(false);
  const [show, setShow] = useState(false);
  const [solved, setSolved] = useState(false);
  const g = groupOfSkill(s);

  const check = () => {
    const r = grade(built, sheet.current, fmt);
    setRes(r);
    const ok = r.every((x) => x.score === x.item.points);
    if (ok && !solved) { setSolved(true); addDone(s.key); }
  };
  const next = () => {
    const sd = newSeed();
    const b = s.build(new Rng(sd));
    sheet.current = new Sheet(b.cols, b.rows, b.cells);
    setFmt({ ...b.fmt }); setSeed(sd); setRev((x) => x + 1); setRes(null); setHint(false); setShow(false); setSolved(false);
  };
  const allOk = !!res && res.every((x) => x.score === x.item.points);
  const marks = useMemo(() => {
    if (!res) return undefined;
    const m: Record<string, Mark> = {};
    for (const r of res) if (!r.item.kind || r.item.kind === 'formula') for (const c of r.cells) m[c.a] = c.ok ? 'ok' : 'bad';
    return m;
  }, [res]);
  const idx = SKILLS.findIndex((x) => x.key === s.key);
  const nextSkill = SKILLS[idx + 1];

  return (
    <div className="flex h-dvh flex-col bg-base-200">
      <header className="flex items-center gap-3 border-b-2 border-line bg-base-100 px-4 py-2.5">
        <button type="button" className="btn btn-ghost btn-square btn-sm" onClick={() => navigate('/excel')} aria-label="回技能清單" title="回技能清單"><IconX size={22} /></button>
        <img src={iconOfGroup(g.icon)} alt="" className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-snug">{s.name}</p>
          <p className="text-sm text-muted">Excel 練習・{g.name}</p>
        </div>
        <button type="button" className="btn btn-sm bg-base-100" onClick={next}><IconRefresh size={16} />換一題</button>
      </header>
      <main className="grid min-h-0 flex-1 grid-cols-[24rem_minmax(0,1fr)] gap-4 p-4">
        <aside className="panel thin-scroll min-h-0 overflow-auto">
          <div className="border-b-2 border-line p-5">
            <p className="text-xs font-semibold text-muted">語法</p>
            <ul className="mt-2 space-y-2">
              {s.syntax.map(([code, d]) => (
                <li key={code}><code className="break-all rounded bg-base-200 px-1.5 py-0.5 text-sm">{code}</code><p className="mt-0.5 text-sm text-muted">{d}</p></li>
              ))}
            </ul>
          </div>
          <div className="p-5">
            <p className="text-xs font-semibold text-muted">題目</p>
            <ol className="mt-2 space-y-3">
              {built.items.map((it, i) => {
                const r = res?.[i];
                const ok = r && r.score === r.item.points;
                return (
                  <li key={it.no} className="leading-relaxed">
                    <p className="flex items-start gap-2">
                      {r ? (ok ? <IconCircleCheckFilled size={20} className="mt-0.5 shrink-0 text-success" /> : <IconCircleXFilled size={20} className="mt-0.5 shrink-0 text-error" />) : <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 border-ink text-xs font-bold">{i + 1}</span>}
                      <span className="text-[0.9375rem]">{it.text}</span>
                    </p>
                    {r && !ok && r.notes.map((n) => <p key={n} className="mt-1 pl-7 text-sm text-error">{n}</p>)}
                    {r && !ok && r.cells.find((c) => !c.ok) && it.kind !== 'format' && (() => { const c = r.cells.find((x) => !x.ok)!; return c.raw ? <p className="mt-1 pl-7 text-sm text-muted">{c.a}：算出 {display(c.got)}，應為 {display(c.want)}</p> : null; })()}
                    {show && it.kind !== 'sort' && it.kind !== 'format' && <p className="mt-1 pl-7 text-sm"><span className="text-muted">參考答案（{it.cells[0]}）：</span><code className="break-all">{it.refs[it.cells[0]]}</code></p>}
                  </li>
                );
              })}
            </ol>

            {allOk ? (
              <div className="mt-5 rounded-field border-2 border-success bg-success/10 p-4">
                <p className="flex items-center gap-2 font-bold text-success"><IconCircleCheckFilled size={20} />全部正確</p>
                {built.items.map((it) => it.tip).filter(Boolean).map((t) => <p key={t} className="mt-2 text-sm leading-relaxed">{t}</p>)}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-primary" onClick={next}><IconRefresh size={16} />再練一題</button>
                  {nextSkill && <Link to={`/excel/${nextSkill.key}`} className="btn btn-sm bg-base-100">下一個技能：{nextSkill.name}<IconArrowRight size={16} /></Link>}
                </div>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" onClick={check}><IconCheck size={18} />檢查答案</button>
                <button type="button" className="btn bg-base-100" onClick={() => setHint((h) => !h)} aria-expanded={hint}><IconBulb size={18} />提示</button>
                {res && <button type="button" className="btn bg-base-100" onClick={() => setShow(true)}><IconEye size={18} />看答案</button>}
              </div>
            )}
            {hint && !allOk && <p className="mt-3 rounded-field border-2 border-line bg-base-200 px-3 py-2 text-sm leading-relaxed"><span className="font-semibold">提示：</span>{s.hint}</p>}
          </div>
        </aside>
        <section className="min-h-0">
          <Spreadsheet
            key={seed}
            sheet={sheet.current}
            rev={rev}
            onChange={() => { setRev((x) => x + 1); if (res && !allOk) setRes(null); }}
            widths={built.widths}
            locked={built.locked}
            answer={built.answer}
            fmt={fmt}
            onFormat={(cells, f) => setFmt((m) => { const n = { ...m }; for (const a of cells) n[a] = f; return n; })}
            bold={built.bold}
            marks={marks}
          />
        </section>
      </main>
    </div>
  );
}
