import { TRACKS } from '../../core/tracks';
import { createLocalStore } from '../../core/storage';
import type { ExamRole, ExamSection, TestsContribution } from '../../tracks/types';

/** 職能測驗的目錄：把各產業模組提供的考卷與分項練習彙整起來 */
export interface ExamTrack { id: string; name: string; summary: string; roles: ExamRole[]; practice: ExamSection[] }

export const EXAM_TRACKS: ExamTrack[] = TRACKS.flatMap((t) => {
  const c = t.contributes.tests as TestsContribution | undefined;
  return c ? [{ id: t.id, name: t.name, summary: t.summary, roles: c.roles, practice: c.practice }] : [];
});

/** 所有可以單獨練習的分測驗（同一個代號只算一次） */
export const ALL_SECTIONS: ExamSection[] = [];
for (const t of EXAM_TRACKS) for (const s of t.practice) if (!ALL_SECTIONS.some((x) => x.key === s.key)) ALL_SECTIONS.push(s);
/** 考卷代號：<產業>-<職務>，例如 fab-common */
export const examId = (track: string, role: string) => `${track}-${role}`;
/** 分項練習依能力分類（每個項目只屬於一類） */
export const GROUPS: { key: string; name: string; keys: string[] }[] = [
  { key: 'language', name: '語文與英文', keys: ['verbal', 'idiom', 'vocab', 'reading'] },
  { key: 'numeric', name: '數理', keys: ['numeric', 'prodmath'] },
  { key: 'reasoning', name: '推理與空間', keys: ['logic', 'spatial', 'mech'] },
  { key: 'speed', name: '速度與記憶', keys: ['speed', 'care', 'memory', 'terms'] },
  { key: 'judgment', name: '情境', keys: ['judgment'] },
];
export const groupOf = (key: string) => GROUPS.find((g) => g.keys.includes(key));
/** 所有考卷 */
export const PAPERS = EXAM_TRACKS.flatMap((track) => track.roles.filter((r) => r.status === 'available').map((role) => ({ id: examId(track.id, role.id), track, role })));

export const sectionOf = (key: string) => ALL_SECTIONS.find((s) => s.key === key);

export function examOf(id: string | null | undefined): { track: ExamTrack; role: ExamRole } | undefined {
  for (const track of EXAM_TRACKS) for (const role of track.roles) if (examId(track.id, role.id) === id && role.status === 'available') return { track, role };
  return undefined;
}
export const DEFAULT_EXAM = examId(EXAM_TRACKS[0].id, EXAM_TRACKS[0].roles[0].id);

/** 使用者上次選的產業與職務，下次進來直接帶出 */
const store = createLocalStore('tests');
export const loadExamChoice = () => { const id = store.get<string>('exam', DEFAULT_EXAM); return examOf(id) ? id : DEFAULT_EXAM; };
export const saveExamChoice = (id: string) => store.set('exam', id);
