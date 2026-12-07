import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { IconClock, IconListNumbers, IconPlayerPlay } from '@tabler/icons-react';
import { TARGETS, type TargetKey } from '../../gen/sections';
import { PLANNED_TRACKS } from '../../core/tracks';
import { prefs } from '../../core/prefs';
import { Page, Panel } from '../../ui/page';
import { Meta, MetaRow, Segmented } from '../../ui/layout';
import { DEFAULT_EXAM, examOf, loadExamChoice, PAPERS, saveExamChoice } from './catalog';
import { paperArt } from './paperArt';
import { SECTION_ICONS } from './sectionIcons';

const totals = (secs: { count: number; minutes: number }[]) => ({ count: secs.reduce((n, x) => n + x.count, 0), minutes: secs.reduce((n, x) => n + x.minutes, 0) });

/** 模擬考：左邊選考卷，右邊是考卷內容與難度，開始按鈕永遠在頁首（手機在畫面下方） */
export function MockHub() {
  const [params] = useSearchParams();
  const [exam, setExam] = useState(() => { const q = params.get('exam'); if (q && examOf(q)) { saveExamChoice(q); return q; } return loadExamChoice(); });
  const [target, setTargetState] = useState<TargetKey>(() => { const v = prefs.get('target', 'general'); return v in TARGETS ? (v as TargetKey) : 'general'; });
  const setTarget = (k: TargetKey) => { setTargetState(k); prefs.set('target', k); };
  const choose = (id: string) => { setExam(id); saveExamChoice(id); };
  const { track, role } = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const { count, minutes } = totals(role.sections);
  const href = `/tests/mock/${target}?exam=${exam}`;
  const cta = <Link to={href} className="btn btn-primary"><IconPlayerPlay size={18} />開始模擬考</Link>;

  return (
    <Page title="模擬考" sub="選擇考卷與難度，依企業筆試的項目與時間完整作答。" cta={cta} wide>
      <div className="split">
        <Panel title="考卷" className="split-list" bodyClass="!p-2">
          <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1" role="radiogroup" aria-label="考卷">
            {PAPERS.map((p) => {
              const t = totals(p.role.sections);
              const on = p.id === exam;
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} className={`pick ${on ? 'pick-on' : ''}`} onClick={() => choose(p.id)}>
                  <img src={paperArt(p.track.id)} alt="" />
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{p.role.name}</span>
                    <span className="block text-xs text-muted tabular-nums">{t.count} 題・{t.minutes} 分鐘</span>
                  </span>
                </button>
              );
            })}
          </div>
          {/* 準備中的產業：桌機列在清單裡，手機收成一行，避免清單過長 */}
          <div className="hidden gap-1 lg:grid">
            {PLANNED_TRACKS.map((t) => (
              <div key={t.id} className="pick pick-off" aria-disabled="true">
                <img src={paperArt(t.id)} alt="" />
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{t.name}</span>
                  <span className="block text-xs">開發中</span>
                </span>
              </div>
            ))}
          </div>
          <p className="px-2.5 pt-2 pb-1 text-xs leading-relaxed text-muted lg:hidden">準備中：{PLANNED_TRACKS.map((t) => t.name).join('、')}</p>
        </Panel>

        <Panel key={exam} className="enter">
          <div className="flex items-center gap-4">
            <img src={paperArt(track.id)} alt="" className="size-16 shrink-0 md:size-20" />
            <div className="min-w-0">
              <h2 className="text-xl font-bold md:text-2xl">{role.name}</h2>
              <MetaRow className="mt-1 text-muted">
                <Meta icon={IconListNumbers}>{role.sections.length} 項・{count} 題</Meta>
                <Meta icon={IconClock}>{minutes} 分鐘</Meta>
              </MetaRow>
            </div>
          </div>
          <p className="desc mt-3">{role.summary}</p>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-[0.9375rem] font-semibold">難度</span>
            <Segmented label="難度" value={target} onChange={setTarget} items={(Object.keys(TARGETS) as TargetKey[]).map((k) => ({ key: k, label: TARGETS[k].name }))} />
            <span className="text-sm text-muted">{TARGETS[target].summary}</span>
          </div>

          <h3 className="mt-6 mb-2 font-sans text-[0.9375rem] font-semibold">考試項目</h3>
          <ol className="rows overflow-hidden rounded-field border-2 border-line">
            {role.sections.map((x, i) => (
              <li key={x.key} className="flex items-center gap-3 px-3 py-2.5 md:px-4">
                <span className="w-4 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
                <img src={SECTION_ICONS[x.key]} alt="" className="size-8 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{x.name}</span>
                  <span className="block truncate text-xs text-muted">{x.types.join('、')}</span>
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums"><b className="font-semibold">{x.count}</b> 題<span className="text-muted">・{x.minutes} 分</span></span>
              </li>
            ))}
          </ol>

          <ul className="well mt-4 list-disc space-y-1 pl-9 text-sm leading-relaxed text-ink/80">
            <li>各項依序作答並分別計時，時間到自動交卷並進入下一項。</li>
            <li>作答中可標記題目、跳題檢查；答錯不倒扣。</li>
            <li>中途離開不會保留作答。</li>
          </ul>
        </Panel>
      </div>
    </Page>
  );
}
