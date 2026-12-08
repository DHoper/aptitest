import { useState } from 'react';
import { Link } from 'react-router';
import { IconPlayerPlay } from '@tabler/icons-react';
import type { InterviewKind, InterviewStyle, Profile } from '../../../shared/ai';
import { Empty, Page, Panel } from '../../ui/page';
import { Segmented } from '../../ui/layout';
import { useAiReady } from './ai';
import { loadInterviews, saveProfile } from './store';
import { voiceSupported } from './speech';
import { useVoiceGender } from './voice';
import { type Gender, GENDERS, Interviewer, KINDS, loadSettings, saveSettings, type Settings, STYLES } from './interviewer';
import { Dots, JobFields, ResumeField, useProfile } from './ui';
import interviewScene from '../../assets/scenes/interview.webp';

/** 設定頁 #/interview：選面試官、填應徵資料 */
export function InterviewHome() {
  const aiReady = useAiReady();
  const [profile, setProfile] = useProfile();
  const [s, setS] = useState<Settings>(loadSettings);
  const dev = useVoiceGender(s.gender);
  const vg = { gender: s.voice ? dev.gender : s.gender };
  const set = (x: Partial<Settings>) => { const n = { ...s, ...x }; setS(n); saveSettings(n); };
  const update = (p: Profile) => { setProfile(p); saveProfile(p); };
  const records = loadInterviews();
  const hasRole = !!profile.role.trim();
  const ready = !!aiReady && voiceSupported && hasRole;
  const cta = (
    <Link to="/interview/run" className={`btn btn-primary ${ready ? '' : 'btn-disabled'}`} aria-disabled={!ready} tabIndex={ready ? undefined : -1}>
      <IconPlayerPlay size={18} />{hasRole ? '進入面試' : '請先填寫應徵職務'}
    </Link>
  );

  return (
    <Page title="模擬面試" sub="選一位面試官，依你的職缺與履歷進行一場語音面試，結束後有逐題回饋。" cta={cta} wide>
      {aiReady === false && <p className="panel mb-4 p-4 font-semibold text-error">AI 面試官目前無法連線，請稍後再試。</p>}
      {!voiceSupported && <p className="panel mb-4 p-4 font-semibold text-error">模擬面試以語音進行，這個瀏覽器無法使用麥克風，請改用 Chrome、Edge 或 Safari 開啟。</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6">
        <div className="grid min-w-0 content-start gap-4 lg:gap-6">
          <Panel title="面試官">
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="面試官">
              {(Object.keys(KINDS) as InterviewKind[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={s.kind === k} className={`iv-card ${s.kind === k ? 'iv-card-on' : ''}`} onClick={() => set({ kind: k })}>
                  <span className="iv-frame size-20 shrink-0"><Interviewer gender={vg.gender} /></span>
                  <span className="min-w-0">
                    <span className="block font-bold">{KINDS[k].name}</span>
                    <span className="block text-sm text-muted">{KINDS[k].who}・{KINDS[k].title}</span>
                    <span className="mt-1 block text-sm leading-relaxed">{KINDS[k].desc}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[0.9375rem] font-semibold">風格</p>
                <Segmented label="風格" value={s.style} onChange={(style) => set({ style })} items={(Object.keys(STYLES) as InterviewStyle[]).map((k) => ({ key: k, label: STYLES[k].name }))} />
                <p className="mt-1.5 text-sm text-muted">{STYLES[s.style].desc}</p>
              </div>
              <div>
                <p className="mb-1.5 text-[0.9375rem] font-semibold">聲音</p>
                <Segmented label="聲音" value={s.gender} onChange={(gender) => set({ gender })} items={(Object.keys(GENDERS) as Gender[]).map((k) => ({ key: k, label: GENDERS[k] }))} />
                <p className="mt-1.5 text-sm text-muted">{vg.gender !== s.gender ? `這台裝置的語音是${GENDERS[vg.gender]}` : '使用裝置內建的語音，進場前可以試聽。'}</p>
              </div>
              <p className="well self-start sm:col-span-2 text-[0.9375rem] leading-relaxed">沒有固定題數。面試官會聽你的回答往下聊，聊夠了自然收尾，你也可以隨時結束看回饋。</p>
            </div>
          </Panel>
          <Panel title="應徵職缺"><JobFields p={profile} setP={update} /></Panel>
        </div>

        <div className="grid min-w-0 content-start gap-4 lg:gap-6">
          <Panel title="履歷"><ResumeField p={profile} setP={update} /></Panel>
          <Panel title="面試紀錄" bodyClass={records.length ? 'flush' : ''}>
            {records.length ? (
              <ul className="rows">
                {records.map((r) => (
                  <li key={r.id}>
                    <Link to={`/interview/report/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-base-200">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{KINDS[r.setup.kind].name}・{r.turns.length} 次對答</span>
                        <span className="block truncate text-xs text-muted">{new Date(r.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}・{r.profile.role || '未填職務'}</span>
                      </span>
                      <Dots n={r.report.overall} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty art={interviewScene} title="還沒有面試紀錄" text="完成一場模擬面試後，報告會保存在這裡。" />
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}
