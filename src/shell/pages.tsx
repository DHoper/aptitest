import { Link, Outlet } from 'react-router';
import { IconArrowLeft, IconCheck, IconLock, IconTool, IconUserCircle } from '@tabler/icons-react';
import type { FeatureModule } from '../core/types';
import { useAuth } from '../core/auth';
import searchScene from '../assets/scenes/search.webp';
import { STAGES } from '../core/stages';
import { Crumbs } from '../ui/layout';

/** 依功能狀態與權限，決定顯示功能內容、開發中頁面或登入提示 */
export function FeatureGate({ feature }: { feature: FeatureModule }) {
  const { canUse } = useAuth();
  if (feature.status === 'building') return <BuildingPage feature={feature} />;
  if (!canUse(feature.access)) return <AccessPage feature={feature} />;
  return <Outlet />;
}

function BackHome() {
  return (
    <Link to="/" className="btn bg-base-100">
      <IconArrowLeft size={16} />
      回首頁
    </Link>
  );
}

export function BuildingPage({ feature }: { feature: FeatureModule }) {
  return (
    <div className={`mx-auto ${feature.scene ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: STAGES.find((x) => x.key === feature.stage)?.name ?? '' }, { label: feature.name }]} />
      <div className={`card-line p-6 md:p-8 2xl:p-10 ${feature.scene ? 'grid items-center gap-8 lg:grid-cols-[1fr_minmax(0,24rem)]' : ''}`}>
        <div>
        <div className="flex items-center gap-4">
          {feature.illustration ? (
            <img src={feature.illustration} alt="" className="size-20 shrink-0" />
          ) : (
            <span className="icon-tile size-14 bg-base-100"><feature.Icon size={28} stroke={1.9} /></span>
          )}
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">{feature.name}</h1>
            <span className="badge badge-secondary mt-1 gap-1 border-ink">
              <IconTool size={14} />
              開發中
            </span>
          </div>
        </div>
        <p className="lead mt-6">{feature.summary}</p>
        <p className="mt-2 text-ink/75">這個功能還在製作中，完成後會在這裡開放。</p>
        {feature.planned && (
          <>
            <h2 className="mt-8 text-lg font-bold">預計會有</h2>
            <ul className="mt-3 space-y-2.5">
              {feature.planned.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <IconCheck size={20} className="mt-0.5 shrink-0 text-primary" stroke={2.4} />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <BackHome />
          <Link to="/tests" className="btn btn-primary">先去做職能測驗</Link>
        </div>
        </div>
        {feature.scene && <img src={feature.scene} alt="" className="mx-auto w-full max-w-xs lg:max-w-none" />}
      </div>
    </div>
  );
}

function AccessPage({ feature }: { feature: FeatureModule }) {
  return (
    <div className="mx-auto max-w-xl">
      <div className="card-line p-6 text-center md:p-8">
        <IconLock size={36} className="mx-auto" stroke={1.8} />
        <h1 className="mt-4 text-2xl font-bold">{feature.name}需要{feature.access === 'paid' ? '付費方案' : '登入會員'}</h1>
        <p className="mt-3 text-ink/70">會員功能還在製作中。</p>
        <div className="mt-6"><BackHome /></div>
      </div>
    </div>
  );
}

export function AccountPage() {
  const { user, accountsEnabled } = useAuth();
  return (
    <div className="mx-auto max-w-xl">
      <Crumbs items={[{ label: '首頁', to: '/' }, { label: '帳號' }]} />
      <div className="card-line p-6 md:p-8">
        <div className="flex items-center gap-4">
          <span className="icon-tile size-14 bg-base-100">
            <IconUserCircle size={30} stroke={1.8} />
          </span>
          <div>
            <h1 className="text-2xl font-bold">{user.displayName}</h1>
            <p className="text-sm text-muted">目前以訪客身分使用</p>
          </div>
        </div>
        <p className="mt-6 leading-relaxed text-ink/75">
          作答紀錄存在這台裝置的瀏覽器裡。換裝置或清除瀏覽器資料後，紀錄就不會保留。
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={!accountsEnabled}>登入</button>
          <button className="btn bg-base-100" disabled={!accountsEnabled}>註冊</button>
          {!accountsEnabled && <span className="badge badge-ghost border-line text-muted">會員功能開發中</span>}
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl">
      <div className="card-line p-6 text-center md:p-8">
        <img src={searchScene} alt="" className="mx-auto mb-6 w-full max-w-xs" />
        <h1 className="text-2xl font-bold">找不到這個頁面</h1>
        <p className="mt-3 text-ink/70">網址可能打錯了，或這個頁面已經移除。</p>
        <div className="mt-6"><BackHome /></div>
      </div>
    </div>
  );
}
