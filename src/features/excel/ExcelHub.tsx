import { useState } from 'react';
import { Link } from 'react-router';
import { IconCircleCheck, IconPlayerPlay } from '@tabler/icons-react';
import { Page, Panel } from '../../ui/page';
import { prefs } from '../../core/prefs';
import { useDesktop } from '../worksim/useDesktop';
import { DesktopOnly } from '../worksim/DesktopOnly';
import { SKILLS, SKILL_GROUPS, groupOfSkill, skillOf, type Skill } from './skills';
import { loadDone } from './store';

const ICONS = import.meta.glob<string>('../../assets/icons/excel/*.webp', { eager: true, import: 'default' });
export const iconOfGroup = (icon: string) => ICONS[`../../assets/icons/excel/${icon}.webp`];

/** Excel 練習 #/excel：左邊技能清單，右邊語法說明與開始練習 */
export function ExcelHub() {
  const desktop = useDesktop();
  const done = loadDone();
  const [key, setKey] = useState(() => (skillOf(prefs.get('excelSkill', '')) ? prefs.get('excelSkill', '') : SKILLS[0].key));
  const s = skillOf(key) ?? SKILLS[0];
  const pick = (k: string) => { setKey(k); prefs.set('excelSkill', k); };

  return (
    <Page title="Excel 練習" sub={`${SKILLS.length} 個技能，一次練一個：看懂語法，馬上在試算表裡做一題，做完立刻檢查。每次的資料與題型變化都不同。`} wide>
      <div className="split">
        <Panel title="技能" className="split-list" bodyClass="!p-2">
          <nav aria-label="技能">
            {SKILL_GROUPS.map((g) => (
              <div key={g.key} className="mb-1">
                <p className="px-2.5 pt-2 pb-1 text-xs font-semibold text-muted">{g.name}</p>
                {SKILLS.filter((x) => x.group === g.key).map((x) => (
                  <button key={x.key} type="button" className={`pick ${x.key === s.key ? 'pick-on' : ''}`} aria-current={x.key === s.key ? 'true' : undefined} onClick={() => pick(x.key)}>
                    <img src={iconOfGroup(g.icon)} alt="" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold leading-snug">{x.name}</span>
                      <span className="block truncate text-xs text-muted">{x.summary}</span>
                    </span>
                    {done[x.key] ? <IconCircleCheck size={18} className="shrink-0 text-success" aria-label="已練習" /> : null}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </Panel>
        <Detail key={s.key} s={s} count={done[s.key] ?? 0} desktop={desktop} />
      </div>
    </Page>
  );
}

function Detail({ s, count, desktop }: { s: Skill; count: number; desktop: boolean }) {
  const g = groupOfSkill(s);
  return (
    <div className="grid min-w-0 gap-4 lg:gap-6">
      <Panel className="enter">
        <div className="flex items-center gap-4">
          <img src={iconOfGroup(g.icon)} alt="" className="size-14 shrink-0 md:size-16" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted">{g.name}</p>
            <h2 className="text-xl font-bold md:text-2xl">{s.name}</h2>
            <p className="mt-0.5 text-sm text-muted">{count ? `已答對 ${count} 題` : '還沒練習過'}</p>
          </div>
        </div>
        <p className="desc mt-4">{s.explain}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t-2 border-line pt-5">
          <span className="text-sm text-muted">每題約 1～3 分鐘，答錯可以馬上改。</span>
          {desktop
            ? <Link to={`/excel/${s.key}`} className="btn btn-primary ml-auto"><IconPlayerPlay size={18} />開始練習</Link>
            : <span className="ml-auto text-sm font-semibold">請用電腦練習</span>}
        </div>
      </Panel>
      {!desktop && <DesktopOnly />}
      <Panel title="語法">
        <dl className="divide-y-2 divide-line">
          {s.syntax.map(([code, d]) => (
            <div key={code} className="grid gap-1 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-4">
              <dt><code className="break-all rounded bg-base-200 px-1.5 py-0.5 text-[0.9375rem]">{code}</code></dt>
              <dd className="leading-relaxed text-ink/80">{d}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
