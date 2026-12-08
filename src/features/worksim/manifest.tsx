import { IconBriefcase } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { WorkHub } from './WorkHub';
import { WorkExam } from './WorkExam';
import worksimArt from '../../assets/icons/worksim.webp';

export const worksim: FeatureModule = {
  id: 'worksim',
  stage: 'written',
  name: '工作實作',
  summary: 'Excel 實作測驗：在網頁裡的試算表輸入公式完成報表，依公式與結果評分。需用電腦作答。',
  status: 'available',
  access: 'free',
  Icon: IconBriefcase,
  illustration: worksimArt,
  routes: [
    { index: true, element: <WorkHub /> },
    { path: ':paper', element: <WorkExam /> },
  ],
};
