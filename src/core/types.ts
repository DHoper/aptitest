import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import type { StageKey } from './stages';

/**
 * 使用權限。現在所有功能都是 free；之後開放會員或付費時，只要改功能的 access，
 * 不用動版面或路由。
 */
export type Access = 'free' | 'member' | 'paid';

/** available：可以使用；building：開發中，點進去會顯示開發中頁面 */
export type FeatureStatus = 'available' | 'building';

export interface NavItem {
  to: string;
  label: string;
  Icon: ComponentType<IconProps>;
}

export interface IconProps {
  size?: number | string;
  stroke?: number;
}

/**
 * 功能模組。網站上每一個功能區（職能測驗、模擬面試…）都是一個模組，
 * 各自放在 src/features/<id>/，在 src/features/registry.ts 登記一次就會出現在導覽、首頁與路由。
 */
export interface FeatureModule {
  /** 網址用的代號，定了就不要改，例如 'tests' → #/tests */
  id: string;
  /** 導覽與標題用的名稱 */
  name: string;
  /** 一句話說明，顯示在首頁卡片 */
  summary: string;
  /** 所屬的求職階段（導覽列和首頁依此分組） */
  stage: StageKey;
  /** 開發中頁面列出的預計內容 */
  planned?: string[];
  status: FeatureStatus;
  access: Access;
  /** 導覽列用的線條小圖示 */
  Icon: ComponentType<IconProps>;
  /** 首頁卡片與開發中頁面用的插圖（圖片網址） */
  illustration?: string;
  /** 人物場景插圖（開發中頁面等大版面用） */
  scene?: string;
  /** 側欄與手機導覽的項目。沒有設定時以功能本身（/<id>）當成一個項目 */
  nav?: NavItem[];
  /** 模組自己的子路由（相對於 /<id>） */
  routes?: RouteObject[];
}

/**
 * 職業模組。介面與內建內容都是通用的；特定職業（例如業務、行政、工程）
 * 的內容以職業模組的方式掛接，提供給各功能使用。
 * contributes 的 key 是功能模組 id，內容格式由該功能自己定義。
 */
export interface TrackModule {
  id: string;
  name: string;
  summary: string;
  status: FeatureStatus;
  contributes: Partial<Record<string, unknown>>;
}
