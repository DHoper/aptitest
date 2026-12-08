import { Link } from 'react-router';
import { IconClock, IconPlayerPlay } from '@tabler/icons-react';
import { Page } from '../../ui/page';
import { Meta, MetaRow } from '../../ui/layout';
import { TASKS } from './catalog';
import { loadStats } from './store';

/** 工作實作 #/worksim：任務清單 */
export function WorkHub() {
  const stats = loadStats();
  return (
    <Page title="工作實作" sub="模擬上班第一天會遇到的事。每次都是新題目，交卷後立刻看到對錯與參考做法，不花 AI 額度。">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TASKS.map((t) => {
          const s = stats[t.id];
          return (
            <Link key={t.id} to={`/worksim/${t.id}`} className="panel group flex flex-col p-5 transition-transform hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-field border-2 border-ink bg-primary/10 text-primary"><t.Icon size={24} /></span>
                <div className="min-w-0">
                  <p className="text-lg font-bold">{t.name}</p>
                  <p className="text-sm text-muted">常見於 {t.role}</p>
                </div>
              </div>
              <p className="mt-3 flex-1 text-[0.9375rem] leading-relaxed">{t.summary}</p>
              <MetaRow className="mt-3">
                <Meta icon={IconClock}>建議 {t.minutes} 分鐘</Meta>
                {s && <Meta>最佳 {s.best} 分・做過 {s.count} 次</Meta>}
              </MetaRow>
              <span className="btn btn-sm mt-4 self-start bg-base-100 group-hover:bg-primary group-hover:text-primary-content"><IconPlayerPlay size={16} />開始</span>
            </Link>
          );
        })}
      </div>
    </Page>
  );
}
