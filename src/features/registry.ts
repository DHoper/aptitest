import type { FeatureModule } from '../core/types';
import { tests } from './tests/manifest';
import { interview, practice, resume, worksim } from './building';

/**
 * 功能模組登記處。新增功能：在 src/features/<id>/ 建立 manifest，然後加到這個陣列。
 * 陣列順序就是導覽列與首頁的順序。
 */
export const FEATURES: FeatureModule[] = [tests, interview, practice, resume, worksim];

export const featureOf = (id: string) => FEATURES.find((f) => f.id === id);
