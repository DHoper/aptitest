import { useEffect, useRef, useState } from 'react';
import { IconCopy, IconEdit } from '@tabler/icons-react';
import { LIMITS, type Dim, type Profile } from '../../../shared/ai';
import { Segmented } from '../../ui/layout';
import { EMPTY_PROFILE, loadProfile, saveProfile } from './store';

const TRACK_NAME = { general: '一般企業', fab: '科技廠' } as const;
const SEN_NAME = { fresh: '新鮮人', experienced: '有工作經驗' } as const;

/** 1～5 分的小格子 */
export function Dots({ n }: { n: number }) {
  return (
    <span className={`dots5 ${n >= 4 ? 'good' : n <= 2 ? 'low' : ''}`} aria-label={`${n} 分（滿分 5 分）`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}
export const scoreWord = (n: number) => ['', '待加強', '尚可', '一般', '良好', '優秀'][n] ?? '';

export function DimList({ dims }: { dims: Dim[] }) {
  return (
    <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {dims.map((d) => (
        <li key={d.key}>
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{d.name}</span>
            <Dots n={d.score} />
          </div>
          {d.comment && <p className="mt-0.5 text-sm leading-relaxed text-ink/70">{d.comment}</p>}
        </li>
      ))}
    </ul>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn btn-xs bg-base-100" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }); }}>
      <IconCopy size={14} />{ok ? '已複製' : '複製'}
    </button>
  );
}

export const profileLine = (p: Profile) => [p.role || '未填應徵職務', TRACK_NAME[p.track], SEN_NAME[p.seniority]].join('・');

/** 應徵資料：一列摘要＋編輯對話框。AI 回饋與面試問題會依這些資料調整 */
export function ProfileBar({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="well flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-semibold text-muted">應徵資料</span>
        <span className={`min-w-0 flex-1 truncate font-medium ${profile.role ? '' : 'text-muted'}`}>{profileLine(profile)}</span>
        <button type="button" className="btn btn-sm bg-base-100" onClick={() => setOpen(true)}><IconEdit size={16} />{profile.role ? '編輯' : '填寫'}</button>
      </div>
      <ProfileDialog open={open} initial={profile} onClose={() => setOpen(false)} onSave={(p) => { saveProfile(p); onChange(p); setOpen(false); }} />
    </>
  );
}

function ProfileDialog({ open, initial, onClose, onSave }: { open: boolean; initial: Profile; onClose: () => void; onSave: (p: Profile) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [p, setP] = useState<Profile>(initial);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) { setP(initial); if (!d.open) d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form className="modal-box border-2 border-ink" onSubmit={(e) => { e.preventDefault(); onSave({ ...p, role: p.role.trim(), background: p.background.trim() }); }}>
        <h3 className="text-xl font-bold">應徵資料</h3>
        <p className="mt-1 text-sm text-muted">AI 會依這些資料調整面試問題與回饋。資料只儲存在此瀏覽器。</p>
        <label className="mt-5 block">
          <span className="text-[0.9375rem] font-semibold">應徵職務</span>
          <input className="input mt-1.5 w-full" value={p.role} maxLength={LIMITS.role} onChange={(e) => setP({ ...p, role: e.target.value })} placeholder="例如：設備工程師、生產技術員、行政助理" />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[0.9375rem] font-semibold">產業</p>
            <Segmented label="產業" value={p.track} onChange={(v) => setP({ ...p, track: v })} items={[{ key: 'general', label: '一般企業' }, { key: 'fab', label: '科技廠' }]} />
          </div>
          <div>
            <p className="mb-1.5 text-[0.9375rem] font-semibold">工作經驗</p>
            <Segmented label="工作經驗" value={p.seniority} onChange={(v) => setP({ ...p, seniority: v })} items={[{ key: 'fresh', label: '新鮮人' }, { key: 'experienced', label: '有工作經驗' }]} />
          </div>
        </div>
        <label className="mt-4 block">
          <span className="text-[0.9375rem] font-semibold">學經歷摘要<span className="ml-2 text-sm font-normal text-muted">選填</span></span>
          <textarea className="textarea mt-1.5 w-full" rows={4} value={p.background} maxLength={LIMITS.background} onChange={(e) => setP({ ...p, background: e.target.value })} placeholder="例如：電機系畢業，專題做馬達控制；曾在餐廳打工兩年，擔任排班組長。" />
          <span className="mt-1 block text-right text-xs text-muted tabular-nums">{p.background.length}／{LIMITS.background}</span>
        </label>
        <div className="modal-action">
          <button type="button" className="btn bg-base-100" onClick={onClose}>取消</button>
          <button type="submit" className="btn btn-primary">儲存</button>
        </div>
      </form>
    </dialog>
  );
}

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile() ?? EMPTY_PROFILE);
  return [profile, setProfile] as const;
}

export function Thinking({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 py-2 text-[0.9375rem] text-ink/75" role="status">
      <span className="thinking" aria-hidden><span /><span /><span /></span>{text}
    </div>
  );
}
