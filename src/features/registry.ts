import type { FeatureModule } from '../core/types';
import { STAGES, type StageKey } from '../core/stages';
import { tests } from './tests/manifest';
import { worksim } from './worksim/manifest';
import { resume } from './resume/manifest';
import { answers, interview } from './interview/manifest';
import { excel } from './excel/manifest';

/**
 * 功能模組登記處。新增功能：在 src/features/<id>/ 建立 manifest（指定 stage），然後加到這個陣列。
 * 同一階段內，陣列順序就是導覽列與首頁的順序；階段的順序由 STAGES 決定。
 */
export const FEATURES: FeatureModule[] = [resume, tests, worksim, answers, interview, excel];

export const featureOf = (id: string) => FEATURES.find((f) => f.id === id);

/** 依求職階段分組的功能 */
export const FEATURES_BY_STAGE = STAGES.map((stage) => ({ stage, features: FEATURES.filter((f) => f.stage === stage.key) }));
export const stageOfFeature = (id: string): StageKey | undefined => featureOf(id)?.stage;
