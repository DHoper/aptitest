import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { IconChevronLeft } from '@tabler/icons-react';
import { LogoMark } from '../shell/Logo';
import { AccountMenu } from '../shell/AppShell';
import { groupOf } from '../shell/nav';

/*
 * 每一頁共用的版型。
 *
 *   ┌ 頁首列（固定在上方）：返回、標題、這一頁的操作、主要動作 ┐
 *   │ 內容                                                        │
 *   └ 手機：主要動作固定在分頁列上方，不必捲到底才找得到        ┘
 *
 * 層次：頁面底色（灰）→ 面板 .panel（白）→ 面板裡的區塊 .well（淺灰）。
 */
export function Page({ title, sub, back, actions, cta, wide, children }: {
  title: ReactNode;
  /** 標題下的一行說明（桌機顯示） */
  sub?: ReactNode;
  /** 上一層 */
  back?: { to: string; label: string };
  /** 次要操作，放在頁首右側 */
  actions?: ReactNode;
  /** 主要動作：桌機在頁首右側，手機固定在畫面下方 */
  cta?: ReactNode;
  /** 內容較寬的頁面（清單＋內容） */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <header className="page-head">
        <div className={`page-head-inner ${wide ? 'page-wide' : ''}`}>
          {back ? (
            <Link to={back.to} className="page-back" aria-label={`回${back.label}`}>
              <IconChevronLeft size={22} stroke={2} />
              <span className="hidden lg:inline">{back.label}</span>
            </Link>
          ) : (
            <Link to="/" className="lg:hidden" aria-label="網站首頁"><LogoMark size={30} /></Link>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="page-title">{title}</h1>
            {sub && <p className="page-sub">{sub}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          {cta && <div className="hidden shrink-0 lg:block">{cta}</div>}
          <div className="lg:hidden"><AccountMenu compact /></div>
        </div>
        <SubNav />
      </header>
      <main className={`page-body ${wide ? 'page-wide' : ''} ${cta ? 'has-cta' : ''}`}>{children}</main>
      {cta && <div className="page-cta">{cta}</div>}
    </>
  );
}

/** 白色面板，可帶標題列 */
export function Panel({ title, action, children, className = '', bodyClass = '' }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-head">
          {title && <h2 className="panel-title">{title}</h2>}
          {action}
        </div>
      )}
      <div className={`panel-body ${bodyClass}`}>{children}</div>
    </section>
  );
}

/** 空白狀態 */
export function Empty({ art, title, text, action }: { art?: string; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      {art && <img src={art} alt="" className="mb-4 h-28" />}
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** 手機：同一個求職階段裡的其他功能，在頁首下方左右切換（桌機由側欄負責） */
function SubNav() {
  const loc = useLocation();
  const g = groupOf(loc.pathname);
  // 只列已開放的功能（開發中的在「更多」與側欄），手機一行放得下
  const items = g?.items.filter((x) => !x.soon) ?? [];
  if (!g || items.length < 2) return null;
  return (
    <nav className="subnav" aria-label={`${g.title}功能`}>
      {items.map((it) => (
        <NavLink key={it.to} to={it.to} className={({ isActive }) => `subnav-item ${isActive || loc.pathname.startsWith(`${it.to}/`) ? 'subnav-on' : ''}`}>
          {it.label}
        </NavLink>
      ))}
    </nav>
  );
}
