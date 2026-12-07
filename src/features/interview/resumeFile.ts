/**
 * 把上傳的履歷檔轉成文字，全部在瀏覽器裡做，檔案不會上傳。
 * 支援 PDF、Word（.docx）、純文字；讀取函式庫用到時才載入。
 */
export const RESUME_ACCEPT = '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';
const MAX_BYTES = 5 * 1024 * 1024;

export class ResumeError extends Error {}

// PDF 常把中文字存成外觀相同的「部首」字元（例如「⼩」），換回一般的字
const tidy = (s: string) => s.replace(/[\u2E80-\u2FDF]/g, (c) => c.normalize('NFKC')).replace(/\r/g, '').replace(/[ \t　]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export async function readResume(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new ResumeError('檔案超過 5 MB，請改用較小的檔案或直接貼上內容。');
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith('.pdf') || file.type === 'application/pdf') {
      const pdfjs = await import('pdfjs-dist');
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        let line = '';
        const lines: string[] = [];
        for (const it of content.items as { str?: string; hasEOL?: boolean }[]) {
          line += it.str ?? '';
          if (it.hasEOL) { lines.push(line); line = ''; }
        }
        if (line) lines.push(line);
        pages.push(lines.join('\n'));
      }
      const text = tidy(pages.join('\n\n'));
      if (!text) throw new ResumeError('這份 PDF 讀不到文字（可能是掃描的圖片），請直接貼上履歷內容。');
      return text;
    }
    if (name.endsWith('.docx')) {
      const mammoth = await import('mammoth/mammoth.browser');
      const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return tidy(r.value);
    }
    if (name.endsWith('.doc')) throw new ResumeError('不支援舊版 Word（.doc），請另存成 .docx 或 PDF。');
    return tidy(await file.text());
  } catch (e) {
    if (e instanceof ResumeError) throw e;
    throw new ResumeError('讀取檔案失敗，請改用 PDF、.docx，或直接貼上內容。');
  }
}
