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

// ---------- 履歷健檢 ----------
export interface ResumeCheckRequest { profile: Profile }

/** 職缺上的一項要求，履歷有沒有寫到 */
export interface ReqMatch {
  /** 職缺原文（摘錄） */
  req: string;
  status: 'met' | 'partial' | 'missing';
  /** 履歷裡對應的原文；沒寫到時是空字串 */
  quote: string;
  note: string;
}

/** 針對履歷某一段的修改建議 */
export interface ResumeEdit {
  /** 履歷原文 */
  quote: string;
  problem: string;
  /** 改寫後的版本；需要使用者補的地方用【請補充：…】 */
  better: string;
}

export interface ResumeCheck {
  overall: number;
  verdict: string;
  summary: string;
  dims: Dim[];
  /** 沒有提供職缺內容時是空陣列 */
  reqs: ReqMatch[];
  edits: ResumeEdit[];
  /** 建議補上的內容 */
  missing: string[];
  /** 面試官看了這份履歷最可能問的事 */
  questions: { q: string; why: string }[];
}

// ---------- 模擬面試 ----------
export interface Turn {
  q: string;
  a: string;
  /** 面試官已經開始收尾，換求職者提問 */
  reverse?: boolean;
  /** 這次回答和面試完全無關（由後端判斷，前端原樣帶回） */
  off?: boolean;
}

export interface InterviewSetup {
  kind: InterviewKind;
  /** 沒有設定時為 normal */
  style?: InterviewStyle;
}

export interface TurnRequest {
  profile: Profile;
  setup: InterviewSetup;
  turns: Turn[];
}

export type TurnResponse =
  | { done: true; /** 面試官的結語 */ closing: string }
  | { done: false; question: string; reverse: boolean; /** 剛剛那次回答和面試無關 */ off?: boolean };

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
  /** 履歷健檢最少要有幾個字 */
  resumeMin: 80,
  job: 1500,
  question: 300,
  turns: 24,
  /** 一段錄音最長幾秒、檔案最大幾位元組 */
  audioSec: 300,
  audioBytes: 6_000_000,
  /** 語音辨識的參考文字（職務、履歷、職缺的開頭）；Whisper 的提示長度有限 */
  context: 120,
} as const;
