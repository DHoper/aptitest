import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { IconChevronLeft, IconChevronRight, type Icon } from '@tabler/icons-react';

/*
 * 全站共用的版面元件。間距與層次規則：
 *   頁面標題 → 內容：mt-8；頁面內各區塊之間：space-y-12（md 以上 14）
 *   區塊標題 → 區塊內容：mt-5
 *   卡片內距：p-5，md 以上 p-7
 *   三個層次：頁面底色（0）→ 白色面板或卡片（1）→ 面板內的灰底區塊或選項（2）
 *   對齊規則：對齊的是「文字」而不是「外框」。直接放在底色上的文字（路徑、標題、說明）
 *   往內縮一個卡片內距（.text-inset），和卡片裡的文字同一條左緣；外框則向外多出一個內距。
 *   卡片內不同組之間：gap-6；同一組內：gap-2～3
 *   所有文字段落最寬 40em，避免一行太長
 */

/** 頁面標題：h1 加一段說明 */
export function PageHeader({ title, lead, eyebrow, children }: { title: ReactNode; lead?: ReactNode; eyebrow?: ReactNode; children?: ReactNode }) {
  return (
    <header className="text-inset">
      {eyebrow && <div className="mb-3">{eyebrow}</div>}
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      {lead && <p className="lead mt-3">{lead}</p>}
      {children}
    </header>
  );
}

/** 區塊標題：h2、說明、右側可放一個動作 */
export function SectionHead({ title, desc, action, id }: { title: ReactNode; desc?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="text-inset flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 id={id} className="text-xl font-bold md:text-2xl">{title}</h2>
        {desc && <p className="desc mt-1.5">{desc}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** 一列小資訊：題數、時間等。圖示與文字同高、同基準線 */
export function MetaRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium ${className}`}>{children}</div>;
}
export function Meta({ icon: I, children }: { icon?: Icon; children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 leading-none tabular-nums">
      {I && <I size={16} stroke={2} className="shrink-0" />}
      {children}
    </span>
  );
}

/** 一組選項的標題（fieldset 的 legend） */
export function FieldLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <legend className="mb-2.5 w-full">
      <span className="text-[0.9375rem] font-semibold">{children}</span>
      {hint && <span className="ml-2 text-sm text-muted">{hint}</span>}
    </legend>
  );
}

/**
 * 卡片式選項（單選或複選）。控制項、標題、說明三者的左緣固定：
 * 控制項 20px，與標題第一行垂直置中；說明對齊標題。
 */
export function ChoiceCard({ type = 'radio', name, checked, onChange, title, desc, aside }: {
  type?: 'radio' | 'checkbox'; name?: string; checked: boolean; onChange: (v: boolean) => void;
  title: ReactNode; desc?: ReactNode; aside?: ReactNode;
}) {
  return (
    <label className={`choice ${checked ? 'choice-on' : ''}`}>
      <input
        type={type}
        name={name}
        className={type === 'radio' ? 'radio radio-primary radio-sm' : 'checkbox checkbox-primary checkbox-sm'}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{title}</span>
          {aside && <span className="shrink-0 text-sm text-muted tabular-nums">{aside}</span>}
        </span>
        {desc && <span className="mt-0.5 block text-sm leading-snug text-muted">{desc}</span>}
      </span>
    </label>
  );
}

/** 左邊說明、右邊操作面板的卡片；手機上下排列 */
export function SplitCard({ main, panel, panelWidth = '24rem', className = '', flat = false }: { main: ReactNode; panel: ReactNode; panelWidth?: string; className?: string; flat?: boolean }) {
  // flat：放在白色面板裡時不再畫外框，右側操作區改成灰底的第二層區塊
  if (flat) return (
    <section className={`grid gap-6 lg:grid-cols-[minmax(0,1fr)_var(--panel-w)] lg:gap-8 ${className}`} style={{ ['--panel-w' as string]: panelWidth }}>
      <div className="flex min-w-0 flex-col">{main}</div>
      <div className="sub-surface">{panel}</div>
    </section>
  );
  return (
    <section
      className={`card-line grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_var(--panel-w)] ${className}`}
      style={{ ['--panel-w' as string]: panelWidth }}
    >
      <div className="flex flex-col justify-center p-5 md:p-7">{main}</div>
      <div className="border-t-2 border-line bg-base-200/50 p-5 md:p-7 lg:border-t-0 lg:border-l-2">{panel}</div>
    </section>
  );
}

/** 進度條：寬度變化有過渡 */
export function ProgressBar({ value, max, tone = 'primary', className = '' }: { value: number; max: number; tone?: 'primary' | 'success' | 'error'; className?: string }) {
  const w = max ? Math.min(100, (value / max) * 100) : 0;
  const color = tone === 'success' ? 'bg-success' : tone === 'error' ? 'bg-error' : 'bg-primary';
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-base-300/70 ${className}`} aria-hidden>
      <div className={`h-full rounded-full transition-[width] duration-300 ease-out ${color}`} style={{ width: `${w}%` }} />
    </div>
  );
}

/**
 * 頁面位置與返回。手機只顯示「‹ 上一層」，平板以上顯示完整路徑。
 * items 最後一項是目前頁面（不可點）。
 */
export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  const parent = [...items].reverse().find((x) => x.to);
  return (
    <nav aria-label="目前位置" className="text-inset mb-5 text-sm md:mb-6">
      {parent && (
        <Link to={parent.to!} className="inline-flex items-center gap-1 rounded-field py-1 pr-2 font-medium text-ink/70 hover:text-ink sm:hidden">
          <IconChevronLeft size={18} stroke={2} />{parent.label}
        </Link>
      )}
      <ol className="hidden flex-wrap items-center gap-1.5 text-muted sm:flex">
        {items.map((x, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <IconChevronRight size={14} stroke={2} className="text-line" aria-hidden />}
            {x.to ? <Link to={x.to} className="font-medium text-ink/70 underline-offset-4 hover:text-ink hover:underline">{x.label}</Link> : <span aria-current="page" className="text-ink">{x.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** 分頁標籤：底線樣式，手機可左右滑動 */
export function Tabs<K extends string>({ items, value, onChange, label }: {
  items: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void; label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="tabs-line flex gap-1 overflow-x-auto border-b-2 border-line">
      {items.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={`relative -mb-0.5 flex shrink-0 items-center gap-1.5 border-b-[3px] px-3 pt-2 pb-2.5 text-[0.9375rem] font-semibold transition-colors md:px-4 ${on ? 'border-ink text-ink' : 'border-transparent text-ink/55 hover:text-ink'}`}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && <span className="rounded-full bg-base-300 px-1.5 text-xs tabular-nums text-ink/70">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 小型分段切換（例如產業篩選） */
export function Segmented<K extends string>({ items, value, onChange, label }: {
  items: { key: K; label: string }[]; value: K; onChange: (k: K) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-field border-2 border-line bg-base-100 p-1">
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="radio"
          aria-checked={t.key === value}
          onClick={() => onChange(t.key)}
          className={`rounded-[0.55rem] px-3.5 py-1.5 text-sm font-semibold transition-colors ${t.key === value ? 'bg-ink text-white' : 'text-ink/65 hover:bg-base-200 hover:text-ink'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
