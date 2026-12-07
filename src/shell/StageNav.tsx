import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { IconChevronDown } from '@tabler/icons-react';
import { FEATURES_BY_STAGE } from '../features/registry';

/** 桌機導覽列：每個求職階段一個下拉選單 */
export function StageNav() {
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  const current = loc.pathname.split('/')[1];

  useEffect(() => setOpen(null), [loc.pathname]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);

  return (
    <div ref={ref} className="flex items-center gap-1">
      {FEATURES_BY_STAGE.map(({ stage, features }) => {
        const active = features.some((f) => f.id === current);
        const isOpen = open === stage.key;
        return (
          <div key={stage.key} className="relative">
            <button
              type="button"
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[0.9375rem] font-medium transition-colors ${active ? 'bg-ink text-white' : 'text-ink/75 hover:bg-base-200 hover:text-ink'}`}
              aria-expanded={isOpen}
              aria-haspopup="true"
              onClick={() => setOpen(isOpen ? null : stage.key)}
            >
              {stage.name}
              <IconChevronDown size={15} stroke={2} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="pop-in absolute top-full left-0 z-40 mt-4 w-80 rounded-box border-2 border-ink bg-base-100 p-2 shadow-[0_4px_0_var(--color-ink)]" role="menu">
                <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">{stage.summary}</p>
                {features.map((f) => (
                  <NavLink
                    key={f.id}
                    to={`/${f.id}`}
                    role="menuitem"
                    className={({ isActive }) => `flex items-start gap-3 rounded-field px-3 py-2.5 transition-colors hover:bg-base-200 ${isActive ? 'bg-primary/10' : ''}`}
                  >
                    {f.illustration ? <img src={f.illustration} alt="" className="size-10 shrink-0" /> : <f.Icon size={24} />}
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-semibold">
                        {f.name}
                        {f.status === 'building' && <span className="badge badge-ghost badge-xs border-line text-muted">開發中</span>}
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-muted">{f.summary}</span>
                    </span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 手機選單：依階段分組 */
export function StageMenu() {
  return (
    <ul className="menu w-full gap-0.5 p-0 text-base">
      <li><NavLink to="/" end className={({ isActive }) => (isActive ? 'menu-active' : '')}>首頁</NavLink></li>
      {FEATURES_BY_STAGE.map(({ stage, features }) => (
        <li key={stage.key}>
          <h2 className="menu-title mt-2 font-sans text-sm">{stage.name}</h2>
          <ul>
            {features.map((f) => (
              <li key={f.id}>
                <NavLink to={`/${f.id}`} className={({ isActive }) => (isActive ? 'menu-active' : '')}>
                  <f.Icon size={20} stroke={1.8} />
                  {f.name}
                  {f.status === 'building' && <span className="badge badge-ghost badge-xs border-line text-muted">開發中</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

