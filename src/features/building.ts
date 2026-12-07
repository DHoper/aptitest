import { IconBriefcase, IconFileSearch } from '@tabler/icons-react';
import type { FeatureModule } from '../core/types';
import resumeArt from '../assets/icons/resume.webp';
import worksimArt from '../assets/icons/worksim.webp';

// 開發中的功能。內容做好後，把 status 改成 'available' 並加上 routes。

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
