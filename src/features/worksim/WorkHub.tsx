import { Link } from 'react-router';
import { IconClock, IconFileSpreadsheet, IconPlayerPlay } from '@tabler/icons-react';
import { Page, Panel } from '../../ui/page';
import { PAPERS, type Paper } from './papers';
import { loadStats, type TaskStat } from './store';
import { useDesktop } from './useDesktop';
import { DesktopOnly } from './DesktopOnly';

/** 工作實作 #/worksim：Excel 實作試題列表 */
export function WorkHub() {
  const desktop = useDesktop();
  const stats = loadStats();
  return (
    <Page title="工作實作" sub="Excel 實作：在網頁中的試算表完成工作，交卷後依公式與結果自動評分。">
      <div className="grid gap-4 lg:gap-6">
        {!desktop && <DesktopOnly />}
        <PaperTable title="職場實務" sub="照著真實工作情境做：整理別人給的亂資料、對帳、做報表。交卷後會告訴你實務上更快、更穩的做法。" papers={PAPERS.filter((p) => p.track === 'work')} stats={stats} desktop={desktop} />
        <PaperTable title="檢定與筆試實作" sub="常見於企業筆試與 Excel 檢定的題型：函數、絕對參照、排序與格式設定。" papers={PAPERS.filter((p) => p.track !== 'work')} stats={stats} desktop={desktop} />
        <Panel title="作答須知">
          <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-relaxed">
            <li>每次作答的資料都是新的一份，題目要求相同、數字不同。</li>
            <li>計算題在淡黃色的作答區作答；題目給的資料不能修改。排序與格式題用工具列操作。</li>
            <li>每一格都要用公式計算，直接輸入數值不給分；題目指定的函數一定要用到。</li>
            <li>評分看每一格公式算出的結果。前一題算錯不會連帶扣後面的分數，後面的公式寫對照樣給分。</li>
            <li>操作方式和 Excel 相同：輸入公式時可以點選儲存格插入參照、F4 切換絕對參照、拖曳右下角的填滿控點或 Ctrl+D 複製公式、右鍵選單、Ctrl+Z 復原；公式列左邊的 fx 可以選函數。</li>
            <li>時間到會自動交卷。</li>
          </ul>
        </Panel>
      </div>
    </Page>
  );
}

function PaperTable({ title, sub, papers, stats, desktop }: { title: string; sub: string; papers: Paper[]; stats: Record<string, TaskStat>; desktop: boolean }) {
  return (
    <Panel title={title} bodyClass="flush">
      <p className="border-b-2 border-line px-5 py-3 text-sm text-muted">{sub}</p>
      <table className="w-full text-left">
        <thead className="border-b-2 border-line text-sm text-muted">
          <tr>
            <th className="px-5 py-3 font-semibold">試題</th>
            <th className="hidden px-3 py-3 font-semibold md:table-cell">練習重點</th>
            <th className="px-3 py-3 font-semibold whitespace-nowrap">時間</th>
            <th className="px-3 py-3 font-semibold whitespace-nowrap">最佳成績</th>
            {desktop && <th className="px-5 py-3" />}
          </tr>
        </thead>
        <tbody className="rows">
          {papers.map((p) => {
            const s = stats[p.id];
            return (
              <tr key={p.id} className="border-t-2 border-line align-top">
                <td className="px-5 py-4">
                  <p className="text-xs font-semibold text-muted tabular-nums">{p.code}</p>
                  <p className="flex items-center gap-1.5 font-bold"><IconFileSpreadsheet size={18} className="text-success" />{p.title}</p>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">{p.intro}</p>
                </td>
                <td className="hidden px-3 py-4 md:table-cell">
                  <div className="flex max-w-56 flex-wrap gap-1">{p.focus.map((f) => <span key={f} className="rounded border border-line bg-base-200 px-1.5 py-0.5 font-mono text-xs">{f}</span>)}</div>
                </td>
                <td className="px-3 py-4 text-sm whitespace-nowrap tabular-nums"><span className="flex items-center gap-1"><IconClock size={15} />{p.minutes} 分鐘</span></td>
                <td className="px-3 py-4 text-sm whitespace-nowrap tabular-nums">{s ? <><strong className="text-base">{s.best}</strong> 分<span className="block text-xs text-muted">作答 {s.count} 次</span></> : <span className="text-muted">—</span>}</td>
                {desktop && <td className="px-5 py-4 text-right"><Link to={`/worksim/${p.id}`} className="btn btn-sm btn-primary whitespace-nowrap"><IconPlayerPlay size={16} />進入試題</Link></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
