import { IconClipboardCheck } from '@tabler/icons-react';
import { AptitudePage } from './aptitude/AptitudePage';
import type { FeatureModule } from '../../core/types';
import { TestsHome } from './TestsHome';
import { SectionPage } from './SectionPage';
import { MockPage } from './MockPage';
import { PracticePage } from './PracticePage';
import { ResultPage } from './ResultPage';
import testsArt from '../../assets/icons/tests.webp';

export const tests: FeatureModule = {
  id: 'tests',
  stage: 'written',
  name: '職能測驗',
  summary: '企業常用的能力測驗：語文、數理、空間、知覺速度、邏輯、記憶，以及情境判斷，另有適性問卷。',
  status: 'available',
  access: 'free',
  Icon: IconClipboardCheck,
  illustration: testsArt,
  routes: [
    { index: true, element: <TestsHome /> },
    { path: 'mock/:target', element: <MockPage /> },
    { path: 'practice/:section/:level', element: <PracticePage /> },
    { path: 'result', element: <ResultPage /> },
    { path: 'aptitude', element: <AptitudePage /> },
    { path: ':section', element: <SectionPage /> },
  ],
};
