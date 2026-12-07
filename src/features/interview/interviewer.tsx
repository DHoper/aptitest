import type { InterviewKind, InterviewStyle } from '../../../shared/ai';
import { prefs } from '../../core/prefs';

export const KINDS: Record<InterviewKind, { name: string; who: string; title: string; desc: string }> = {
  manager: { name: '主管面試', who: '林經理', title: '用人單位主管', desc: '問經歷、做法、對工作的理解，看你能不能上手。' },
  hr: { name: '人資面試', who: '王專員', title: '人資招募', desc: '問動機、穩定度、團隊合作與工作條件。' },
};
export const STYLES: Record<InterviewStyle, { name: string; desc: string }> = {
  easy: { name: '親切', desc: '放鬆地聊，適合第一次練習。' },
  normal: { name: '一般', desc: '接近多數公司的面試。' },
  strict: { name: '嚴謹', desc: '聽到模糊的地方會問清楚。' },
};

export type Gender = 'f' | 'm';
export const GENDERS: Record<Gender, string> = { f: '女聲', m: '男聲' };

export interface Settings { kind: InterviewKind; style: InterviewStyle; gender: Gender; voice: boolean }
const DEFAULT: Settings = { kind: 'manager', style: 'normal', gender: 'f', voice: true };
export const loadSettings = (): Settings => ({ ...DEFAULT, ...prefs.get<Partial<Settings>>('interview', {}) });
export const saveSettings = (s: Settings) => prefs.set('interview', s);

/** 這次開啟頁面時的錄音，依面試紀錄保存（重新整理後不保留） */
export const AUDIO = new Map<string, (string | null)[]>();

export type Mood = 'idle' | 'speaking' | 'listening' | 'thinking';

/** 面試官頭像（線條風格）。說話時嘴巴會動，聽的時候點頭，思考時看向旁邊 */
export function Interviewer({ gender, mood = 'idle', className = '' }: { gender: Gender; mood?: Mood; className?: string }) {
  const boss = gender === 'm';
  return (
    <svg viewBox="0 0 160 160" className={`iv iv-${mood} ${className}`} aria-hidden fill="none" stroke="#1c1c1c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 160c2-28 22-40 44-44h36c22 4 42 16 44 44z" fill={boss ? '#5b7cfa' : '#ff8a5b'} />
      <path d="M62 114l18 24 18-24-4-8H66z" fill="#fff" />
      {boss ? <path d="M75 130h10l4 30H71z" fill="#ffd23f" /> : <><path d="M58 117c2 18 12 28 22 30 10-2 20-12 22-30" /><rect x="71" y="145" width="18" height="15" rx="2" fill="#ffd23f" /></>}
      <path d="M68 96v14c0 7 5 12 12 12s12-5 12-12V96z" fill="#f6cfae" />
      <g className="iv-head">
        {!boss && <path d="M40 72c0-32 18-46 40-46s40 14 40 46c0 18-3 28-8 34H48c-5-6-8-16-8-34z" fill="#4a342a" />}
        <path d="M50 64c0-20 12-32 30-32s30 12 30 32v12c0 18-13 32-30 32S50 94 50 76z" fill="#fbdcc0" />
        {boss
          ? <path d="M48 66c-3-26 12-40 34-40 20 0 32 14 30 40-4-4-6-10-7-16-14 4-32 2-42-4-6 4-10 12-15 20z" fill="#2b2b2b" />
          : <path d="M50 66c-2-20 10-34 30-34s32 14 30 34c-8-4-14-10-18-18-8 10-24 16-42 18z" fill="#4a342a" />}
        <g className="iv-eyes"><circle cx="68" cy="74" r="2.6" fill="#1c1c1c" stroke="none" /><circle cx="92" cy="74" r="2.6" fill="#1c1c1c" stroke="none" /></g>
        {boss && <g strokeWidth="2.4"><rect x="58" y="66" width="19" height="16" rx="6" /><rect x="83" y="66" width="19" height="16" rx="6" /><path d="M77 73h6" /></g>}
        <path d="M80 78l-2 8h4" strokeWidth="2.2" />
        <path className="iv-smile" d="M72 95c4 4 12 4 16 0" />
        <ellipse className="iv-mouth" cx="80" cy="96" rx="7" ry="4.5" fill="#b5483f" />
      </g>
    </svg>
  );
}
