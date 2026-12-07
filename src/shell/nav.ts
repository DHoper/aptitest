import { IconClipboardCheck, IconFileText, IconLayoutDashboard, IconMessages } from '@tabler/icons-react';
import type { ComponentType } from 'react';
import type { IconProps } from '../core/types';
import { FEATURES_BY_STAGE } from '../features/registry';

export interface NavLinkItem {
  to: string;
  label: string;
  Icon: ComponentType<IconProps>;
  /** 開發中：列出但標示，點進去是開發中頁面 */
  soon?: boolean;
  end?: boolean;
}
export interface NavGroup { key: string; title?: string; Icon?: ComponentType<IconProps>; items: NavLinkItem[] }

const STAGE_ICON: Record<string, ComponentType<IconProps>> = { resume: IconFileText, written: IconClipboardCheck, interview: IconMessages };

/**
 * 側欄的完整結構：總覽，接著依求職階段分組。各功能自己的子項目由功能模組的 nav 提供。
 * 用函式在第一次使用時才建立，避免和功能模組互相引用時還沒載入完成。
 */
let cache: NavGroup[] | null = null;
export const getNav = (): NavGroup[] => (cache ??= [
  { key: 'home', items: [{ to: '/dashboard', label: '總覽', Icon: IconLayoutDashboard }] },
  ...FEATURES_BY_STAGE.map(({ stage, features }) => ({
    key: stage.key,
    title: stage.name,
    Icon: STAGE_ICON[stage.key],
    items: features.flatMap((f): NavLinkItem[] =>
      f.nav && f.status === 'available'
        ? f.nav.map((n) => ({ ...n }))
        : [{ to: `/${f.id}`, label: f.name, Icon: f.Icon, soon: f.status === 'building' }],
    ),
  })),
]);

const seg = (p: string) => p.split('/')[1] ?? '';
/** 目前網址屬於哪一個項目：完全符合或是它的子頁；否則找同一段網址開頭的項目（例如 /tests/result 屬於筆試） */
export function itemOf(pathname: string): NavLinkItem | undefined {
  const all = getNav().flatMap((g) => g.items);
  return all.find((x) => pathname === x.to || pathname.startsWith(`${x.to}/`)) ?? all.find((x) => seg(x.to) === seg(pathname));
}
export const groupOf = (pathname: string): NavGroup | undefined => {
  const it = itemOf(pathname);
  return it && getNav().find((g) => g.items.includes(it));
};

export interface Tab { key: string; label: string; to: string; Icon: ComponentType<IconProps> }
/**
 * 手機底部的分頁列：總覽＋每個求職階段一個分頁，和側欄的大類一致。
 * 點階段分頁進入該階段的第一個功能；同一階段的其他功能在頁首下方切換。
 */
export const getTabs = (): Tab[] => getNav().map((g) => {
  const first = g.items.find((x) => !x.soon) ?? g.items[0];
  return { key: g.key, label: g.title ?? first.label, to: first.to, Icon: g.Icon ?? first.Icon };
});
