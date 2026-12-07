import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { IconMenu2, IconUserCircle, IconX } from '@tabler/icons-react';
import { FEATURES } from '../features/registry';
import { useAuth } from '../core/auth';
import { SITE } from '../config/site';
import { Logo } from './Logo';
import { SvgDefs } from './SvgDefs';

function StatusBadge({ building }: { building: boolean }) {
  return building ? <span className="badge badge-ghost badge-xs border-line text-muted">開發中</span> : null;
}

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <div className="drawer">
      <SvgDefs />
      <input id="nav-drawer" type="checkbox" className="drawer-toggle" checked={open} onChange={(e) => setOpen(e.target.checked)} />

      <div className="drawer-content flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b-2 border-line bg-base-200/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 md:px-6">
            <label htmlFor="nav-drawer" className="btn btn-ghost btn-square btn-sm -ml-1 lg:hidden" aria-label="開啟選單">
              <IconMenu2 size={22} stroke={1.8} />
            </label>
            <Link to="/" className="shrink-0" aria-label="回首頁">
              <Logo />
            </Link>

            <nav className="ml-4 hidden flex-1 lg:block" aria-label="主要功能">
              <ul className="menu menu-horizontal gap-1 p-0">
                {FEATURES.map((f) => (
                  <li key={f.id}>
                    <NavLink to={`/${f.id}`} className={({ isActive }) => (isActive ? 'menu-active font-semibold' : '')}>
                      {f.name}
                      <StatusBadge building={f.status === 'building'} />
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="ml-auto flex items-center gap-1">
              <Link to="/account" className="btn btn-ghost btn-sm gap-1.5" aria-label="帳號">
                <IconUserCircle size={20} stroke={1.8} />
                <span className="hidden sm:inline">{user.displayName}</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8 md:px-6 md:py-12">
          <Outlet />
        </main>

        <footer className="border-t-2 border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted md:px-6">
            <span>{SITE.name}　版本 {SITE.version}</span>
            <span>測驗題目由程式依規則產生並自動檢查，僅供練習參考。</span>
          </div>
        </footer>
      </div>

      <div className="drawer-side z-40">
        <label htmlFor="nav-drawer" className="drawer-overlay" aria-label="關閉選單" />
        <div className="min-h-full w-72 max-w-[85vw] border-r-2 border-ink bg-base-100 p-4">
          <div className="mb-4 flex items-center justify-between">
            <Logo />
            <label htmlFor="nav-drawer" className="btn btn-ghost btn-square btn-sm" aria-label="關閉選單">
              <IconX size={20} />
            </label>
          </div>
          <ul className="menu w-full gap-1 p-0 text-base">
            <li>
              <NavLink to="/" end className={({ isActive }) => (isActive ? 'menu-active' : '')}>首頁</NavLink>
            </li>
            {FEATURES.map((f) => (
              <li key={f.id}>
                <NavLink to={`/${f.id}`} className={({ isActive }) => (isActive ? 'menu-active' : '')}>
                  <f.Icon size={20} stroke={1.8} />
                  {f.name}
                  <StatusBadge building={f.status === 'building'} />
                </NavLink>
              </li>
            ))}
            <li className="mt-2 border-t-2 border-line pt-2">
              <NavLink to="/account" className={({ isActive }) => (isActive ? 'menu-active' : '')}>
                <IconUserCircle size={20} stroke={1.8} />
                帳號
              </NavLink>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
