import { useState } from 'react';
import { Link } from 'react-router';
import { Page, Panel, Empty } from '../../ui/page';
import { ProgressBar, Segmented } from '../../ui/layout';
import { getCurrent, loadHistory, pct, type ResultSummary } from './session';
import emptyScene from '../../assets/scenes/empty.webp';

type Filter = 'all' | 'mock' | 'practice';
const when = (t: number) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const tone = (p: number) => (p >= 70 ? 'success' : p >= 40 ? 'primary' : 'error') as 'success' | 'primary' | 'error';

/** 成績紀錄：摘要數字＋紀錄列表 */
export function HistoryPage() {
  const all = loadHistory();
  const [f, setF] = useState<Filter>('all');
  const list = all.filter((h) => f === 'all' || h.mode === f);
  const mocks = all.filter((h) => h.mode === 'mock');
  const avg = (xs: ResultSummary[]) => (xs.length ? Math.round(xs.reduce((n, x) => n + pct(x), 0) / xs.length) : null);
  const current = getCurrent();

  return (
    <Page title="成績紀錄" sub="紀錄儲存在此瀏覽器，最多保留 30 筆。">
      {!all.length ? (
        <Panel>
          <Empty art={emptyScene} title="尚無成績紀錄" text="完成模擬考或分項練習後，成績會顯示在這裡。"
            action={<div className="flex flex-wrap justify-center gap-2"><Link to="/tests/mock" className="btn btn-primary">開始模擬考</Link><Link to="/tests/practice" className="btn bg-base-100">分項練習</Link></div>} />
        </Panel>
      ) : (
        <div className="grid gap-4 lg:gap-6">
          <Panel bodyClass="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <dl className="stat"><dt>作答次數</dt><dd>{all.length}</dd></dl>
            <dl className="stat"><dt>模擬考</dt><dd>{mocks.length}</dd></dl>
            <dl className="stat"><dt>模擬考平均答對率</dt><dd>{avg(mocks) ?? '—'}{avg(mocks) !== null && <small className="text-base">%</small>}</dd></dl>
            <dl className="stat"><dt>最近一次</dt><dd>{pct(all[0])}<small className="text-base">%</small></dd></dl>
          </Panel>

          <Panel
            title="全部紀錄"
            action={<Segmented label="篩選" value={f} onChange={setF} items={[{ key: 'all', label: '全部' }, { key: 'mock', label: '模擬考' }, { key: 'practice', label: '練習' }]} />}
            bodyClass="flush"
          >
            {!list.length && <p className="p-6 text-center text-sm text-muted">沒有符合的紀錄。</p>}
            <ul className="rows">
              {list.map((h) => {
                const p = pct(h);
                const isCurrent = current?.id === h.id;
                return (
                  <li key={h.id} className="grid gap-2 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_12rem] md:items-center md:gap-6 md:px-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`badge badge-sm ${h.mode === 'mock' ? 'badge-neutral' : 'badge-ghost border-line'}`}>{h.mode === 'mock' ? '模擬考' : '練習'}</span>
                        <span className="font-semibold">{h.label}</span>
                        <span className="text-sm text-muted tabular-nums">{when(h.finishedAt)}</span>
                        {isCurrent && <Link to="/tests/result" className="text-sm font-semibold text-primary hover:underline">查看解析</Link>}
                      </div>
                      {h.sections.length > 1 && (
                        <p className="mt-1 truncate text-sm text-muted tabular-nums">{h.sections.map((s) => `${s.name} ${pct(s)}%`).join('・')}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <ProgressBar className="flex-1" value={p} max={100} tone={tone(p)} />
                      <span className="w-20 text-right tabular-nums"><b className="text-lg">{p}%</b><span className="ml-1 text-xs text-muted">{h.correct}/{h.total}</span></span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      )}
    </Page>
  );
}
