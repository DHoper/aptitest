import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { IconMenu2, IconUserCircle, IconX } from '@tabler/icons-react';
import { useAuth } from '../core/auth';
import { SITE } from '../config/site';
import { Logo } from './Logo';
import { SvgDefs } from './SvgDefs';
import { StageMenu, StageNav } from './StageNav';


export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user, accountsEnabled } = useAuth();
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
        {/* 導覽列：和內容同寬、置中的白色膠囊，浮在頁面上 */}
        <header className="sticky top-0 z-30 bg-base-200/85 pt-3 pb-2 backdrop-blur">
          <div className="page-wrap px-3 md:px-6">
            <div className="flex h-14 items-center gap-2 rounded-full border-2 border-line bg-base-100 px-3 shadow-[0_3px_0_var(--color-line)]">
              <label htmlFor="nav-drawer" className="btn btn-ghost btn-circle btn-sm lg:hidden" aria-label="開啟選單">
                <IconMenu2 size={22} stroke={1.8} />
              </label>
              <Link to="/" className="shrink-0" aria-label="回首頁">
                <Logo />
              </Link>
              <nav className="ml-6 hidden flex-1 lg:block" aria-label="主要功能">
                <StageNav />
              </nav>
              {!accountsEnabled && (
                <Link to="/tests" className="btn btn-primary btn-sm ml-auto rounded-full px-4">開始練習</Link>
              )}
              {accountsEnabled && (
                <Link to="/account" className="btn btn-sm ml-auto gap-1.5 rounded-full bg-base-100" aria-label="帳號">
                  <IconUserCircle size={18} stroke={1.8} />
                  <span className="hidden sm:inline">{user.displayName}</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="page-wrap flex-1 px-4 pt-6 pb-10 sm:pt-8 md:px-6 md:pt-10 md:pb-14 2xl:pt-12">
          <Outlet />
        </main>

        <footer className="border-t-2 border-line">
          <div className="page-wrap flex flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted md:px-6">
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
          <StageMenu />
          {accountsEnabled && (
            <ul className="menu mt-2 w-full border-t-2 border-line p-0 pt-2 text-base">
              <li>
                <NavLink to="/account" className={({ isActive }) => (isActive ? 'menu-active' : '')}>
                  <IconUserCircle size={20} stroke={1.8} />
                  帳號
                </NavLink>
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
