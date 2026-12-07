/**
 * 網站與 AI 後端（worker/）之間的資料格式。兩邊都引用這個檔案，改格式只改這裡。
 * 後端只接受這些結構化的欄位，提示詞寫在後端，前端不能送任意提示詞。
 */

export type TrackId = 'general' | 'fab';
export type Seniority = 'fresh' | 'experienced';
export type InterviewKind = 'manager' | 'hr';
/** 面試官風格：親切、一般、嚴謹（追問較多） */
export type InterviewStyle = 'easy' | 'normal' | 'strict';

/** 使用者的應徵資料（存在瀏覽器） */
export interface Profile {
  /** 應徵職務，例如「設備工程師」「生產技術員」「行政助理」 */
  role: string;
  track: TrackId;
  seniority: Seniority;
  /** 履歷內容（上傳的檔案轉成文字，或直接貼上） */
  resume: string;
  /** 應徵職缺的內容（工作內容、條件），從職缺頁面複製貼上 */
  job: string;
}

// ---------- 應答練習：單題回饋 ----------
export interface AnswerFeedbackRequest {
  profile: Profile;
  question: string;
  /** 題庫裡這題面試官想確認的事（自訂題目時可空白） */
  intent?: string;
  answer: string;
}

export interface Dim {
  key: string;
  name: string;
  score: number;
  comment: string;
}

export interface AnswerFeedback {
  /** 1～5 */
  overall: number;
  verdict: string;
  dims: Dim[];
  strengths: string[];
  improve: string[];
  /** 依原意改寫的回答；缺少的資訊用【　】標示 */
  revised: string;
  followups: string[];
}

// ---------- 模擬面試 ----------
export interface Turn {
  q: string;
  a: string;
  followUp: boolean;
  /** 收尾時「你有沒有什麼想問我們的？」這一輪 */
  reverse?: boolean;
}

export interface InterviewSetup {
  kind: InterviewKind;
  /** 沒有設定時為 normal */
  style?: InterviewStyle;
  /** 主問題數（不含追問） */
  total: number;
}

export interface TurnRequest {
  profile: Profile;
  setup: InterviewSetup;
  turns: Turn[];
  /** 開場時 AI 依履歷與職缺排好的主問題方向，之後每次都帶回來 */
  plan?: string[];
}

export type TurnResponse =
  | { done: true; /** 面試官的結語 */ closing?: string }
  | { done: false; question: string; followUp: boolean; reverse?: boolean; plan?: string[] };

export interface ReportRequest {
  profile: Profile;
  setup: InterviewSetup;
  turns: Turn[];
}

export interface InterviewReport {
  overall: number;
  summary: string;
  dims: Dim[];
  /** 如果這是真的面試，會不會進下一關（舊紀錄沒有） */
  verdict?: string;
  /** 表現好的地方（舊紀錄沒有） */
  strengths?: string[];
  /** score、sample 舊紀錄沒有；sample 是依原意整理的示範回答 */
  questions: { comment: string; better: string; score?: number; sample?: string }[];
  next: string[];
}

/** 長度上限：前端限制輸入，後端也會再檢查一次 */
export const LIMITS = {
  answer: 1500,
  role: 40,
  resume: 3000,
  job: 1500,
  question: 300,
  turns: 24,
  total: { min: 3, max: 8 },
} as const;
