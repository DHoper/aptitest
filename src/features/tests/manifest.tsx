import { IconChartBar, IconClipboardCheck, IconClipboardList, IconPencil, IconUserSearch } from '@tabler/icons-react';
import { Navigate, useParams, useSearchParams } from 'react-router';
import { AptitudePage } from './aptitude/AptitudePage';
import { PersonalityPage } from './personality/PersonalityPage';
import type { FeatureModule } from '../../core/types';
import { MockHub } from './MockHub';
import { PracticeHub } from './PracticeHub';
import { HistoryPage } from './HistoryPage';
import { MockPage } from './MockPage';
import { PracticePage } from './PracticePage';
import { ResultPage } from './ResultPage';
import testsArt from '../../assets/icons/tests.webp';

/** 舊網址：#/tests?tab=… 與 #/tests/<項目> */
function TestsIndex() {
  const [p] = useSearchParams();
  const tab = p.get('tab');
  if (tab === 'practice' || tab === 'aptitude' || tab === 'personality' || tab === 'history') return <Navigate to={`/tests/${tab}`} replace />;
  // 有指定考卷才去模擬考，否則預設進分項練習（比較常用）
  if (p.get('exam')) return <Navigate to={`/tests/mock?exam=${p.get('exam')}`} replace />;
  return <Navigate to="/tests/practice" replace />;
}
function OldSection() {
  const { section = '' } = useParams();
  return <Navigate to={`/tests/practice/${section}`} replace />;
}

export const tests: FeatureModule = {
  id: 'tests',
  stage: 'written',
  name: '職能測驗',
  summary: '語文、數理、空間、知覺速度、邏輯、記憶等能力測驗，以及適性問卷。',
  status: 'available',
  access: 'free',
  Icon: IconClipboardCheck,
  illustration: testsArt,
  nav: [
    { to: '/tests/practice', label: '分項練習', Icon: IconPencil },
    { to: '/tests/mock', label: '模擬考', Icon: IconClipboardCheck },
    { to: '/tests/aptitude', label: '適性問卷', Icon: IconClipboardList },
    { to: '/tests/personality', label: '人格類型', Icon: IconUserSearch },
    { to: '/tests/history', label: '成績紀錄', Icon: IconChartBar },
  ],
  routes: [
    { index: true, element: <TestsIndex /> },
    { path: 'mock', element: <MockHub /> },
    { path: 'mock/:target', element: <MockPage /> },
    { path: 'practice', element: <PracticeHub /> },
    { path: 'practice/:section', element: <PracticeHub /> },
    { path: 'practice/:section/:level', element: <PracticePage /> },
    { path: 'history', element: <HistoryPage /> },
    { path: 'result', element: <ResultPage /> },
    { path: 'aptitude', element: <AptitudePage /> },
    { path: 'personality', element: <PersonalityPage /> },
    { path: ':section', element: <OldSection /> },
  ],
};
