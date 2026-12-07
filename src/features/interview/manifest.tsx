import { IconMessages, IconMicrophone } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { AnswersPage } from './AnswersPage';
import { InterviewHome } from './InterviewHome';
import { InterviewReportPage } from './InterviewReport';
import { InterviewRun } from './InterviewRun';
import interviewArt from '../../assets/icons/interview.webp';
import practiceArt from '../../assets/icons/practice.webp';
import interviewScene from '../../assets/scenes/interview.webp';
import practiceScene from '../../assets/scenes/practice.webp';

export const answers: FeatureModule = {
  id: 'answers',
  stage: 'interview',
  name: '應答練習',
  summary: '常見面試題逐題作答，AI 依應徵職務給回饋與修改建議。',
  status: 'available',
  access: 'free',
  Icon: IconMessages,
  illustration: practiceArt,
  scene: practiceScene,
  routes: [
    { index: true, element: <AnswersPage /> },
    { path: ':qid', element: <AnswersPage /> },
  ],
};

export const interview: FeatureModule = {
  id: 'interview',
  stage: 'interview',
  name: '模擬面試',
  summary: 'AI 擔任面試官，依經歷與應徵職務提問並追問，結束後逐題回饋。',
  status: 'available',
  access: 'free',
  Icon: IconMicrophone,
  illustration: interviewArt,
  scene: interviewScene,
  routes: [
    { index: true, element: <InterviewHome /> },
    { path: 'run', element: <InterviewRun /> },
    { path: 'report/:id', element: <InterviewReportPage /> },
  ],
};
