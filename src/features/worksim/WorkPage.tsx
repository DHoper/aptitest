import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { IconClock, IconRefresh } from '@tabler/icons-react';
import { NotFoundPage } from '../../shell/pages';
import { Page } from '../../ui/page';
import { useNow } from '../tests/Runner';
import { taskOf } from './catalog';
import { saveScore } from './store';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** 一次任務 #/worksim/<任務>。換任務時整個重來（計時、成績不沿用） */
export function WorkPage() {
  const { task } = useParams();
  return <TaskRun key={task} task={task} />;
}

function TaskRun({ task }: { task?: string }) {
  const t = taskOf(task);
  const [seed, setSeed] = useState(newSeed);
  const [startAt, setStartAt] = useState(Date.now);
  const [result, setResult] = useState<{ score: number; sec: number } | null>(null);
  const now = useNow(!result);
  useEffect(() => { window.scrollTo(0, 0); }, [seed]);
  if (!t) return <NotFoundPage />;

  const sec = result ? result.sec : Math.max(0, Math.floor((now - startAt) / 1000));
  const submit = (score: number) => {
    const s = Math.floor((Date.now() - startAt) / 1000);
    setResult({ score, sec: s });
    saveScore(t.id, score);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 30);
  };
  const again = () => { setSeed(newSeed()); setStartAt(Date.now()); setResult(null); };
  const over = sec > t.minutes * 60;

  return (
    <Page title={t.name} back={{ to: '/worksim', label: '工作實作' }}
      actions={<span className={`flex items-center gap-1 text-sm tabular-nums ${over && !result ? 'text-warning-content' : 'text-muted'}`}><IconClock size={16} />{mmss(sec)}</span>}
      cta={result ? <button type="button" className="btn btn-primary" onClick={again}><IconRefresh size={18} />再做一份新題目</button> : undefined}>
      {result ? (
        <div className="panel mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 p-4 md:p-5">
          <span className="score-pill text-4xl">{result.score}<span className="text-base text-muted">分</span></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{result.score === 100 ? '全部正確' : result.score >= 60 ? '大致正確，看看下面標紅的地方' : '再看一次參考做法'}</p>
            <p className="text-sm text-muted">用時 {mmss(result.sec)}（建議 {t.minutes} 分鐘內）</p>
          </div>
          <Link to="/worksim" className="btn btn-sm bg-base-100">換別的任務</Link>
        </div>
      ) : (
        <p className="well mb-4 text-[0.9375rem] leading-relaxed">{t.brief}</p>
      )}
      <t.View key={seed} seed={seed} done={!!result} onSubmit={submit} />
    </Page>
  );
}
