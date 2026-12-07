/**
 * 回饋的正確性檢查：AI 說「你提到…」的地方，原文裡一定要找得到；
 * 示範回答裡的數字、英文名稱（工具、系統、證照），也一定要是求職者自己說過或履歷、職缺裡有的。
 * 這些是程式能確認的事，不靠模型自律。
 */

/** 只留文字和數字，方便比對（語音轉文字的標點、空白不一致） */
const norm = (t: string) => t.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const pairs = (t: string) => {
  const s = norm(t);
  return [...s].map((c, i) => c + (s[i + 1] ?? '')).slice(0, Math.max(1, s.length - 1));
};

/** quote 是不是真的出自 source。允許少量出入（模型常會省略一兩個贅字） */
export function quoted(quote: string, source: string): boolean {
  const q = norm(quote);
  if (q.length < 2) return false;
  const s = norm(source);
  if (s.includes(q)) return true;
  const have = new Set(pairs(source));
  const want = pairs(quote);
  return want.filter((x) => have.has(x)).length / want.length >= 0.85;
}

const NUM = /[0-9０-９]+(?:[.．][0-9０-９]+)?|[一二三四五六七八九十兩半百]+(?:個)?(?:天|週|周|月|年|萬|千|小時|分鐘|人|成|台|臺|件|次|%|％)/g;
const WORD = /[A-Za-z][A-Za-z0-9+#.\-]*[A-Za-z0-9+#]|[A-Za-z]/g;
const COMMON = new Set(['ok', 'a', 'i']);

/**
 * text 裡出現、但 source 裡沒有的數字與英文名稱。【請補充：…】裡的提示不算。
 * 回傳找到的字，空陣列代表沒問題。
 */
export function invented(text: string, source: string): string[] {
  const body = text.replace(/【[^】]*】/g, ' ');
  const src = source.toLowerCase().replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  const half = (x: string) => x.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace('．', '.');
  const nums = (body.match(NUM) ?? []).filter((x) => !src.includes(half(x).toLowerCase()) && !src.includes(half(x).replace(/個/, '').toLowerCase()));
  const words = (body.match(WORD) ?? []).filter((x) => x.length > 1 && !COMMON.has(x.toLowerCase()) && !src.includes(x.toLowerCase()));
  return [...new Set([...nums, ...words])];
}
