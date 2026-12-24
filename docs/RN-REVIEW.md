# 拍拍 原生 App：第三方產品審查（2026-12-10）

> 審查者角度：第一次拿到 APK、拿 App Store／Play 上架標準來看。對照組是網頁版（`src/app/(app)/**`、`src/components/**`，擁有者喜歡的版本）。
> 依據：`ui-ux-pro-max` 優先序表（1 無障礙、2 觸控與互動、5 版面、7 動畫、9 導覽）、Emil Kowalski 設計工程原則（只動 transform／opacity、進場 ease-out、不從 scale(0) 出現、手勢可中斷、速度＋距離判斷關閉、減少動態）、`design-critique` 的結構（第一印象 → 可用性 → 層級 → 一致性 → 無障礙）、`ux-copy`（短、暖、動詞開頭、說結果不說機制）。
> 下面「規則」欄的代號：**A**＝無障礙、**T**＝觸控與互動、**L**＝版面、**M**＝動畫（Emil）、**N**＝導覽、**C**＝文案。

---

## 1. 整體印象

第一眼：**像一個還在拼裝的原型**。打開就是登入頁（沒有任何「這是什麼 App」的說明）；登入後相機頁上下塞了兩顆大圓鈕（相機自己的快門＋分頁列中間的快門）；好幾顆按鈕按了只會震動、什麼都沒發生。網頁版有的「開場介紹」「房間泡泡」「計時動畫」在原生版都不見了。

最大的單一問題（根因）：**所有底部面板（Sheet）在實機上打不開**。`@gorhom/bottom-sheet` v5 的 `BottomSheetModal` 在 RN 0.88＋Reanimated 4.7＋Gesture Handler 3 的組合下 `present()` 沒有效果——旅程「＋」、我 › 照片、相機的「要拍給哪個旅程？」、留言、表情、檢舉……全部是同一個原因。擁有者說的「＋ 沒反應」「點照片只會震動」都是它。

做得好的地方：資料層（離線佇列、秒開快照、時鐘校正）很扎實；按壓回饋（PressableScale 彈簧＋觸感）一致；拍立得的視覺語言、海豹吉祥物、天空藍＋陽光黃很有個性；房間內頁、建房精靈、設定頁的完成度高。

---

## 2. 逐頁對照與決定

| # | 畫面／流程 | 網頁版 | 原生版（審查前） | 問題 | 嚴重度 | 決定（已實作） | 規則 |
|---|---|---|---|---|---|---|---|
| 1 | 第一次打開 | `/` 宣傳首頁：兩張漂浮拍立得、❤️5／🔥👏 泡泡、海豹拍手、「跟朋友拍一張 一起往前」、開始使用 | 直接是登入頁 | 新使用者不知道 App 在做什麼就被要求登入；上架審查也會覺得突兀 | 🔴 | **新增 4 頁介紹**（`app/intro.tsx`、`src/features/onboarding/*`）：①拍立得＋泡泡（網頁首頁移植）②拍一張就出發（相機方框裡海豹划船＋計時）③開一個旅程（旅程牆＋🔥）④互相加油（限時動態環＋叩叩）。右上「略過」、下方圓點跟著手指、「下一步」→ 最後「開始使用」→ 登入。只出現一次（MMKV `paipai-device` / `intro:seen`，登出不會再跑出來）；設定 › 關於拍拍 ›「看看拍拍怎麼玩」可再看 | N、C、M |
| 2 | 底部面板（所有 Sheet） | 自製 Sheet，正常 | gorhom BottomSheetModal，實機打不開 | 至少 25 個面板＝25 組「按了沒反應」的按鈕 | 🔴 | **換掉底層**：`src/ui/SheetBase.tsx`（RN `Modal`＋Reanimated＋GH Pan），`Sheet`／`ScrollSheet`／`CommentsSheet` 介面不變。下拖用「距離 30% 或速度 > 900」判斷（Emil：快速一甩就能關）、往上拖有阻尼、關閉用 drawer 曲線 `bezier(0.32,0.72,0,1)` 200ms（不用 ease-in）、背景透明度跟著位置；返回鍵＝關閉；鍵盤出現時面板整個上推（系統已縮視窗時只補差額）；內容比面板高時自動可捲動、只剩把手能拖 | T、M |
| 3 | 底部導覽 | 旅程｜（凸起快門）｜我；在相機頁中間鍵平常隱藏，快門捲走才浮出 | 浮起的圓角卡片＋永遠凸起的快門；在相機頁和相機自己的快門疊成兩顆大圓鈕；「動態」要從相機往上滑才進得去 | 兩個一樣的主動作（T：主要動作只能有一個）；最常用的「看朋友」藏在手勢後面（N：重要目的地要在導覽上看得到） | 🔴 | **動態｜旅程｜（拍照）｜探索｜我**（N：底部導覽 ≤ 5）。實心貼底列＋上緣細線（不再浮起）；中間拍照在其他頁是凸起的天空藍圓鈕，**回到相機頁時收回列裡變成一般的選中格**（彈簧動畫），不會再出現兩顆快門；動態有新照片時小紅點。動態、探索從 push 頁改成分頁（`app/(tabs)/feed.tsx`、`explore.tsx`） | N、T、L |
| 4 | 相機頁頂部 | 「🦭 今天 12月10日 週三」→ 朋友限時動態列 → **房間泡泡列**（像 IG 限時動態，選房間就換任務，計時中 ⏱，最後「＋ 更多」） | 房間膠囊（點了開 Sheet，Sheet 打不開）＋朋友限時動態列 | 選房間要兩步而且壞掉；朋友列佔掉一整排卻和「拍給哪裡」無關 | 🔴 | 頂列回到網頁樣子（今天＋日期＋🔥）；**房間泡泡列**（`RoomBubbles.tsx`）：選中黃環、計時中 ⏱ 章、今天有朋友新照片藍點、點別的房間＝換任務轉盤；計時中點別的房間 → 提示「抵達之後才能換」＋Warning 觸感；最後虛線「＋」→ 新增旅程面板（建立／邀請碼／找新夥伴）。**朋友的限時動態搬到「動態」分頁最上面**（和 IG 一樣，看朋友的地方集中在一起） | N、L |
| 5 | 相機頁下方 | 快門下面往下捲＝大家的瞬間 | 「大家的瞬間」把手：往上滑或點一下開一個 modal | 自創手勢、沒人知道能滑；和分頁列中間鈕搶位置 | 🟡 | 拿掉把手（動態是分頁了），相機方框因此變大約 50pt；送出照片時照片飛進分頁列的「動態」 | N、M |
| 6 | 計時中（任務進行中） | `TimerScene`：依封面的 SVG 動畫（划船、翻書、跑步…）＋大大的經過時間＋出發照 | 半透明深色疊層＋數字 | 擁有者說「動畫不見了」；只有數字，看不出「正在前進」 | 🟡 | `src/features/timer/RowingScene.tsx`：網頁划船場景的原生版——兩層往不同方向流的浪、起伏的小船、**拍拍海豹在船上划槳**（身體前後擺、槳一前一後），暫停時停在當下、減少動態時靜止；`ProgressRing.tsx`：經過時間外面一圈每分鐘繞一圈的環＋黃色亮點（秒針的感覺），暫停時停住。出發照拍立得仍在左上輕晃。全部 UI 執行緒，只動 transform／strokeDashoffset | M |
| 7 | 動態（大家的瞬間） | 相機下方的照片牆 | 從下往上推的 modal：拍立得白框卡片、一整排 5 個表情按鈕＋「回覆」 | 互動邏輯怪：每張卡都有 6 顆按鈕、白框讓照片變小、要點表情才算按讚；不像任何使用者熟悉的 App | 🔴 | **IG 式貼文**（`PostCard.tsx`）：頭列（頭像有限時動態時有彩色環、名字、旅程 · 任務、⋯）→ 滿版正方形照片（雙擊 ❤️＋愛心爆開）→ 動作列 ❤️ 💬 😊（❤️ 再點一次收回、😊 開表情面板，選過別的表情時顯示那個表情）→「小明、小華 和其他 3 人」→ 名字＋一句話 →「看全部 n 則留言」＋最新兩則 → 時間。計時紀錄的出發照縮圖、相框、「還沒送出」保留。列表最上面是朋友限時動態＋房間篩選，跟著捲走 | T、L、N |
| 8 | 我 › 照片 | （網頁點照片開 PostSheet） | 點照片只震動（Sheet 壞）；就算 Sheet 好了也只是「刪除這張？」確認 | 點照片的第一個結果是刪除＝危險且違反預期 | 🔴 | **全螢幕看圖**（`src/features/viewer/PhotoViewer.tsx`）：左右滑換張、捏合 1–4 倍、放大後拖著看、點兩下以點的位置放大／縮回、沒放大時往下拖關閉（背景跟著淡、照片微縮）、點一下收起資訊列；上方 ✕／「3 / 12」／⋯（看留言、去旅程、刪除這張→確認）；下方旅程 · 任務、那句話、日期時間、回應數、出發照切換。刪除後「5 秒可復原」在「我」頁也看得到了（之前「我」沒有 UndoBar，刪了的照片還會留 5 秒） | T、A、M |
| 9 | 旅程牆頂部 | 標題下兩顆膠囊「加入」「找新夥伴」＋右上「＋ 新房間」 | 只有一顆「＋」（開 Sheet → 壞） | 三個入口藏在一顆壞掉的按鈕後面 | 🔴 | 和網頁一樣：🦭＋「旅程」（下面一行「3 位夥伴正在計時」）＋右上藍色「＋ 新房間」（直接進建房精靈）；標題下「🎫 加入」「🧭 找新夥伴」膠囊（觸控 40pt＋間距 8） | N、T |
| 10 | 探索 | `/explore` | 原生 push 頁 | 入口只在旅程頁底 | 🟢 | 變成分頁（沒有返回鍵、底部讓出分頁列） | N |
| 11 | 我 | 個人卡、數字、照片、設定 | 同 | 照片點了沒反應（見 8） | 🔴 | 見 8 | — |
| 12 | 設定 › 關於 | — | 版本、法律文件、「打開網頁版」 | — | 🟢 | 加「看看拍拍怎麼玩」（再看一次介紹） | N |
| 13 | 登入／驗證碼 | 同 | 同 | 沒問題 | — | 不動（介紹看完才到這裡） | — |
| 14 | 房間內頁、建房、加入、任務、聊天、進度、小測驗、成果、Plus、設定子頁 | 同 | 原生，完成度高 | 裡面的面板全部受 #2 影響 | 🔴→✅ | #2 修好後全部可用；沒有改版面 | — |
| 15 | 限時動態 | StoryViewer | 透明 modal、下滑關閉、長按暫停 | 入口從相機頁搬到動態頁 | 🟢 | 保留（下滑關閉是業界慣例） | N |
| 16 | 每日一句 | — | 計時中顯示一句 | 擁有者在重新考慮內容 | — | **不動**（照指示） | — |

### 手勢總表（保留／拿掉）
| 手勢 | 決定 | 原因 |
|---|---|---|
| 相機往上滑開動態 | ❌ 拿掉 | 沒有可見提示、和分頁列搶位置；動態是分頁了 |
| 動態往下滑回相機 | ❌ 拿掉（跟著頁面一起） | 同上 |
| 任務轉盤左右滑 | ✅ 保留 | 膠囊本身就是提示（看得到旁邊的任務） |
| 相機捏合縮放、點兩下翻鏡頭、點一下對焦 | ✅ 保留 | 系統相機慣例 |
| 動態雙擊照片 ❤️ | ✅ 保留 | IG 慣例；動作列也有 ❤️ 按鈕（不能只靠手勢，T） |
| 限時動態左右點、下滑關閉、長按暫停 | ✅ 保留 | IG 慣例 |
| 面板下拖關閉 | ✅ 保留＋修好 | 有把手提示；背景、返回鍵也能關 |
| 看圖左右滑、捏合、下拖關閉 | ✅ 新增 | 相簿慣例；✕ 鍵也能關（不能只靠手勢） |
| 介紹頁左右滑 | ✅ 新增 | 有「下一步」按鈕與圓點（不能只靠手勢） |

---

## 3. 層級（Visual Hierarchy）
- **相機頁**：眼睛第一個看到的應該是方框與快門。之前上面有兩排頭像、下面有把手＋兩顆圓鈕，視線被拉散；現在是 今天 → 房間泡泡 → 方框 → 任務 → 快門，一條直線往下。
- **動態**：照片滿版、動作列 icon 26pt 黑色線條（和 IG 一樣讓照片當主角），表情改成次要（😊 進面板）。
- **旅程**：主要動作「＋ 新房間」用唯一的藍色實心，「加入／找新夥伴」用淡色膠囊（次要）。

## 4. 一致性
| 元素 | 問題 | 處理 |
|---|---|---|
| 底部面板 | 兩種實作（gorhom＋自己的 ScrollSheet） | 全部統一到 SheetBase |
| 分頁切換 | 從房間頁 `router.push("/feed")` 會疊出第二份分頁 | 分頁一律 `dismissTo`／`navigate`（房間「看全部」、推播 route 也是） |
| 返回 | 探索頁在分頁裡仍有返回鈕 | `PageHeader back={false}` |
| 文案 | 「大家的瞬間」「動態」混用 | 分頁與頁首叫「動態」（擁有者的說法）；內文仍可用「瞬間」 |

## 5. 無障礙與觸控
- 新增的每個按鈕都有 `accessibilityLabel`、≥ 44pt（分頁格 60pt 高、動作列 44×44、泡泡 74pt 寬）、按下縮放＋觸感（T）。
- 房間泡泡是 `radiogroup`／`radio`＋`selected`；分頁 `tab`＋`selected`；介紹頁圓點報「第 2 頁，共 4 頁」（A）。
- 動畫：全部尊重「減少動態」（Reanimated `useReducedMotion`：場景靜止、介紹頁只淡入不位移、面板改短淡入）（M）。
- 已知小例外：介紹頁圓點的寬度動畫（8→26pt）動的是 width，元素極小、只有 4 個，影響可忽略。

## 6. 文案（ux-copy）
短、暖、說結果：「略過／下一步／開始使用」「拍一張就出發」「出發時拍一張開始計時，抵達再拍一張就完成，時間拍拍幫你記。」「叩叩！今天拍了嗎？」「留個言…」「看全部 3 則留言」「新房間」「加入」「找新夥伴」。英文同步（`src/i18n/locales/en/*`）。

## 7. 審查用的機械檢查
- 空的／沒作用的 onPress：用 TS AST 掃 `PressableScale／Pressable／Button` 沒有 onPress 或 `() => {}`：**0 個**（唯一命中是誤判）。根因是 #2（有 onPress，但打開的 Sheet 不出來）。
- 不存在的路徑：所有 `push/navigate/replace/dismissTo` 目標都對得上 `app/` 的檔案（`/feed`、`/explore` 改成分頁後也對）。
- openWeb：只剩 設定 › 關於「打開網頁版」與法律文件「在瀏覽器打開」（刻意保留）。

## 8. 剩下的問題（之後）
1. **要在實機驗證**：SheetBase 在 Android 的鍵盤推升（edge-to-edge 下 Modal 視窗是否自己縮）、看圖的捏合與 FlatList 左右滑同時存在時的手感、分頁列在三鍵導覽手機上的高度。
2. `@gorhom/bottom-sheet` 還在 `package.json`（沒有程式用到了）；下次動原生依賴時可以移除。
3. 計時場景目前所有封面都是划船；網頁還有翻書、跑步、打字、寫字、爬山，可以照同樣的分層方式補。
4. 動態目前是 30 筆一頁的本機分頁；貼文很多時可加「回到最上面」（再點一次「動態」分頁）。
5. 介紹頁只在「沒登入」時出現；示範模式（自動登入）不會看到——要截介紹頁可以從 設定 › 關於 ›「看看拍拍怎麼玩」進去（testID `about-intro`）。

## 9. testID（給 Maestro）
`onboarding`、`onboarding-pager`、`onboarding-page-<i>`、`onboarding-next`、`onboarding-skip`、`onboarding-start`、`about-intro`；
`tab-feed`、`tab-rooms`、`tab-camera`、`tab-explore`、`tab-me`；
`camera-rooms`、`camera-room-<roomId>`、`camera-room-add`、`camera-streak`、`camera-gallery`、`camera-flip`、`camera-flash`、`camera-text-mode`、`camera-retake`、`camera-timer-toggle`、`camera-pomodoro`、`shutter`、`task-dial`、`new-journey-sheet`、`new-journey-create|join|explore`；
`rooms-create`、`rooms-join`、`rooms-explore`、`rooms-explore-footer`、`rooms-room-<roomId>`、`rooms-toggle-ended`、`rooms-empty-create|join`；
`feed-post-<postId>`（＋`-avatar`、`-room`、`-more`、`-like`、`-comment`、`-emoji`、`-reactors`、`-swap`、`-all-comments`、`-add-comment`）、`post-photo`、`feed-empty-shoot`、`feed-end-shoot`、`comments-sheet`、`comments-input`、`comments-send`、`reaction-picker`、`reactors-sheet`；
`me-photo-<i>`、`photos-photo-<i>`、`photos-back`、`viewer-page-<i>`、`viewer-close`、`viewer-more`、`viewer-swap`、`viewer-comments`、`viewer-menu`、`viewer-menu-comments|room|delete`、`own-post-sheet`、`own-post-cancel`、`own-post-delete`；
`explore-search`、`explore-filter-<key>`、`explore-room-<id>`、`explore-create`。
**拿掉的**：`moments-handle`（改點 `tab-feed`）、`room-picker`（改點 `camera-room-<id>`／`camera-room-add`）。`story-me`／`story-friend` 現在在動態分頁。

## 10. E2E 回饋修正（2026-12-13，run 49067005723）
- **返回鍵把 App 丟到背景**：`app.config.ts` 的 `android.predictiveBackGestureEnabled` 改回 `false`（打開時 Android 13+ 返回事件不進 `onBackPressed`，RN BackHandler／導覽收不到，系統直接把 App 移到背景）。建房精靈第 2、3 步返回＝上一步、第 1 步有輸入＝先問要不要離開；加入的預覽返回＝回到輸入邀請碼。新增 `13_back` 流程逐層按返回鍵驗證。
- **旅程牆拍立得重疊**：拿掉 FlashList masonry（估計高度＋aspectRatio 量不準），改成兩個一般的直向 flex 欄；探索的欄位 `alignItems: flex-start`。
- **動態頂列透出內容**：頂列改成疊在列表上面的不透明層（zIndex），捲動時大標題淡出、置中小標題淡入、下緣細線出現。
- **建房封面空白**：封面格用螢幕寬算出像素寬高（百分比寬＋aspectRatio 在換行列裡算成 0 高）；房間設定的封面面板同樣修正。
- **房間浮動「拍一張」**：內容底部留 FAB 高度＋間距；往下捲收起、往上捲／到頂／到底出現。
- **介紹頁第 4 頁**：朋友的貼文拍立得（❤️ 💬 😊）＋飄起來的表情＋朋友留言泡泡＋「叩叩」＋拍手海豹。
- **小螢幕**：快門列 104→120（快門下緣不再壓到分頁列）；Plus 捲過主視覺後狀態列後面補深色底。
- 新 testID：`create-step-<n>`、`create-name`、`create-cover-<key>`、`create-cover-photo`、`create-next`、`create-back`、`create-close`、`create-submit`、`create-template-<id>`、`create-main-title`、`create-share`、`create-enter-room`；`join-input`、`join-submit`、`join-preview`、`join-confirm`、`join-change`、`join-success`、`join-go-room`、`join-snap`、`join-close`；`room-back`、`room-menu`、`room-members`、`room-snap`、`tasks-add`、`progress-summary`；`story-heart`；`reaction-emoji-<i>`；`room-preview`；`feed-header`；`rooms-wall`。
- **限時動態打開就自己關**（E2E 抓到的 App 問題）：進度條的 `withTiming` 在系統「移除動畫」（動畫速度 0，CI 模擬器就是這樣）時被 Reanimated 瞬間做完 → 一打開就跳下一張、看完關掉。進度條改 `ReduceMotion.Never`（它是計時器）。示範建置每張 60 秒（只為了自動測試）。
- **加入頁「加入」鈕被鍵盤蓋住**：外層改 KeyboardAvoidingView（安全區留白放裡層，不然收鍵盤後鈕貼底）。示範模式邀請碼預覽改用本機資料；成功頁主按鈕「進房間」。
- **返回鍵在分頁上**：`backBehavior="initialRoute"`——其他分頁先回相機，相機頁才離開 App。
- E2E 流程沒過時，`run-e2e.sh` 會把當下的 `maestro hierarchy` 攤平成 `hierarchy-fail-<flow>.txt` 一起推到 e2e-shots（看得出元素是不存在、在畫面外，還是選擇器寫錯）。小螢幕上 scrollUntilVisible 找到的列可能還在分頁列後面，流程用 `subflows/nudge-up.yaml` 推上來再點。

## 11. 實機回饋修正（2026-12-24，Samsung 實機）
- **相機權限**：`expo-image-picker` 外掛的 `cameraPermission: false` 會把 `android.permission.CAMERA` 加進封鎖清單（`tools:node="remove"`），連 expo-camera 宣告的也一起拿掉 → App 問不到、系統設定裡沒有相機。改成字串（只給 iOS 用）。另外擋掉 `READ/WRITE_EXTERNAL_STORAGE`、`READ_MEDIA_*`：選照片走系統照片挑選器，不需要儲存權限（Android 不再呼叫 `requestMediaLibraryPermissionsAsync`）。相機方框：沒問過＝說明＋「打開相機」（系統對話框）；拒絕且不再詢問＝「去設定打開」＋步驟說明；從設定回來（AppState active）自動重讀權限。APK 建置會檢查 manifest 一定有 CAMERA；煙霧測試把 `dumpsys package` 的權限存成 `smoke/permissions.txt`（`CAMERA_DECLARED`）。
- **返回時文字殘留**：每個 Stack 用 `screenLayout` 包 `LayoutAnimationConfig skipExiting`（畫面關掉時裡面的 Reanimated `exiting` 不跑，不會在上一頁上面淡出）；推入頁改 `ios_from_right`（Android：新頁蓋上、舊頁退 30%，200ms，不淡入淡出；iOS 照原生）。`src/features/nav/screenLayout.tsx`。
- **旅程牆**：拿掉最下面的「找新夥伴」卡（探索是分頁＋頂部膠囊）；已結束的旅程自成一區（標題列一直在、點開才排拍立得）。拍立得左下角徽章：已結束 ✓／已到期／目標達成／最後一天／剩 N 天（≤7）／N 天後出發（`journeyPhase.ts`）。
- **到期詢問**：結束日過了但還是進行中（資料庫不會自己結束）→ 房間頂部橫幅；房主打開房間時跳面板「延長 3／7／14／30 天」或「結束旅程」（再按一次確定）＋「之後再說」（一天最多問一次）。目標達成但不是「達標自動結束」→ 問一次「繼續一起走／結束」。結束後接著開 M4 的最後感想＋回顧（`openJourneyReview`）。已結束＝綠色旗子橫幅＋「看回顧」。示範資料把「30 天完成個人網站」改成前天到期、我也是管理員（只在 App 示範建置）。
- **封面**：6 個封面改成插畫場景（`CoverScenes.tsx`，react-native-svg）：帆船海景、窗邊書桌、晨跑跑道、夜裡寫程式、讀書角、雲海山峰；寬的地方看整景，方的地方（拍立得）以主角為中心裁切並補上方的天空細節。新增封面種類需要放寬資料庫 `rooms.cover` 的 check，這次沒做。
- **介紹頁**：第 1 頁是三欄慢慢捲的照片格子牆（出發／抵達標籤、表情、誰拍的），海豹從牆後面探頭；照片在 `mobile/assets/onboarding/photo-1…8.jpg`，同檔名覆蓋就能換成真照片（README 在同一個資料夾）；現在的圖是 `mobile/scripts/gen-onboarding-photos.py` 畫的。第 3、4 頁海豹移到不壓卡片的位置；第 2、4 頁小拍立得用照片。
- **我 › 我的照片**：一列三格、每格 flex:1＋正方形（原本 flexWrap＋算出來的寬度在 Pixel 6 上加總超過一點點，變成兩欄靠左）。
- 新 testID：`journey-banner-<ended|due|goal|last|ending>`、`journey-decide`、`journey-review`、`journey-due-sheet`、`journey-extend-<n>`、`journey-extend`、`journey-end`、`journey-keep-going`、`journey-due-later`、`me-photo-grid`。拿掉 `rooms-explore-footer`。
