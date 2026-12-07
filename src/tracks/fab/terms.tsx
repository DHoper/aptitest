import { assemble, qid, retry, type Level, type Question, type Rng } from '../../engine/core';

/**
 * 名詞記憶：仿台積電技術員的記憶測驗（先背一組又長又少見的中英文專有名詞，收走後作答）。
 * 正式測驗是默寫；這裡改成選擇題：選出剛才出現過的詞，或選出正確的英文拼法。
 */
const TERMS: [string, string][] = [
  ['otolaryngologist', '耳鼻喉科醫師'], ['ophthalmologist', '眼科醫師'], ['anesthesiologist', '麻醉科醫師'],
  ['gastroenterologist', '腸胃科醫師'], ['electroencephalogram', '腦電圖'], ['electrocardiogram', '心電圖'],
  ['photolithography', '光微影'], ['electromigration', '電遷移'], ['chemiluminescence', '化學發光'],
  ['spectrophotometer', '分光光度計'], ['interferometer', '干涉儀'], ['polytetrafluoroethylene', '聚四氟乙烯'],
  ['hexamethyldisilazane', '六甲基二矽氮烷'], ['hydrofluoric', '氫氟酸的'], ['trichloroethylene', '三氯乙烯'],
  ['dichlorosilane', '二氯矽烷'], ['tetraethoxysilane', '四乙氧基矽烷'], ['planarization', '平坦化'],
  ['honorificabilitudinitatibus', '榮耀之至'], ['antidisestablishmentarianism', '反對廢除國教主義'], ['incomprehensibility', '難以理解'],
  ['uncharacteristically', '不尋常地'], ['psychophysiological', '心理生理的'], ['immunohistochemistry', '免疫組織化學'],
  ['acetylsalicylic', '乙醯水楊酸的'], ['methylprednisolone', '甲基培尼皮質醇'], ['microelectromechanical', '微機電的'],
  ['optoelectronics', '光電子學'], ['superconductivity', '超導性'], ['piezoelectricity', '壓電性'],
  ['ferromagnetism', '鐵磁性'], ['hydrochlorofluorocarbon', '氫氯氟碳化物'], ['institutionalization', '制度化'],
  ['internationalization', '國際化'], ['telecommunications', '電信'], ['indistinguishable', '難以區分的'],
  ['interdisciplinary', '跨領域的'], ['electrophoresis', '電泳'], ['chromatography', '層析法'],
  ['dehydrogenation', '脫氫反應'], ['polymerization', '聚合反應'], ['thermoluminescence', '熱發光'],
  ['magnetoresistance', '磁阻'], ['photoluminescence', '光致發光'], ['electroplating', '電鍍'],
  ['deoxyribonucleic', '去氧核糖核酸的'], ['bioluminescence', '生物發光'], ['counterproductive', '適得其反的'],
  ['benzylpenicillin', '苄青黴素'], ['acetaminophen', '乙醯胺酚'],
];

/** 把一個英文字改錯一點點：相鄰字母互換、少一個字母、多一個字母、換一個母音 */
function misspell(rng: Rng, w: string, subtle: boolean): string {
  const i = rng.int(2, w.length - 3);
  const kind = rng.int(0, subtle ? 1 : 3);
  if (kind === 0) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
  if (kind === 1) { const vs = 'aeiou'; const j = [...w].findIndex((c, k) => k >= i && vs.includes(c)); if (j < 0) throw new Error('vowel'); return w.slice(0, j) + rng.pick([...vs].filter((v) => v !== w[j])) + w.slice(j + 1); }
  if (kind === 2) return w.slice(0, i) + w.slice(i + 1);
  return w.slice(0, i) + w[i] + w.slice(i);
}

function StudyList({ items }: { items: [string, string][] }) {
  return (
    <ul className="grid w-full max-w-xl gap-2 text-left">
      {items.map(([en, zh]) => (
        <li key={en} className="flex flex-col gap-0.5 rounded-field border-2 border-line bg-base-100 px-4 py-2.5">
          <span className="font-bold">{zh}</span>
          <span className="font-mono text-[0.9375rem] tracking-wide break-all">{en}</span>
        </li>
      ))}
    </ul>
  );
}

export function termsQ(rng: Rng, level: Level = 2): Question {
  return retry(() => {
    const n = level + 2; // 3、4、5 個名詞
    const shown = rng.sample(TERMS, n);
    const target = rng.pick(shown);
    const study = { node: <StudyList items={shown} />, seconds: 4 * n + 3, hint: `記住這 ${n} 個名詞的中文和英文拼法` };
    if (level === 1) {
      const others = rng.sample(TERMS.filter((t) => !shown.includes(t)), 3);
      const { items, answer } = assemble(rng, target, others, (t) => t[0]);
      return {
        id: qid('terms'), dim: 'terms', type: '名詞記憶', level, prompt: '下列哪一個詞剛才有出現？', layout: 'list', study,
        options: items.map(([en, zh]) => `${zh}　${en}`), optionKeys: items.map((t) => t[0]), answer,
        explain: `剛才出現的是：${shown.map((t) => t[1]).join('、')}。`,
      };
    }
    const wrong = new Set<string>();
    for (let k = 0; k < 30 && wrong.size < 3; k++) { const m = misspell(rng, target[0], level === 3); if (m !== target[0]) wrong.add(m); }
    if (wrong.size < 3) throw new Error('few');
    const { items, answer } = assemble(rng, target[0], [...wrong], (s) => s);
    return {
      id: qid('terms'), dim: 'terms', type: '名詞記憶', level, prompt: `剛才「${target[1]}」的英文拼法是哪一個？`, layout: 'list', study,
      options: items.map((s) => <span className="font-mono tracking-wide break-all">{s}</span>), optionKeys: items, answer,
      explain: `「${target[1]}」是 ${target[0]}。`,
    };
  });
}
