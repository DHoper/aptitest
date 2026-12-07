import { IconFileSearch } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { ResumePage } from './ResumePage';
import resumeArt from '../../assets/icons/resume.webp';
import searchScene from '../../assets/scenes/search.webp';

export const resume: FeatureModule = {
  id: 'resume',
  stage: 'resume',
  name: '履歷健檢',
  summary: '對照職缺檢查履歷，逐段給修改建議，並列出面試官可能追問的內容。',
  status: 'available',
  access: 'free',
  Icon: IconFileSearch,
  illustration: resumeArt,
  scene: searchScene,
  routes: [{ index: true, element: <ResumePage /> }],
};
