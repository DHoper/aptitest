/**
 * 本機的 AI 後端：用 Node 直接執行 worker/src/index.ts，預設是模擬模式（不呼叫 DeepSeek）。
 *   npx tsx scripts/ai-dev-server.ts            # 模擬模式，http://localhost:8787
 *   DEEPSEEK_API_KEY=... MOCK=0 npx tsx scripts/ai-dev-server.ts   # 接真的 DeepSeek（金鑰只放在自己電腦的環境變數）
 * 網站用 VITE_AI_ENDPOINT=http://localhost:8787 npm run dev 連過來。
 */
import { createServer } from 'node:http';
import worker from '../worker/src/index';

const env = {
  MOCK: process.env.MOCK ?? '1',
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
  ALLOWED_ORIGINS: 'http://localhost:5173,http://localhost:4173',
  MODEL: process.env.MODEL,
};
const port = Number(process.env.PORT ?? 8787);

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const request = new Request(`http://localhost:${port}${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method ?? '') ? undefined : Buffer.concat(chunks),
  });
  // 模擬網路延遲，讓等待畫面測得到
  if (env.MOCK === '1' && req.method === 'POST') await new Promise((r) => setTimeout(r, 400));
  const response = await worker.fetch(request, env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`AI 後端（${env.MOCK === '1' ? '模擬模式' : 'DeepSeek'}）：http://localhost:${port}`));
