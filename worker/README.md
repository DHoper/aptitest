# AI 後端（應答練習、模擬面試）

網站是靜態網頁，DeepSeek 的金鑰不能放在網頁裡。這個資料夾是一個 Cloudflare Worker：
網站把作答內容送到這裡，它加上提示詞後呼叫 DeepSeek，再把整理好的結果回傳。金鑰只存在 Cloudflare。

## 防護

- 只接受 `wrangler.toml` 裡 `ALLOWED_ORIGINS` 列出的網站。
- 只有四個固定用途的端點；提示詞寫在後端，網頁只能送題目、回答、應徵資料等欄位，每個欄位都有長度上限。
- 每個 IP 每分鐘最多 12 次（`[[ratelimits]]`）。
- 建議在 DeepSeek 平台只儲值小額，並留意用量。

## 部署（約 10 分鐘）

需要：一台有 Node.js 的電腦、Cloudflare 帳號（免費）、DeepSeek 的 API 金鑰。

1. 下載這個專案，在終端機進入 `worker` 資料夾：
   ```
   cd worker
   ```
2. 登入 Cloudflare（會開瀏覽器讓你登入並授權）：
   ```
   npx wrangler login
   ```
3. 部署：
   ```
   npx wrangler deploy
   ```
   完成後會顯示網址，例如 `https://career-ready-ai.<你的帳號>.workers.dev`。
4. 設定 DeepSeek 金鑰（指令會請你貼上金鑰；只在自己的終端機輸入，不要貼到其他地方）：
   ```
   npx wrangler secret put DEEPSEEK_API_KEY
   ```
5. 確認：用瀏覽器打開 `https://career-ready-ai.<你的帳號>.workers.dev/health`，
   看到 `"mock":false,"key":true` 就完成了。
6. 讓網站連到這個網址：在 GitHub 專案的 Settings → Secrets and variables → Actions → Variables
   新增 `AI_ENDPOINT`，值是第 3 步的網址（結尾不要加 `/`），再到 Actions 重新執行 deploy。

## 之後的更新：自動部署（不需要電腦）

`.github/workflows/worker.yml` 會在 `worker/` 或 `shared/` 有改動、推上 `main` 時自動部署。只要設定一次：

1. Cloudflare 後台 → 右上角頭像 → My Profile → API Tokens → Create Token → 選「Edit Cloudflare Workers」範本 → 帳號選你自己的 → 建立，複製權杖。
2. GitHub 專案 → Settings → Secrets and variables → Actions → Secrets → New repository secret，
   名稱 `CLOUDFLARE_API_TOKEN`，值貼上權杖。
3. GitHub 專案 → Actions → worker → Run workflow，手動部署一次。

DeepSeek 金鑰存在 Cloudflare，自動部署不會動到它。

## 沒有電腦時：在 Cloudflare 後台貼上單一檔案

```
npx esbuild worker/src/index.ts --bundle --format=esm --platform=neutral --charset=utf8 --external:node:* --outfile=worker-bundle.js
```
把 `worker-bundle.js` 的內容貼進 Cloudflare 後台 career-ready-ai 的「編輯程式碼」，按部署。變數、金鑰、AI 與速率限制的綁定都會保留。

## 面試官的聲音（Azure，選用）

手機瀏覽器的內建朗讀通常只有一個中文聲音、選不到男女。設定 Azure 語音後，女聲固定用曉臻、男聲固定用雲哲（台灣口音）。
免費方案每月 50 萬字，一場模擬面試大約 1,000～2,000 字。沒設定時網站照舊用瀏覽器朗讀。

1. 到 Azure Portal 建立「語音服務（Speech）」資源，定價層選 **Free F0**，區域選 `East Asia`。
2. 資源的「金鑰與端點」頁面複製「金鑰 1」和「位置/區域」（例如 `eastasia`）。
3. 在 `worker` 資料夾執行（或在 Cloudflare 後台 career-ready-ai → 設定 → 變數和密碼新增）：
   ```
   npx wrangler secret put AZURE_SPEECH_KEY
   npx wrangler secret put AZURE_SPEECH_REGION
   ```
4. 打開 `/health` 看到 `"tts":true` 就完成了。

## 調整

- 換模型：`wrangler.toml` 的 `MODEL`（預設 `deepseek-flash`；`deepseek-v4-pro` 品質較好但較貴、較慢）。
- 網站換網域：把新網域加進 `ALLOWED_ORIGINS` 後重新 `npx wrangler deploy`。

## 本機開發

```
npx tsx scripts/ai-dev-server.ts                      # 模擬模式，不呼叫 DeepSeek
VITE_AI_ENDPOINT=http://localhost:8787 npm run dev    # 網站連到本機後端
```
模擬模式的回覆都標有「測試」字樣，只用於開發與自動測試。
