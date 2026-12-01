# 模組合約（多個 agent 並行開發時的規則）

## 產品紅線（PRD §2、§16）
- 不做：虛擬貨幣、商店、道具、寵物、等級經驗值、排行榜、完整聊天室、大量動畫。
- 不預設排名；成員依加入順序顯示。
- 不強迫拍照、不強迫寫心得。
- 初衷要容易看到：房間首頁就看得到，一點就能看全文。
- 開始計時不超過一次點擊。手機優先（先在 390px 寬看）。

## 視覺
- 只用 `src/app/globals.css` 的 token：`sea-*`（主色）、`sand-*`（底）、`leaf-*`（進度／完成）、`ink-*`（文字）、`line`、少量 `coral-*`／`sun-*`。不要寫任意色碼。
- 不要每個區塊都包卡片：區塊之間用 `Section` 的留白與 `Divider`。`Panel` 只用在重點（初衷摘要、計時器、表單群組）。
- 圖示一律 `lucide-react`，大小 18–22。
- 字級：頁標題 `text-xl font-semibold`；區塊標題 `text-[15px] font-semibold text-ink-700`；內文 `text-[15px]`；說明 `text-[13px] text-ink-500`。
- 用到假資料的頁面，標題旁放 `<PrototypeBadge />`。

## 資料
- 頁面一律是 Client Component（`"use client"`），用 `usePrototype()` 取 `state` 與 `actions`。
- 計算一律用 `src/lib/selectors.ts`；需要新的計算，寫在自己的檔案裡（見下表），不要改 selectors。
- 寫入一律呼叫 `actions.*`，檢查回傳的 `{ ok, error }`，失敗用 `useToast()` 顯示 `error`；成功給清楚回饋（PRD §16.4）。
- 時間型的 value 單位是分鐘；顯示用 `formatAmount` / `formatMinutes`；日期用 `src/lib/dates.ts`。
- 動態路由參數用 `useParams<{ roomId: string }>()`。

## 檔案所有權（只改自己的檔案；需要別人改的，寫在最後回報裡）
| Agent | 擁有 |
|---|---|
| main（我） | `src/lib/**`、`src/components/ui/**`、`src/components/boat/**`、`src/components/room/**`、`src/app/layout.tsx`、`src/app/(app)/layout.tsx`、`src/app/(app)/r/[roomId]/layout.tsx`、`docs/**` |
| entry 入口 | `src/app/page.tsx`、`src/app/(app)/login/**`、`src/app/(app)/rooms/**`、`src/app/(app)/join/**`、`src/components/entry/**`（新建） |
| room 房間首頁 | `src/app/(app)/r/[roomId]/page.tsx`、`.../mission/**`、`.../summary/**`、`src/components/home/**`（新建）、`src/components/summary/**`（新建） |
| tasks 任務 | `src/app/(app)/r/[roomId]/tasks/**`、`src/components/tasks/**`（新建） |
| journal 日誌與進度 | `src/app/(app)/r/[roomId]/journal/**`、`.../progress/**`、`src/components/journal/**`、`src/components/progress/**`（新建） |

## 檢查
- `npx tsc --noEmit` 與 `npx eslint src` 要通過。**不要**執行 `next build` 或 `next dev`（會和其他 agent 搶 `.next`），整合時由 main 執行。
- 完成後不要 commit；回報：改了哪些檔案、做了哪些 WORKBOOK 編號、需要 main 補的東西。
