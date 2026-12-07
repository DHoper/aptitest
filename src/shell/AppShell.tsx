import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { IconDots, IconInfoCircle, IconUserCircle, IconX } from '@tabler/icons-react';
import { useAuth } from '../core/auth';
import { SITE } from '../config/site';
import { Logo } from './Logo';
import { SvgDefs } from './SvgDefs';
import { getNav, getTabs, type NavLinkItem } from './nav';

/**
 * 網站外殼。
 *   桌機（1024px 以上）：左側固定側欄，右邊是內容。
 *   手機、平板：內容下方固定一排分頁，其餘項目在「更多」。
 *   作答中（專注模式）：側欄與分頁都收起來，畫面只留題目。
 */
const FocusCtx = createContext<(on: boolean) => void>(() => {});

/** 作答畫面呼叫：進入時收起導覽，離開時恢復 */
export function useFocusMode(on = true) {
  const set = useContext(FocusCtx);
  useEffect(() => {
    if (!on) return;
    set(true);
    return () => set(false);
  }, [on, set]);
}

export function AppShell() {
  const [focus, setFocus] = useState(false);
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <FocusCtx.Provider value={setFocus}>
      <SvgDefs />
      <div className={`shell ${focus ? 'shell-focus' : ''}`}>
        {!focus && <Sidebar />}
        <div className="shell-main">
          <Outlet />
          {!focus && <Footer />}
        </div>
        {!focus && <TabBar onMore={() => setMore(true)} moreOpen={more} />}
        {!focus && <MoreSheet open={more} onClose={() => setMore(false)} />}
      </div>
    </FocusCtx.Provider>
  );
}

function NavRow({ item, onClick }: { item: NavLinkItem; onClick?: () => void }) {
  return (
    <NavLink to={item.to} end={item.end} onClick={onClick} className={({ isActive }) => `nav-item ${isActive ? 'nav-on' : ''} ${item.soon ? 'nav-soon' : ''}`}>
      <item.Icon size={20} stroke={1.8} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.soon && <span className="nav-tag">開發中</span>}
    </NavLink>
  );
}

function NavGroups({ onPick }: { onPick?: () => void }) {
  return (
    <>
      {getNav().map((g, i) => (
        <div key={i} className="nav-group">
          {g.title && <p className="nav-title">{g.title}</p>}
          {g.items.map((it) => <NavRow key={it.to} item={it} onClick={onPick} />)}
        </div>
      ))}
    </>
  );
}

function Sidebar() {
  return (
    <aside className="sidebar" aria-label="主要導覽">
      <Link to="/" className="sidebar-logo" aria-label="回首頁"><Logo /></Link>
      <nav className="sidebar-nav"><NavGroups /></nav>
      <div className="sidebar-foot">
        <NavRow item={{ to: '/about', label: '關於本站', Icon: IconInfoCircle }} />
        <AccountMenu up />
      </div>
    </aside>
  );
}

/** 帳號選單：正式版的位置與項目。登入尚未開放，項目保留但不能點 */
export function AccountMenu({ up, compact }: { up?: boolean; compact?: boolean }) {
  const { user, accountsEnabled } = useAuth();
  const close = () => (document.activeElement as HTMLElement | null)?.blur();
  return (
    <div className={`dropdown ${up ? 'dropdown-top' : 'dropdown-end'} ${compact ? '' : 'w-full'}`}>
      <button type="button" tabIndex={0} className={compact ? 'btn btn-ghost btn-circle btn-sm' : 'account-btn'} aria-label="帳號選單" aria-haspopup="menu">
        <IconUserCircle size={compact ? 24 : 26} stroke={1.6} />
        {!compact && (
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-sm font-semibold">{user.displayName}</span>
            <span className="block text-xs text-muted">未登入</span>
          </span>
        )}
      </button>
      <ul tabIndex={0} role="menu" className={`dropdown-content menu z-50 w-60 rounded-box border-2 border-ink bg-base-100 p-2 shadow-[0_4px_0_var(--color-ink)] ${up ? 'mb-2' : 'mt-2'}`}>
        <li className="menu-title text-ink">{user.displayName}<span className="block text-xs font-normal text-muted">紀錄儲存在此瀏覽器</span></li>
        <li><Link to="/tests/history" onClick={close}>成績紀錄</Link></li>
        <li><Link to="/tests/aptitude" onClick={close}>適性問卷結果</Link></li>
        {accountsEnabled ? (
          <li><Link to="/account" onClick={close}>帳號設定</Link></li>
        ) : (
          <li className="menu-disabled"><span className="justify-between">登入／註冊<span className="nav-tag">開發中</span></span></li>
        )}
      </ul>
    </div>
  );
}

function TabBar({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  return (
    <nav className="tabbar" aria-label="主要導覽">
      {getTabs().map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab-item ${isActive && !moreOpen ? 'tab-on' : ''}`}>
          <t.Icon size={22} stroke={1.8} />
          <span>{t.label}</span>
        </NavLink>
      ))}
      <button type="button" className={`tab-item ${moreOpen ? 'tab-on' : ''}`} onClick={onMore} aria-haspopup="dialog" aria-expanded={moreOpen}>
        <IconDots size={22} stroke={1.8} />
        <span>更多</span>
      </button>
    </nav>
  );
}

/** 手機的「更多」：完整導覽，從底部滑出 */
function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal modal-bottom lg:hidden" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-box max-h-[85dvh] border-2 border-ink p-0">
        <div className="flex items-center justify-between border-b-2 border-line px-5 py-3">
          <Logo />
          <button className="btn btn-ghost btn-circle btn-sm" onClick={onClose} aria-label="關閉"><IconX size={22} /></button>
        </div>
        <nav className="px-3 pt-1 pb-3" aria-label="全部功能">
          <NavGroups onPick={onClose} />
          <div className="nav-group">
            <p className="nav-title">其他</p>
            <NavRow item={{ to: '/about', label: '關於本站', Icon: IconInfoCircle }} onClick={onClose} />
          </div>
        </nav>
        <p className="border-t-2 border-line px-5 py-3 text-xs text-muted">© {new Date().getFullYear()} {SITE.name}・成績僅供練習參考</p>
      </div>
    </dialog>
  );
}

/** 頁尾：品牌、依階段分組的功能連結、說明與版權 */
function Footer() {
  const groups = getNav().filter((g) => g.title);
  return (
    <footer className="site-foot">
      <div className="site-foot-inner">
        <div className="site-foot-brand">
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">{SITE.tagline}。題目每次重新產生，作答後立即提供解析。</p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <p className="site-foot-title">{g.title}</p>
            <ul className="mt-2 space-y-1.5">
              {g.items.map((it) => (
                <li key={it.to}>
                  <Link to={it.to} className="site-foot-link">{it.label}{it.soon && <span className="nav-tag ml-2">開發中</span>}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="site-foot-title">說明</p>
          <ul className="mt-2 space-y-1.5">
            <li><Link to="/about" className="site-foot-link">關於本站</Link></li>
            <li><Link to="/tests/history" className="site-foot-link">成績紀錄</Link></li>
          </ul>
        </div>
      </div>
      <div className="site-foot-bottom">
        <div className="site-foot-inner !py-4">
          <span>© {new Date().getFullYear()} {SITE.name}・版本 {SITE.version}</span>
          <span>成績僅供練習參考，不代表任何企業的評分結果。作答紀錄只儲存在此瀏覽器。</span>
        </div>
      </div>
    </footer>
  );
}
