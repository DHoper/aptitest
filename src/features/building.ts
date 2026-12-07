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
  summary: '用說的回答面試官的問題，問題會依你的經歷和應徵的職務調整。',
  planned: ['語音對答，像真的面試一樣用說的', '依你的經歷與應徵職務提問，會追問', '結束後逐題回顧與建議'],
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
  summary: '針對常被問到的面試題目逐題練習，練到回答順口為止。',
  planned: ['常見面試題庫，例如自我介紹、離職原因、優缺點', '寫下或說出回答後，取得具體的修改建議', '可以反覆練同一題'],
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
  summary: '貼上履歷與職缺內容，看哪裡寫得不清楚、哪些經歷應該放前面。',
  planned: ['對照職缺，找出履歷缺少的重點', '逐段提出修改建議', '預測面試官可能會追問的地方'],
  status: 'building',
  access: 'free',
  Icon: IconFileSearch,
  illustration: resumeArt,
};

export const worksim: FeatureModule = {
  id: 'worksim',
  stage: 'written',
  name: '工作實作',
  summary: '模擬工作上的實際任務，例如整理資料、回覆信件、排定優先順序。',
  planned: ['通用的辦公室任務情境', '特定職業的實作題，以職業模組加入', '完成後檢視做法與參考答案'],
  status: 'building',
  access: 'free',
  Icon: IconBriefcase,
  illustration: worksimArt,
};
