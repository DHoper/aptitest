import { Link, Outlet } from 'react-router';
import { IconCheck, IconLock, IconTool } from '@tabler/icons-react';
import type { FeatureModule } from '../core/types';
import { useAuth } from '../core/auth';
import { Empty, Page, Panel } from '../ui/page';
import searchScene from '../assets/scenes/search.webp';
import { STAGES } from '../core/stages';

/** 依功能狀態與權限，決定顯示功能內容、開發中頁面或登入提示 */
export function FeatureGate({ feature }: { feature: FeatureModule }) {
  const { canUse } = useAuth();
  if (feature.status === 'building') return <BuildingPage feature={feature} />;
  if (!canUse(feature.access)) return <AccessPage feature={feature} />;
  return <Outlet />;
}

export function BuildingPage({ feature }: { feature: FeatureModule }) {
  const stage = STAGES.find((x) => x.key === feature.stage)?.name ?? '';
  return (
    <Page title={feature.name} sub={`${stage}・開發中`}>
      <Panel>
        <div className={feature.scene ? 'grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_16rem]' : ''}>
          <div>
            <div className="flex items-center gap-4">
              {feature.illustration && <img src={feature.illustration} alt="" className="size-16 shrink-0" />}
              <div>
                <span className="badge badge-secondary gap-1 border-ink"><IconTool size={14} />開發中</span>
                <p className="lead mt-2">{feature.summary}</p>
              </div>
            </div>
            {feature.planned && (
              <div className="well mt-6">
                <p className="font-semibold">預計內容</p>
                <ul className="mt-2 space-y-2">
                  {feature.planned.map((p) => (
                    <li key={p} className="flex gap-2.5 text-[0.9375rem]">
                      <IconCheck size={20} className="mt-0.5 shrink-0 text-primary" stroke={2.4} />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/tests/mock" className="btn btn-primary">先做模擬考</Link>
              <Link to="/dashboard" className="btn bg-base-100">回總覽</Link>
            </div>
          </div>
          {feature.scene && <img src={feature.scene} alt="" className="mx-auto hidden w-full max-w-64 md:block" />}
        </div>
      </Panel>
    </Page>
  );
}

function AccessPage({ feature }: { feature: FeatureModule }) {
  return (
    <Page title={feature.name}>
      <Panel>
        <div className="py-6 text-center">
          <IconLock size={36} className="mx-auto" stroke={1.8} />
          <p className="mt-4 text-xl font-bold">需要{feature.access === 'paid' ? '付費方案' : '登入會員'}</p>
          <Link to="/dashboard" className="btn mt-6 bg-base-100">回總覽</Link>
        </div>
      </Panel>
    </Page>
  );
}

export function NotFoundPage() {
  return (
    <Page title="找不到頁面">
      <Panel>
        <Empty art={searchScene} title="網址有誤，或頁面已移除。" action={<Link to="/dashboard" className="btn btn-primary">回總覽</Link>} />
      </Panel>
    </Page>
  );
}
