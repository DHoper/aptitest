import { IconTable } from '@tabler/icons-react';
import type { FeatureModule } from '../../core/types';
import { ExcelHub } from './ExcelHub';
import { ExcelDrill } from './ExcelDrill';
import art from '../../assets/icons/excel/xl-lookup.webp';

export const excel: FeatureModule = {
  id: 'excel',
  stage: 'skills',
  name: 'Excel 練習',
  summary: '一次練一個 Excel 技能：查表、條件統計、日期、文字處理…看懂語法馬上做一題，做完立刻檢查。需用電腦練習。',
  status: 'available',
  access: 'free',
  Icon: IconTable,
  illustration: art,
  routes: [
    { index: true, element: <ExcelHub /> },
    { path: ':skill', element: <ExcelDrill /> },
  ],
};
