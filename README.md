# Career Ready（暫定名稱）

求職準備網站。第一版開放**職能測驗**；模擬面試、應答練習、履歷健檢、工作實作已經在架構與導覽裡，點進去會顯示「開發中」。

網站：https://dhoper.github.io/career-ready/

## 技術

- React 19 + TypeScript + Vite
- 介面：Tailwind CSS 4 + daisyUI 5（自訂主題「線條」，設定在 `src/index.css`）
- 圖示：Tabler Icons
- 路由：React Router（hash 路由，靜態網站重新整理不會 404）

```bash
npm install
npm run dev      # 開發
npm run check    # 大量產生每一種題目並自動檢查
npm run build    # 建置到 dist/
```

推上 `main` 後，GitHub Actions 會先跑題目檢查，通過才建置並發布到 `gh-pages` 分支。

## 架構

```
src/
  config/site.ts        網站名稱、標語（名稱只寫在這裡）
  core/                 跨功能共用的核心
    types.ts            功能模組、職業模組、使用權限的型別
    auth.tsx            使用者身分（目前只有訪客）與權限判斷 canUse()
    storage.ts          本機資料存取（之後可換成雲端）
    tracks.ts           職業模組登記處
  shell/                網站外殼：版面、導覽、首頁、開發中頁面、帳號頁
  features/             功能模組
    registry.ts         功能登記處：導覽、首頁、路由都由這裡產生
    building.ts         開發中的功能
    tests/              職能測驗
  question/             題目顯示元件（作答、檢討、範例共用）
  engine/               出題核心：亂數、選項組合、線條風格的圖形元件
  gen/                  各題型的產生器與六個分測驗的組成
scripts/verify.ts       題目自動檢查
```

### 版面結構

- 外殼 `src/shell/AppShell.tsx`：桌機左側固定側欄；手機底部固定分頁（首頁、模擬考、分項練習、適性問卷、更多）。作答畫面呼叫 `useFocusMode()` 進入專注模式，側欄與分頁收起。
- 每一頁用 `src/ui/page.tsx` 的 `Page`：固定在上方的頁首列（返回、標題、操作、主要動作）；手機的主要動作固定在分頁列上方。
- 層次：頁面底色（灰）→ `.panel`（白）→ `.well`（淺灰）。清單＋內容的頁面用 `.split`。
- 作答畫面用 `FocusLayout`：上方狀態列（離開、題號、計時、進度）、下方操作列（上一題、標記、題號、下一題、交卷）都固定。

### 新增一個功能

1. 在 `src/features/<id>/` 建立 `manifest.tsx`，匯出一個 `FeatureModule`（名稱、說明、圖示、狀態、權限、子路由）。
2. 加到 `src/features/registry.ts` 的 `FEATURES`。

側欄、手機分頁、首頁、頁尾與路由會自動出現；功能有多個入口時，在 manifest 的 `nav` 列出。開發中的功能把 `status` 設成 `'building'`，點進去就會顯示開發中頁面。

### 產業模組

基本內容是通用的；各產業的內容以 `TrackModule` 外掛（`src/tracks/<id>/`，在 `src/core/tracks.ts` 登記一行），`contributes` 依功能 id 提供各功能自己定義格式的內容。

職能測驗用的格式是 `TestsContribution`（`src/tracks/types.ts`）：一份固定內容的模擬考卷，以及這個產業自己帶來的分項練習。目前有：

- `general`「綜合能力測驗」：依 104 職業智力測驗結構的六項（160 題、65 分鐘）。
- `fab`「科技廠筆試」：英文單字、英文閱讀、數理計算、邏輯推理、細心度、名詞記憶（190 題、74 分鐘），本身就是完整的一份，不需要另外做綜合能力測驗。

考卷是自行設計的：先從各公司的完整應試流程歸納出實際在篩選的能力，再為每種能力設計題型、題數與時間。設計方法與各項理由記在 `docs/exam-standards.md`，不顯示在網站上。

使用者看到的是「選考卷」，不是「選產業」；分項練習依能力分類（語文與英文、數理、推理與空間、速度與記憶、情境），不依產業分。

### 會員與收費

每個功能有 `access`（`free` / `member` / `paid`）。頁面一律透過 `useAuth().canUse()` 判斷；會員上線時替換 `AuthProvider` 的實作即可。

## 職能測驗

### 作答模式

- **模擬考**：先選考卷，再選難度（基礎／標準／進階）；考卷內容固定。各項依序作答，每項限時，時間到自動交卷，中途離開會先確認。
- **練習**：選一項、選難度，不計時。點選項立刻顯示對錯與解析；答對自動換題，答錯停下來看解析。可用鍵盤 1～5 作答。
- **適性問卷**：70 題五點量表，七個面向，含反向題、前後對照題與「太完美」題；選了就進下一題、不能回頭。結果顯示各面向傾向與作答方式提醒。
- **結果頁**：各項答對率、用時、各題型與各難度表現、和上一次比較、逐題檢討（可只看答錯的）。成績摘要存在本機瀏覽器。

### 分測驗

前六項的題數與時間參考 104 職業智力測驗公布的結構；情境判斷不在 104 的測驗中，只放在分項練習。模擬考的內容固定，不提供加考選項。

| 分測驗 | 題型 | 題數 | 時間 |
| --- | --- | --- | --- |
| 語文理解 | 類比推理、同義推理 | 20 | 6 分鐘 |
| 數理概念 | 數字推理、圖形推理、應用計算、圖表判讀 | 10 | 15 分鐘 |
| 空間概念 | 空間摺疊、空間展開 | 20 | 15 分鐘 |
| 知覺速度 | 比較作業、校對作業 | 80 | 5 分鐘 |
| 邏輯推理 | 圖形推理、歸納推理、演繹推理、條件排程 | 11 | 15 分鐘 |
| 記憶能力 | 數字記憶、圖像記憶 | 19 | 9 分鐘 |
| 情境判斷（分項練習） | 選最適當／最不適當的做法 | 10 | 10 分鐘 |

### 題庫

- 程式產生的題型：產生時就檢查「只有一個選項符合規則」。每種題型、每個難度都至少 50 題不重複（`npm run check` 實際計算）。
- 人工題庫（`src/gen/verbal-bank.ts`、`src/gen/judgment-bank.ts`、`src/tracks/fab/vocab-bank.ts`）：類比 182 題、同義 162 題、情境判斷 156 題、英文單字 174 個，每個難度 50 題以上。撰寫原則寫在檔案開頭。基礎級可以很淺；標準、進階級不收國小程度的題目。
- 防猜答案：情境判斷的正確答案在選項中的長短名次已平均分散；演繹推理的「以上三項都無法確定」不會總是正確答案。

### 檢查

```bash
npm run check                     # 題目自動檢查（含各難度題數）
npm run build && npx vite preview --port 4173
python3 scripts/check-mobile.py   # 模擬 Android 手機，檢查有沒有元素超出螢幕
```

## 應答練習與模擬面試

- 題庫：`src/features/interview/bank.ts`（通用＋科技廠常見面試題，每題附面試官想確認的事、回答方式、常見地雷）。
- 作答：打字，或用語音。錄音送到 Worker，由 Cloudflare Workers AI 的 Whisper 轉成文字，Worker 不保存錄音；桌機同時用瀏覽器內建辨識顯示即時字幕，Whisper 失敗或免費額度用完時改用它的結果。模擬面試的錄音可在報告中回放，只保留到關閉頁面。
- AI：`worker/` 是 Cloudflare Worker，呼叫 DeepSeek；提示詞在後端，前後端共用的資料格式在 `shared/ai.ts`。部署步驟見 `worker/README.md`。
- 模擬面試是自由對話，沒有固定題數：面試官依求職者剛說的話往下聊（`worker/src/prompts.ts`）；`worker/src/flow.ts` 只管收尾時機與避免重複。`npx tsx scripts/interview-check.ts` 檢查流程（已包含在 `npm run check`）。
- 網站在建置時讀取 `VITE_AI_ENDPOINT`（GitHub Actions 的 `AI_ENDPOINT` 變數）；沒有設定時，這兩個功能顯示「尚未開放」，不會送出任何資料。
- 本機測試：`npx tsx scripts/ai-dev-server.ts` 啟動模擬模式的後端。

## 版面檢查

先 `npm run build && npx vite preview --port 4173`，再執行：

- `python3 scripts/check-mobile.py`：360～768px 有沒有元素把整頁撐寬。
- `python3 scripts/check-clipping.py`：每個分項練習的每種題型範例，在手機與筆電上有沒有內容被外框裁切（例如圖形的編號、數字）。
