# 同航 OAR

> Together, We Move Forward.

讓一群有共同目標的人一起建立房間、寫下初衷、記錄每日行動、互相鼓勵，最後看見共同完成的成果。

目前進度：**Phase 1 — UI Prototype**。所有頁面都可以操作，但資料是示範資料，只存在你自己的瀏覽器（localStorage），還沒有連接資料庫，也不會同步給其他人。頁面上標有「示範資料」的地方都是假資料。

- 產品規格：[`docs/PRD.md`](docs/PRD.md)
- 工作書（樂高編號 A-1、A-2…，換對話以這裡為準）：[`docs/WORKBOOK.md`](docs/WORKBOOK.md)
- 多人／多 agent 開發規則：[`docs/CONTRACT.md`](docs/CONTRACT.md)

---

## 1. 在 Mac 上啟動

需要 Node.js 20 以上（建議用 [nvm](https://github.com/nvm-sh/nvm) 或 `brew install node`）。

```bash
git clone https://github.com/GabrielHsiung/oar.git
cd oar
npm install
npm run dev
```

打開 <http://localhost:3000>。建議用 Chrome 開發者工具切到 iPhone 尺寸（⌥⌘I → 切換裝置工具列）看手機版。

同一個 Wi-Fi 下想用手機實際看：`npm run dev -- -H 0.0.0.0`，再用手機開 `http://你的Mac的IP:3000`（IP 在「系統設定 → Wi-Fi → 詳細資訊」）。

其他指令：

| 指令 | 用途 |
|---|---|
| `npm run build` | 正式建置（部署前先跑，確認沒有錯誤） |
| `npm run lint` | 程式風格檢查 |
| `npx tsc --noEmit` | 型別檢查 |

### 示範資料怎麼玩

- 從首頁按「開始使用」→「以示範帳號進入」，你會是「以約」，已經在 4 個房間裡：
  - **30 天讀經同行**（第 20 天，時間型，小明正在讀經中）
  - **研究所備考 90 天**（時間＋數量）
  - **30 天完成個人網站**（Checklist 里程碑）
  - **21 天運動同行**（已結束，可看成果頁）
- 邀請碼可以試 `EXAM90`、`SAIL28`。
- 計時器開始後重新整理頁面，時間會繼續（以時間戳記計算）。
- 開兩個分頁可以模擬「即時」：一個分頁開始計時，另一個分頁的房間首頁會看到狀態變化。
- 想回到初始狀態：「我的房間」右上角「重設示範資料」。

---

## 2. 專案結構

```
src/
  app/
    page.tsx                  首頁 Landing
    (app)/                    登入後的區域（提供示範資料與提示訊息）
      login/                  登入（Phase 1 為示範）
      rooms/                  我的房間、rooms/new 建立房間流程
      join/                   邀請碼加入
      r/[roomId]/             房間（底部四分頁）
        page.tsx              房間首頁：初衷、船隻、成員狀態、動態
        tasks/                我的任務：計時、補登、數量、Checklist
        journal/              同行日誌
        progress/             我的進度
        mission/              共同使命全文＋修改紀錄
        summary/              旅程成果頁
  components/
    ui/                       共用元件（Button、ProgressBar、Sheet…）
    boat/Voyage.tsx           共同船隻插畫（SVG）
    room/                     房間外框、進行中計時列、封面
    entry/ home/ tasks/ journal/ progress/ summary/   各頁面的元件
  lib/
    types.ts                  資料型別（對應 PRD §15 資料表）
    selectors.ts              所有進度計算（共同進度、個人進度、成員狀態）
    store/prototype-store.tsx Phase 1 資料層（localStorage）— Phase 2 換成 Supabase
    mock/seed.ts              ⚠️ 示範資料
    dates.ts format.ts        日期與數字格式
docs/                         PRD、工作書、模組合約
```

### 架構選擇與原因

| 決定 | 原因 |
|---|---|
| 頁面只透過 `usePrototype()` 拿資料與呼叫 `actions.*` | Phase 2 把 actions 換成 Supabase 呼叫時，頁面幾乎不用改。 |
| 進度計算集中在 `lib/selectors.ts` 的純函式 | 規則只寫一次；Phase 2 資料庫 view 照同一套規則實作，前後一致。 |
| 進度只從「紀錄」計算，計時結束才轉成一筆紀錄 | 符合 PRD §2.3：每一筆進度都對應真實行動，不會憑空給分。 |
| 計時器存「開始時間戳記＋已累積秒數」，不存跳動的秒數 | 重新整理、關閉分頁都不會遺失；Phase 3 存進資料庫也同樣做法。 |
| 一個房間只有一種共同計量單位 | PRD §5.1 D：避免把分鐘和章數加在一起。其他單位的任務只算個人進度。 |
| 不裝 UI 套件、圖表套件 | Keep It Simple：介面元素少，自己寫更輕、更好控制風格。 |

---

## 3. 設定 Supabase（Phase 2 開始時做）

1. 到 <https://supabase.com> 用 GitHub 登入 → **New project**。Region 選 **Northeast Asia (Tokyo)**，記下資料庫密碼。
2. 專案建立後，到 **Project Settings → API** 複製：
   - `Project URL`
   - `anon public` key
3. 在專案根目錄建立 `.env.local`（這個檔案不會被 git 追蹤，不要上傳）：
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
4. **Authentication → URL Configuration**：Site URL 填 `http://localhost:3000`（部署後再加上 Vercel 網址）。
5. Phase 2 的工作（WORKBOOK G 區）會產生 `supabase/migrations/*.sql`：在 Supabase **SQL Editor** 貼上執行，或用 Supabase CLI：
   ```bash
   brew install supabase/tap/supabase
   supabase login
   supabase link --project-ref 你的專案ID
   supabase db push
   ```

`service_role` key 有完整權限，**永遠不要**放進前端或 `NEXT_PUBLIC_` 變數。

---

## 4. 部署到 Vercel

1. 先把程式推到 GitHub。
2. 到 <https://vercel.com> 用 GitHub 登入 → **Add New → Project** → 選 `oar` repo → Framework 會自動偵測 Next.js → **Deploy**。
3. Phase 2 之後：在 Vercel 專案 **Settings → Environment Variables** 加上 `.env.local` 那兩個變數，重新部署；並把 Vercel 網址加進 Supabase 的 Auth URL 設定。
4. 之後每次 `git push` 到 `main`，Vercel 會自動部署；開 Pull Request 會有預覽網址。

Phase 1 不需要任何環境變數，現在就可以部署給朋友看介面（但每個人看到的都是自己瀏覽器裡的示範資料）。

---

## 5. 下一步：Phase 2（資料庫與登入）

照 `docs/WORKBOOK.md` 的 G 區進行：

1. G-1 建立 Supabase 專案與環境變數（上面第 3 節）。
2. G-2 寫 migration：PRD §15 的資料表，加上 `mission_revisions`（共同使命修改紀錄）。
3. G-3 RLS：只有成員能讀房間資料；私人日誌只有作者能讀；只能新增／修改自己的紀錄；邀請碼加入走 `security definer` 的 RPC。
4. G-4 Supabase Auth（Email magic link）與 `profiles` 自動建立。
5. G-5／G-6 把 `lib/store/prototype-store.tsx` 的 actions 逐一換成 Supabase 呼叫，`mock/seed.ts` 只留給測試。

跟 Claude 說「繼續同航 Phase 2」，並讓它先讀 `docs/WORKBOOK.md`。
