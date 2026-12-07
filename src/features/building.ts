import { IconBriefcase, IconFileSearch, IconMessages, IconMicrophone } from '@tabler/icons-react';
import type { FeatureModule } from '../core/types';
import interviewArt from '../assets/icons/interview.webp';
import practiceArt from '../assets/icons/practice.webp';
import resumeArt from '../assets/icons/resume.webp';
import worksimArt from '../assets/icons/worksim.webp';
import interviewScene from '../assets/scenes/interview.webp';
import practiceScene from '../assets/scenes/practice.webp';

// 開發中的功能。內容做好後，把 status 改成 'available' 並加上 routes。

export const interview: FeatureModule = {
  id: 'interview',
  stage: 'interview',
  name: '模擬面試',
  summary: '以口語回答面試問題，題目依經歷與應徵職務調整。',
  planned: ['語音作答，模擬實際面試', '依經歷與應徵職務提問並追問', '結束後提供逐題回饋'],
  status: 'building',
  access: 'free',
  Icon: IconMicrophone,
  illustration: interviewArt,
  scene: interviewScene,
};

export const practice: FeatureModule = {
  id: 'practice',
  stage: 'interview',
  name: '應答練習',
  summary: '常見面試題逐題練習，並取得回答建議。',
  planned: ['常見面試題，例如自我介紹、離職原因、優缺點', '以文字或語音作答，取得修改建議', '同一題可反覆練習'],
  status: 'building',
  access: 'free',
  Icon: IconMessages,
  illustration: practiceArt,
  scene: practiceScene,
};

export const resume: FeatureModule = {
  id: 'resume',
  stage: 'resume',
  name: '履歷健檢',
  summary: '對照職缺檢視履歷內容，提出修改建議。',
  planned: ['對照職缺，找出履歷缺少的重點', '逐段提出修改建議', '列出面試可能追問的內容'],
  status: 'building',
  access: 'free',
  Icon: IconFileSearch,
  illustration: resumeArt,
};

export const worksim: FeatureModule = {
  id: 'worksim',
  stage: 'written',
  name: '工作實作',
  summary: '模擬實際工作任務，例如資料整理、信件回覆、工作排序。',
  planned: ['通用的辦公室任務情境', '各產業的專屬實作題', '完成後提供參考做法'],
  status: 'building',
  access: 'free',
  Icon: IconBriefcase,
  illustration: worksimArt,
};
