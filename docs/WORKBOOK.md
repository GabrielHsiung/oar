# 同航 OAR｜工作書

> 這份檔案是專案的「樂高字典」：每個工作項目一個編號，換對話、換 agent 都以這裡為準。
> 完成一項就把 `- [ ]` 改成 `- [x]`，並在最後的進度紀錄加一行。

## 總覽

同航是讓一群有共同目標的人，一起建立房間、寫下初衷、記錄每日行動、互相鼓勵，最後看見共同成果的 Web App。

- 產品三核心：**初衷**（為什麼出發）、**行動**（今天做了什麼）、**成果**（一起抵達了哪裡）。
- 設計原則：Keep It Simple。遊戲化只是輔助；船只是進度的視覺化，不升級、不餵養、不買道具。
- 技術：Next.js 15（App Router）＋ TypeScript ＋ Tailwind CSS v4 ＋ Lucide；Phase 2 接 Supabase（Auth、Postgres＋RLS、Realtime、Storage），部署 Vercel。
- 規格來源：`docs/PRD.md`。
- 編號規則：樂高式編號，字母是區塊、數字是零件（A-1、A-2…）。

## 畫面地圖

| 路徑 | 畫面 | PRD |
|---|---|---|
| `/` | 首頁：理念介紹、開始使用 | §13 新使用者 |
| `/login` | 登入／註冊（Phase 1 為示範） | §17 P0 |
| `/rooms` | 我的房間：進行中與已完成的旅程 | §12 |
| `/rooms/new` | 建立房間流程（基本資料 → 共同使命 → 期間與目標 → 任務 → 邀請） | §5.1 |
| `/join` | 用邀請碼加入 | §5.1 E |
| `/r/[id]` | 房間首頁：初衷摘要、船隻、成員今日狀態、動態、快速開始 | §12.1 |
| `/r/[id]/mission` | 共同使命全文＋修改紀錄 | §5.1 B、§5.2 |
| `/r/[id]/tasks` | 我的任務：計時、手動補登、數量、Checklist、自由紀錄 | §6、§12.2 |
| `/r/[id]/journal` | 同行日誌：今天的紀錄、房間共享、私人、過去回顧 | §10、§12.3 |
| `/r/[id]/progress` | 我的進度：完成率、累積、每日紀錄、趨勢、共同成果 | §12.4 |
| `/r/[id]/summary` | 旅程成果頁 | §11 |

## 工作項目清單

負責欄：main 主控、entry 入口與建房、room 房間首頁、tasks 任務、journal 日誌與進度。

### A　專案骨架與設計系統（Phase 1）
- [x] A-1　Next.js＋TypeScript＋Tailwind v4 專案骨架（main）
- [x] A-2　Design tokens：海洋藍／米白／柔和綠／深灰，系統字體（main）
- [x] A-3　共用元件：Button、ProgressBar、Avatar、Field、Segmented、Sheet、Toast、Layout（main）
- [x] A-4　領域型別，對應 PRD §15 資料表（main）
- [x] A-5　Prototype 資料層：假資料 seed、localStorage store、actions（main）
- [x] A-6　進度計算 selectors：個人、共同、成員狀態、連續天數（main）
- [x] A-7　共同船隻 SVG 插畫（main）
- [x] A-8　房間外框：底部四分頁、進行中計時列（main）

### B　入口與建立房間（Phase 1）
- [x] B-1　首頁 Landing：理念、三核心、開始使用（entry）
- [x] B-2　登入／註冊示範頁（entry）
- [x] B-3　我的房間列表（entry）
- [x] B-4　建立房間流程：基本資料、共同使命四問、期間、計量方式、每日任務、邀請碼（entry）
- [x] B-5　邀請碼加入（entry）

### C　房間首頁與成果（Phase 1）
- [x] C-1　房間首頁：名稱、初衷摘要、船隻與共同進度、成員今日狀態、今日動態、快速開始（room）
- [x] C-2　鼓勵反應：加油／很棒／繼續努力／愛心（room）
- [x] C-3　共同使命頁：全文＋修改紀錄＋管理員編輯（room）
- [x] C-4　邀請朋友：邀請碼與複製連結（room）
- [x] C-5　旅程成果頁（room）

### D　任務（Phase 1）
- [x] D-1　時間型：一鍵開始、暫停、繼續、結束、分段累積、重新整理可恢復（tasks）
- [x] D-2　手動補登時間，標示為手動紀錄（tasks）
- [x] D-3　數量型：輸入、累積、修改錯誤紀錄（tasks）
- [x] D-4　Checklist：新增、編輯、勾選、完成率（tasks）
- [x] D-5　自由紀錄（不增加船隻進度）（tasks）
- [x] D-6　設定今天為休息日（tasks）

### E　日誌與個人進度（Phase 1）
- [x] E-1　同行日誌：寫今天的紀錄、四個提示、私人／房間共享（journal）
- [x] E-2　日誌列表：房間共享、我的私人、依日期回顧（journal）
- [x] E-3　我的進度：完成率、累積、連續天數、每日長條圖、共同成果（journal）

### F　整合與驗收（Phase 1）
- [x] F-1　全站手機版截圖檢查（main）
- [x] F-2　`next build` 通過、README 安裝與部署說明（main）

### G　資料庫與登入（Phase 2）
- [ ] G-1　建立 Supabase 專案、環境變數（⏳ 等使用者：README 第 3 節）
- [x] G-2　Migration：PRD §15 全部資料表＋`mission_revisions`
- [x] G-3　RLS：只有成員能讀房間；私人日誌只有作者；只能改自己的紀錄
- [x] G-4　Supabase Auth（Email magic link）＋ profiles 觸發器
- [x] G-5　建立房間、邀請碼加入改走資料庫（RPC：`join_room(code)`）
- [x] G-6　資料層替換：`usePrototype()` 的 actions 換成 Supabase 呼叫

### H　任務系統上線（Phase 3）
- [x] H-1　計時器存資料庫：同時只能一個（partial unique index）、時間戳記計算、時區
- [x] H-2　手動新增、數量、Checklist 寫入資料庫
- [x] H-3　個人目標與進度由資料庫計算

### I　共同旅程即時化（Phase 4）
- [x] I-1　共同進度由資料庫 view 計算
- [x] I-2　Supabase Realtime：成員狀態、動態即時更新
- [x] I-3　鼓勵反應寫入資料庫

### J　日誌與成果上線（Phase 5）
- [x] J-1　日誌存資料庫（私人 RLS）
- [x] J-2　成果頁資料庫版
- [x] J-3　分享成果卡圖片

### K　測試與部署（Phase 6）
- [ ] K-1　多帳號測試（PRD §18 驗收清單）
- [ ] K-2　權限測試：不同房間資料不可互讀
- [ ] K-3　部署 Vercel（⏳ 等使用者在 Vercel 匯入 repo）
- [ ] K-4　接上真的 Supabase 後，兩個帳號實機跑 PRD §18 驗收清單

### L　PWA（P1）
- [x] L-1　manifest、App 圖示、加到主畫面（不含離線）

### N　Design v2：App 感、圖示化（使用者回饋 2026-12-01）
- [x] N-1　設計規範 `docs/DESIGN-V2.md`＋共用元件 `ui/App.tsx`、底部導覽改版（main）
- [x] N-2　房間首頁／共同使命／成果頁（room）
- [x] N-3　任務頁＋全螢幕專注計時（tasks）
- [x] N-4　日誌／進度（journal）
- [x] N-5　首頁／登入／我的房間／加入／建房精靈（entry）

### M　上架 App Store／Google Play（之後）
- [ ] M-1　Capacitor 包裝（iOS／Android 專案、圖示、啟動畫面）
- [ ] M-2　原生功能（蘋果審核要求不能只是網頁殼）：推播提醒、震動回饋、主畫面小工具
- [ ] M-3　帳號：Google Play 開發者（一次 25 美元）、Apple Developer（每年 99 美元）— 使用者申請
- [ ] M-4　隱私權政策頁、刪除帳號功能（兩家商店都要求）
- [ ] M-5　送審

### P　v3：使用者 12/2 需求（見 docs/V3.md）
- [x] P-1　紀錄小備忘＋照片（Supabase Storage 私人 bucket）
- [ ] P-2　Google 登入（程式完成；⏳ 等使用者在 Google Cloud 建 OAuth 金鑰、Supabase 開 Google provider）
- [x] P-3　插畫系統（6 封面場景、6 空白狀態）、封面照片
- [x] P-4　日期倒數、不設期限、達標自動結束
- [x] P-5　四種目標模式（大家累積／每人×人數／各自／不設）
- [x] P-6　聊天室（文字＋照片、即時、未讀）
- [x] P-7　房主改任務、成員加個人任務、個人每日目標
- [x] P-8　敲一下、通知中心、夥伴開始／達標通知、Web Push（Edge Function send-push）

### Q　v4：12/2 下午回饋（見 docs/V4.md）
- [x] Q-1　動畫（換頁、卡片依序浮現、按壓、Sheet 滑出、數字滾動）＋完成煙火
- [x] Q-2　首頁兩個入口說清楚、版面不擋內容；運動封面小人重畫
- [x] Q-3　個人資料頁 /me（名字、頭像照片、顏色、自我介紹、推播、登出）
- [x] Q-4　任務分天（日期列補做）、一次補登多天（表格／貼文字）、累計型「讀到第幾頁」
- [x] Q-5　聊天 @提及（被提到一定收到通知）
- [x] Q-6　「計時中」→「前進中」
- [x] Q-7　日誌整合行動紀錄（備註＋照片）、照片牆
- [x] Q-8　探索公開房間、申請加入、房主核可（v6，見 docs/V6.md）
- [x] Q-9　階段回顧與房主小測驗（v6，見 docs/V6.md）

### R　v5：12/3 回饋（見 docs/V5.md）
- [x] R-0　資料層：排程／一週 N 天／打勾型／每日清單／提醒時間／私人計時備註／按讚留言；finish_timer_v2；pg_cron 每日提醒
- [x] R-1　任務：排程設定、打勾型大勾勾、本週點點、每日清單、沒排到的任務收起來、目標用語統一
- [x] R-2　計時：結束時「記一下這段」（公開／私人、同時算進）、番茄鐘、依封面的計時動畫、常駐「前進中」通知、桌面捷徑
- [x] R-3　首頁：今天團隊看板（幾趴、點人提醒）、🔥 連續天數與慶祝、航行背景時段＋森林島、目標說明
- [x] R-4　日誌 Threads 化（愛心、留言、照片）、房間設定每日提醒時間

## 進度紀錄

- 2026-12-01　A-1～A-8 完成：骨架、設計系統、假資料層、船隻插畫、房間外框。
- 2026-12-01　B、C、D、E 區由 entry／room／tasks／journal 四個 agent 平行完成；F-1 手機版 390px 逐頁截圖檢查、F-2 `next build` 通過。
- 2026-12-01　整合修正：進度頁共同成果版面、色碼改 token（sun-700／coral-700）、已結束房間擋計時與紀錄、私人改共享會產生動態、邀請連結 `/join?code=` 自動帶入、任務頁不重複顯示底部計時列。

- 2026-12-01　Phase 2～5 程式完成（sync／auth／share 三個 agent 平行＋main 整合）：
  - 資料庫：`supabase/migrations/` 兩支 migration，12 張表＋RLS＋計時器／建房／加入 RPC＋使命修改 trigger＋`room_progress` view；`bash supabase/tests/run-local.sh` 本機跑完 PRD §18 權限與流程測試全數通過。
  - 雙模式：沒有 Supabase 環境變數＝示範模式（行為與 Phase 1 相同，已回歸測試）；有＝正式模式（magic link＋6 位數驗證碼登入、/welcome 設名字、樂觀更新＋差異同步、Realtime）。
  - 成果卡 PNG（Canvas，可分享或下載）、PWA 安裝。
  - 尚未在真的 Supabase 專案實機驗證（K-4）。

- 2026-12-02　Design v2 完成：全站改成 App 風（圖示方塊、卡片、進度圓環、頭像列、大按鈕、底部分頁），任務頁加全螢幕專注計時；`cn` 改用 tailwind-merge。已用 390px 截圖檢查並回歸測試（計時、建房、加入、日誌私人、成果卡）。正式站 oar-hazel.vercel.app 已接 Supabase（專案 njycmcbibxgbeqhdksrp）。

- 2026-12-02　v3 上線：上述 P 區功能；資料庫拆成 v3_01～v3_09 套用到 Supabase；推播 Edge Function 已部署並測通。

## 待決定（下一輪）
- 時間型／自由紀錄目前不能修改或刪除（只有數量型可以）；手動補登填錯要不要開放修改？
- 連續達標天數遇到休息日是否跳過不中斷？
- weekly／total 週期的時間、數量任務目前仍以「今天」顯示進度，需要時補依週期計算。
- 建房流程的額外任務一律不計入共同進度。


- 2026-12-03　v5 上線：R-0 資料層（main）＋R-1～R-4 四個 agent 平行完成；本機 DB 測試、tsc、eslint、build、390px 截圖、e2e 全過。
- 2026-12-03　v6 上線：探索公開房間＋申請加入＋房主核可、每週回顧、房主出題（選擇題／反思題，作答後才看得到答案）。資料庫 v6_01～v6_04、推播主題通知；S-1／S-2 兩個 agent 平行完成，main 整合首頁卡片。
- 2026-12-04　v7 上線：每日計畫（清單項目綁日期、只加給某天、房主貼上整份計畫）、日期列顯示整段旅程（預覽未來、錯過 n 天）、封存／退出／刪除房間、提醒跨午夜修正、文字框不可拉大、翻書動畫書籤與速度。T-1／T-2 平行完成。
- 2026-12-06　v8「快門」改版上線：登入後首頁＝方框相機（/snap），拍出發照開始計時、拍抵達照結束、其他任務拍照打卡；Locket 式照片串（字幕泡泡、出發照小圖、表情回應、雙擊愛心、回覆）；年輕化配色與底部三鍵導覽（旅程／相機／我）、新首頁。U-1／U-2／U-3 平行完成。
- 2026-12-06　v9：品牌「拍拍 Paipai」＋海豹吉祥物、天空藍／陽光黃配色、方塊房間卡、朋友限時動態、Capacitor 原生殼（Android APK／iOS 建置工作流程）。見 docs/V9.md、docs/NATIVE.md。
