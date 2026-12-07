import { IconClipboardCheck } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { TestsHome } from './TestsHome';
import { SectionPage } from './SectionPage';
import testsArt from '../../assets/icons/tests.webp';

export const tests: FeatureModule = {
  id: 'tests',
  name: '職能測驗',
  summary: '企業常用的能力測驗：語文、數理、空間、知覺速度、邏輯、記憶，限時作答。',
  status: 'available',
  access: 'free',
  Icon: IconClipboardCheck,
  illustration: testsArt,
  routes: [
    { index: true, element: <TestsHome /> },
    { path: ':section', element: <SectionPage /> },
  ],
};
