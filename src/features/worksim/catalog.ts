import { IconArrowsSort, IconChecklist, IconTable } from '@tabler/icons-react';
import type { ComponentType } from 'react';
import type { TaskProps } from './tasks';
import { CheckTaskView, OrderTaskView, StockTaskView } from './tasks';

/** 工作實作的任務。題目由程式產生、由程式評分，每次都是新的一份 */
export interface WorkTask {
  id: string;
  name: string;
  role: string;
  summary: string;
  /** 情境說明，作答頁最上方 */
  brief: string;
  minutes: number;
  Icon: typeof IconTable;
  View: ComponentType<TaskProps>;
}

export const TASKS: WorkTask[] = [
  {
    id: 'check', name: '資料核對', role: '採購、倉管、行政',
    summary: '把廠商的出貨明細和公司的採購單逐格比對，找出寫錯的地方。',
    brief: '你是採購助理。廠商剛送來出貨明細，請和公司的採購單逐格核對，找出所有不一樣的地方，避免收錯貨或付錯錢。',
    minutes: 4, Icon: IconChecklist, View: CheckTaskView,
  },
  {
    id: 'order', name: '工作排序', role: '行政、助理、客服',
    summary: '今天有六件事要做，有的要等別的做完，排出每件都趕得上的順序。',
    brief: '你是行政助理，今天 9:00 開始工作，一次只能做一件事。以下是今天要完成的工作，請排出每一件都能在時間內完成的順序。',
    minutes: 5, Icon: IconArrowsSort, View: OrderTaskView,
  },
  {
    id: 'stock', name: '報表計算', role: '倉管、行政、門市',
    summary: '看懂庫存表，算出期末庫存、找出要補貨的品項、加總出貨量。',
    brief: '你負責管理辦公用品。主管請你看本月的庫存表，回答三個問題。可以用計算機。',
    minutes: 5, Icon: IconTable, View: StockTaskView,
  },
];
export const taskOf = (id: string | undefined) => TASKS.find((t) => t.id === id);
