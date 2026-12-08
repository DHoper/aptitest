import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { IconClock, IconListNumbers, IconPlayerPlay, IconTrophy } from '@tabler/icons-react';
import { Page, Panel } from '../../ui/page';
import { Meta, MetaRow } from '../../ui/layout';
import { prefs } from '../../core/prefs';
import { PAPERS, paperOf, type Paper } from './papers';
import { loadStats } from './store';
import { useDesktop } from './useDesktop';
import { DesktopOnly } from './DesktopOnly';
import excelArt from '../../assets/icons/excel.webp';

/** 每份試題的圖示（src/assets/icons/excel/<試題>.webp） */
const ICONS = import.meta.glob<string>('../../assets/icons/excel/*.webp', { eager: true, import: 'default' });
const iconOf = (id: string) => ICONS[`../../assets/icons/excel/${id}.webp`] ?? excelArt;

const GROUPS: { key: 'work' | 'exam'; name: string; desc: string }[] = [
  { key: 'work', name: '職場實務', desc: '照著真實工作情境做，交卷後會說明實務上更快、更穩的做法。' },
  { key: 'exam', name: '檢定與筆試', desc: '企業筆試與 Excel 檢定常見的題型。' },
];
const groupOf = (p: Paper) => p.track ?? 'exam';

/** 工作實作 #/worksim：左邊試題清單，右邊選中試題的情境、題目與開始按鈕 */
export function WorkHub() {
  const desktop = useDesktop();
  const stats = loadStats();
  const [id, setId] = useState(() => (paperOf(prefs.get('worksim', '')) ? prefs.get('worksim', '') : PAPERS[0].id));
  const p = paperOf(id) ?? PAPERS[0];
  const pick = (k: string) => { setId(k); prefs.set('worksim', k); };

  return (
    <Page title="工作實作" sub="在網頁中的試算表完成 Excel 工作，交卷後依公式與結果自動評分。" wide>
      <div className="split">
        <Panel title="試題" className="split-list" bodyClass="!p-2">
          <nav aria-label="試題">
            {GROUPS.map((g) => (
              <div key={g.key} className="mb-1">
                <p className="px-2.5 pt-2 pb-1 text-xs font-semibold text-muted">{g.name}</p>
                {PAPERS.filter((x) => groupOf(x) === g.key).map((x) => {
                  const s = stats[x.id];
                  return (
                    <button key={x.id} type="button" className={`pick ${x.id === p.id ? 'pick-on' : ''}`} aria-current={x.id === p.id ? 'true' : undefined} onClick={() => pick(x.id)}>
                      <img src={iconOf(x.id)} alt="" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold leading-snug">{x.title}</span>
                        <span className="block truncate text-xs text-muted">{x.summary}</span>
                      </span>
                      {s && <span className="shrink-0 rounded-full border-2 border-line px-1.5 text-xs font-semibold tabular-nums text-muted" title="最佳成績">{s.best}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </Panel>
        <Detail key={p.id} p={p} best={stats[p.id]?.best} count={stats[p.id]?.count ?? 0} desktop={desktop} />
      </div>
    </Page>
  );
}

function Detail({ p, best, count, desktop }: { p: Paper; best?: number; count: number; desktop: boolean }) {
  // 用固定的種子出一份題目當預覽（正式作答時資料會重新產生）
  const items = useMemo(() => p.build(1).items, [p]);
  const g = GROUPS.find((x) => x.key === groupOf(p))!;
  return (
    <div className="grid min-w-0 gap-4 lg:gap-6">
      <Panel className="enter">
        <div className="flex items-center gap-4">
          <img src={iconOf(p.id)} alt="" className="size-14 shrink-0 md:size-16" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted">{g.name}・{p.code}</p>
            <h2 className="text-xl font-bold md:text-2xl">{p.title}</h2>
            <MetaRow className="mt-1 text-muted">
              <Meta icon={IconClock}>{p.minutes} 分鐘</Meta>
              <Meta icon={IconListNumbers}>{items.length} 題・100 分</Meta>
              {best !== undefined && <Meta icon={IconTrophy}>最佳 {best} 分（{count} 次）</Meta>}
            </MetaRow>
          </div>
        </div>
        <p className="desc mt-4">{p.intro}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.focus.map((f) => <span key={f} className="badge badge-ghost border-line">{f}</span>)}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t-2 border-line pt-5">
          <span className="text-sm text-muted">{g.desc}每次作答的數字都不同。</span>
          {desktop
            ? <Link to={`/worksim/${p.id}`} className="btn btn-primary ml-auto"><IconPlayerPlay size={18} />開始作答</Link>
            : <span className="ml-auto text-sm font-semibold">請用電腦作答</span>}
        </div>
      </Panel>
      {!desktop && <DesktopOnly />}
      <Panel title="題目內容">
        <ol className="space-y-3">
          {items.map((it) => (
            <li key={it.no} className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink text-sm font-bold tabular-nums">{it.no}</span>
              <p className="min-w-0 flex-1 pt-0.5 leading-relaxed">{it.text}</p>
              <span className="shrink-0 pt-0.5 text-sm text-muted tabular-nums">{it.points} 分</span>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title="評分方式">
        <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
          <li>計算題要用公式，直接輸入數值不給分；題目指定的函數一定要用到。</li>
          <li>每一格依公式算出的結果評分。前一題算錯不會連帶扣分，後面的公式寫對照樣給分。</li>
          <li>操作和 Excel 相同：點選儲存格插入參照、F4 切換絕對參照、拖曳填滿控點或 Ctrl+D 複製、右鍵選單、Ctrl+Z 復原。</li>
        </ul>
      </Panel>
    </div>
  );
}
