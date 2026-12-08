import { LEVEL_NAME, Rng, type Level, type Question, type SectionDef } from '../../engine/core';
import { buildSection, levelsFor, mixTypes, single, TARGETS, type TargetKey } from '../../gen/sections';
import { ALL_SECTIONS, DEFAULT_EXAM, examOf, sectionOf } from './catalog';
import { createLocalStore } from '../../core/storage';

/** 一次作答（模擬考或練習）。題目含畫面元件，只存在記憶體；成績摘要另外存到本機。 */
export interface SectionRun {
  def: SectionDef;
  questions: Question[];
  answers: (number | null)[];
  flags: boolean[];
  /** 實際作答秒數 */
  seconds: number;
  /** 是否因時間到而自動交卷 */
  timedOut: boolean;
}

export interface Session {
  id: string;
  mode: 'mock' | 'practice';
  label: string;
  target?: TargetKey;
  /** 考卷代號（產業-職務） */
  exam?: string;
  /** 只考考卷中的部分項目（使用者自選）；沒有設定代表全部 */
  only?: string[];
  level?: Level;
  sections: SectionRun[];
  startedAt: number;
  finishedAt?: number;
}

const newRun = (def: SectionDef, questions: Question[]): SectionRun => ({
  def, questions, answers: questions.map(() => null), flags: questions.map(() => false), seconds: 0, timedOut: false,
});
const seed = () => Math.floor(Math.random() * 2 ** 31);

export function createMock(target: TargetKey, exam: string = DEFAULT_EXAM, only?: string[]): Session {
  const rng = new Rng(seed());
  const t = TARGETS[target];
  const found = examOf(exam) ?? examOf(DEFAULT_EXAM)!;
  const all = found.role.sections;
  // 自選項目：保留考卷原本的順序；選的項目不存在或全選時視為整份
  const picked = only?.length ? all.filter((d) => only.includes(d.key)) : all;
  const partial = picked.length > 0 && picked.length < all.length;
  const secs = partial ? picked : all;
  return {
    id: `m${Date.now()}`, mode: 'mock', label: `${found.role.name}${partial ? `（自選 ${secs.length} 項）` : ''}・${t.name}`,
    target, exam: examOf(exam) ? exam : DEFAULT_EXAM, only: partial ? secs.map((d) => d.key) : undefined, startedAt: Date.now(),
    sections: secs.map((def) => newRun(def, buildSection(def, rng, levelsFor(def.count, t.mix)))),
  };
}

export function createPractice(sectionKey: string, level: Level): Session | null {
  const def = ALL_SECTIONS.find((s) => s.key === sectionKey);
  if (!def) return null;
  const rng = new Rng(seed());
  return {
    id: `p${Date.now()}`, mode: 'practice', label: def.fixedLevel ? `${def.name}練習` : `${def.name}練習・${LEVEL_NAME[level]}`, level, startedAt: Date.now(),
    // 練習時打散題型，同一種題型不會連續超過兩題
    sections: [newRun(def, def.noBack ? buildSection(def, rng, levelsFor(def.practice, single(level))) : mixTypes(rng, buildSection(def, rng, levelsFor(def.practice, single(level)))))],
  };
}

// 目前這次作答放在記憶體，結果頁直接讀取（題目含畫面元件，無法存進瀏覽器）
let current: Session | null = null;
export const setCurrent = (s: Session | null) => { current = s; };
export const getCurrent = () => current;

// ---------- 計分 ----------
export interface Tally { correct: number; total: number; answered: number }
export interface SectionScore extends Tally {
  key: string; name: string; seconds: number; minutes: number; timedOut: boolean;
  byType: Record<string, Tally>;
  byLevel: Partial<Record<Level, Tally>>;
}
export interface ResultSummary {
  id: string; mode: 'mock' | 'practice'; label: string; finishedAt: number;
  sections: SectionScore[];
  correct: number; total: number;
}

const add = (t: Tally | undefined, ok: boolean, answered: boolean): Tally => ({
  correct: (t?.correct ?? 0) + (ok ? 1 : 0), total: (t?.total ?? 0) + 1, answered: (t?.answered ?? 0) + (answered ? 1 : 0),
});

export function score(s: Session): ResultSummary {
  const sections = s.sections.map((r): SectionScore => {
    const byType: Record<string, Tally> = {};
    const byLevel: Partial<Record<Level, Tally>> = {};
    let correct = 0, answered = 0;
    r.questions.forEach((q, i) => {
      const a = r.answers[i];
      const ok = a === q.answer;
      if (ok) correct++;
      if (a !== null) answered++;
      byType[q.type] = add(byType[q.type], ok, a !== null);
      byLevel[q.level] = add(byLevel[q.level], ok, a !== null);
    });
    return { key: r.def.key, name: r.def.name, seconds: Math.round(r.seconds), minutes: r.def.minutes, timedOut: r.timedOut, correct, total: r.questions.length, answered, byType, byLevel };
  });
  return {
    id: s.id, mode: s.mode, label: s.label, finishedAt: s.finishedAt ?? Date.now(), sections,
    correct: sections.reduce((n, x) => n + x.correct, 0), total: sections.reduce((n, x) => n + x.total, 0),
  };
}

// ---------- 作答紀錄（本機） ----------
const store = createLocalStore('tests');
export const loadHistory = (): ResultSummary[] => store.get<ResultSummary[]>('history', []);
export function saveHistory(r: ResultSummary) {
  const list = loadHistory().filter((x) => x.id !== r.id);
  store.set('history', [r, ...list].slice(0, 30));
}
/** 同一種作答（同模式、同標籤）的上一次成績，用來比較進步 */
export const previousOf = (r: ResultSummary) => loadHistory().find((x) => x.id !== r.id && x.label === r.label && x.finishedAt < r.finishedAt);

export { sectionOf };
export const pct = (t: { correct: number; total: number }) => (t.total ? Math.round((t.correct / t.total) * 100) : 0);
export const mmss = (sec: number) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
