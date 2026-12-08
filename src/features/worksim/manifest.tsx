import { IconBriefcase } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { WorkHub } from './WorkHub';
import { WorkPage } from './WorkPage';
import worksimArt from '../../assets/icons/worksim.webp';

export const worksim: FeatureModule = {
  id: 'worksim',
  stage: 'written',
  name: '工作實作',
  summary: '模擬實際工作任務：資料核對、工作排序、報表計算，交卷立即看到對錯與參考做法。',
  status: 'available',
  access: 'free',
  Icon: IconBriefcase,
  illustration: worksimArt,
  routes: [
    { index: true, element: <WorkHub /> },
    { path: ':task', element: <WorkPage /> },
  ],
};
