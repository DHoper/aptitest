import { IconLayoutDashboard } from '@tabler/icons-react';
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
export interface NavGroup { title?: string; items: NavLinkItem[] }

/**
 * 側欄的完整結構：總覽，接著依求職階段分組。各功能自己的子項目由功能模組的 nav 提供。
 * 用函式在第一次使用時才建立，避免和功能模組互相引用時還沒載入完成。
 */
let cache: NavGroup[] | null = null;
export const getNav = (): NavGroup[] => (cache ??= [
  { items: [{ to: '/dashboard', label: '總覽', Icon: IconLayoutDashboard }] },
  ...FEATURES_BY_STAGE.map(({ stage, features }) => ({
    title: stage.name,
    items: features.flatMap((f): NavLinkItem[] =>
      f.nav && f.status === 'available'
        ? f.nav.map((n) => ({ ...n }))
        : [{ to: `/${f.id}`, label: f.name, Icon: f.Icon, soon: f.status === 'building' }],
    ),
  })),
]);

const pick = (to: string) => getNav().flatMap((g) => g.items).find((x) => x.to === to);

/** 手機底部的分頁列：最常用的四項，其餘放在「更多」 */
export const getTabs = (): NavLinkItem[] => ['/dashboard', '/tests/mock', '/tests/practice', '/tests/aptitude'].map(pick).filter((x): x is NavLinkItem => !!x);
