import { createLocalStore } from '../../core/storage';
import type { AnswerFeedback, InterviewReport, InterviewSetup, Profile, Turn } from '../../../shared/ai';

/** 應答練習與模擬面試的本機資料：應徵資料、每題的作答紀錄、面試報告 */
const store = createLocalStore('interview');

export const EMPTY_PROFILE: Profile = { role: '', track: 'general', seniority: 'fresh', resume: '', job: '' };
export const loadProfile = (): Profile => {
  const p = store.get<Partial<Profile> & { background?: string }>('profile', {});
  // 舊版的「學經歷摘要」改放進履歷
  const { background, ...rest } = p;
  return { ...EMPTY_PROFILE, ...rest, resume: rest.resume || background || '' };
};
export const saveProfile = (p: Profile) => store.set('profile', p);
export const hasProfile = () => !!store.get<Partial<Profile>>('profile', {}).role;

export interface Attempt { at: number; answer: string; feedback: AnswerFeedback }
type Attempts = Record<string, Attempt[]>;
export const loadAttempts = (qid: string): Attempt[] => store.get<Attempts>('attempts', {})[qid] ?? [];
export const allAttempts = (): Attempts => store.get<Attempts>('attempts', {});
export function saveAttempt(qid: string, a: Attempt) {
  const all = store.get<Attempts>('attempts', {});
  all[qid] = [a, ...(all[qid] ?? [])].slice(0, 5);
  store.set('attempts', all);
}

export interface InterviewRecord { id: string; at: number; profile: Profile; setup: InterviewSetup; turns: Turn[]; report: InterviewReport; /** 每題回答幾秒（舊紀錄沒有） */ secs?: number[]; /** 面試官的聲音與頭像（舊紀錄沒有） */ gender?: 'f' | 'm' }
export const loadInterviews = (): InterviewRecord[] => store.get<InterviewRecord[]>('records', []);
export const interviewOf = (id: string) => loadInterviews().find((r) => r.id === id);
export function saveInterview(r: InterviewRecord) {
  store.set('records', [r, ...loadInterviews().filter((x) => x.id !== r.id)].slice(0, 10));
}
