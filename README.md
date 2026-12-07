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

### 新增一個功能

1. 在 `src/features/<id>/` 建立 `manifest.tsx`，匯出一個 `FeatureModule`（名稱、說明、圖示、狀態、權限、子路由）。
2. 加到 `src/features/registry.ts` 的 `FEATURES`。

導覽列、首頁卡片、路由會自動出現。開發中的功能把 `status` 設成 `'building'`，點進去就會顯示開發中頁面。

### 職業模組

介面與內建內容都是通用的。特定職業的內容以 `TrackModule` 掛接（`src/core/tracks.ts`），`contributes` 依功能 id 提供各功能自己定義格式的內容。

### 會員與收費

每個功能有 `access`（`free` / `member` / `paid`）。頁面一律透過 `useAuth().canUse()` 判斷；會員上線時替換 `AuthProvider` 的實作即可。

## 職能測驗

六個分測驗的題數與時間參考 104 職業智力測驗公布的結構：

| 分測驗 | 題型 | 題數 | 時間 |
| --- | --- | --- | --- |
| 語文理解 | 類比推理、同義推理 | 20 | 6 分鐘 |
| 數理概念 | 數字推理、圖形推理 | 10 | 15 分鐘 |
| 空間概念 | 空間摺疊、空間展開 | 20 | 15 分鐘 |
| 知覺速度 | 比較作業、校對作業 | 80 | 5 分鐘 |
| 邏輯推理 | 圖形推理、歸納推理、演繹推理 | 11 | 15 分鐘 |
| 記憶能力 | 數字記憶、圖像記憶 | 19 | 9 分鐘 |

題目由程式依規則產生，產生時就檢查「只有一個選項符合規則」；語文題為人工撰寫的題庫。`npm run check` 會每個分測驗各產生 300 份並逐題檢查。
