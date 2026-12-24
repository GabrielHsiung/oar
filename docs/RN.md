# 拍拍 原生 App 搬家計畫（React Native／Expo）

> 2026-12-09 起。目標：iPhone 與 Android 都是真正的原生 App（一份程式），網頁版保留給沒裝 App 的人點連結用。

## 為什麼搬
- 目前 App = Capacitor 殼開網站：長按選字、下拉重整、捲動手感、跑版都要一個個補，而且 Apple 可能以「只是包網站」（審核 4.2）退件。
- 原生元件（捲動、鍵盤、安全區、手勢、相機、震動、推播、背景）由系統處理；桌面小工具也接得進來。

## 不變的東西（直接沿用）
- Supabase 整套：資料表、RLS、RPC、觸發、pg_cron、Edge Function、Storage。App 只是另一個前端。
- 商業邏輯：types、selectors、actions（樂觀更新＋diff 寫入）、mappers、diff、outbox、plans、frames 規則、dates。→ 抽成共用 `packages/core`（純 TS，不碰 DOM／localStorage）。
- 設計：天空藍＋陽光黃、海豹吉祥物、拍立得牆、文案。

## 結構
```
/            Next.js 網頁版（Vercel 照舊部署，根目錄不動）
/packages/core   共用純邏輯（網頁與 App 都 import；儲存、時間、平台用介面注入）
/mobile      Expo（SDK 最新）＋ expo-router ＋ TypeScript
```
- mobile 的主要套件：expo-router、react-native-reanimated、react-native-gesture-handler、expo-camera、expo-image、expo-haptics、expo-notifications、expo-web-browser／auth-session（Google）、@supabase/supabase-js＋AsyncStorage、MMKV（離線佇列）、expo-blur。
- Vercel 用 .vercelignore 排除 /mobile。

## 階段
| 階段 | 內容 | 完成時可以 |
|---|---|---|
| M0 骨架 | packages/core 抽出（網頁行為不變）、Expo 專案、設計 token、字型、導覽骨架（旅程｜快門｜我）、Email 驗證碼＋Google 登入、GitHub Actions 自動打包 Android APK | 手機裝新 App、登入、看到自己的旅程 |
| M1 核心 | 相機首頁（拍照＝計時開始／結束、文字模式、任務滑動選擇）、離線先記錄、大家的瞬間、表情、敲一下、朋友限時動態、下拉重整、震動 | 每天主要用法都在 App 裡 |
| M2 房間 | 旅程牆、房間首頁／任務／聊天／進度、建房、加入、設定頁、Plus、相框、檢舉封鎖、刪帳號 | 功能追平網頁版 |
| M3 原生加值 | 原生推播（FCM／APNs，含「朋友剛拍了」）、桌面小工具（Android Glance、iOS WidgetKit）、深連結、App 圖示與啟動畫面、上架素材 | 送審 |

## 上架需要（使用者）
- Google Play：開發者帳號一次 US$25。
- App Store：Apple Developer Program 每年 US$99（iPhone 安裝測試版 TestFlight 也需要）。
- iOS 打包需要 macOS（GitHub Actions 的 macOS 機器即可）或 Expo EAS（需 Expo 帳號，免費額度可用）。

## 規則
- 每一階段網頁版都要能照常建置部署；資料庫遷移照舊「不破壞、分段」。
- App 先用 Android APK 測（使用者是 Android）；iOS 等 Apple 帳號。

---

## M0 完成紀錄（2026-12-09）

### 做了什麼
**1. `packages/core`（共用純邏輯，網頁行為不變）**
- 搬進去：`types`、`dates`、`format`、`plans`、`frames`、`selectors`、`mock/seed`、`store/actions`、`store/diff`、`store/mappers`、`store/nudge-text`、`store/supabase-backend`、`auth/{email,oauth-name,needs-welcome}`，加上新的 `platform.ts`（注入介面）與 `index.ts`。
- 網頁原本的檔案（`src/lib/*.ts`、`src/lib/store/*.ts`、`src/components/auth/{email,oauth-name,needs-welcome}.ts`）變成一行轉出口 `export * from "@paipai/core/…"`，所有 import 路徑都不用改。
- `store/actions.ts` 原本碰到的三件平台事（`process.env.NEXT_PUBLIC_APP_VERSION`、`window.Capacitor`、示範模式 `localStorage`）改成 `configurePlatform({ appVersion, platform, storage })` 注入：網頁在 `src/lib/store/actions.ts`（`APP_VERSION`、`appPlatform` 也留在這裡），App 在 `mobile/src/lib/core-platform.ts`（MMKV）。
- 規則檢查：`npx tsc -p packages/core` 用**不含 DOM** 的 lib 編譯（`packages/core/tsconfig.json`；允許的全域只有 `env.d.ts` 的 setTimeout），偷用 window／document 會直接失敗。core 只能有相對路徑 import 與 `import type`（執行時不依賴任何套件）。
- 接法：根目錄 `tsconfig.json` 的 `paths` 加 `@paipai/core` → `./packages/core/src`；core 在專案根目錄裡（不在 node_modules），Next 會直接編譯，不用 `transpilePackages`。`mobile` 與 `packages/core/src/env.d.ts` 從根目錄 tsconfig 排除。
- **還留在網頁、M1 要處理**：`store/live-sync.ts`（document 可見度、localStorage 快取、cookie）、`store/outbox.ts`（IndexedDB、navigator.locks、online 事件）、`photos.ts`（canvas 壓縮、IndexedDB 離線照片）、`push.ts`、`haptics.ts`、`native.ts`、`celebrate.ts`、`ongoing.ts`、`streak-celebrate.ts`、`prototype-store.tsx`（React context）。做法：把 live-sync／outbox 的「佇列與重試邏輯」抽進 core，儲存（IndexedDB ↔ MMKV＋檔案）、網路狀態（online 事件 ↔ NetInfo）、前景（visibilitychange ↔ AppState）用介面注入。

**2. `mobile/`（Expo SDK 58、RN 0.88、React 19.3、expo-router、TypeScript）**
- **獨立 npm 專案**（自己的 `package-lock.json`、`node_modules`），不用 npm workspace：網頁 Next 15 用 React 19.1、App 用 React 19.3，放同一個 workspace 會 hoist 出兩份 React／衝突；Vercel 也只裝根目錄。core 沒有執行時依賴，所以不需要 workspace 連結。
- Metro（`mobile/metro.config.js`）：`watchFolders` 加 `../packages/core`；`@paipai/core` 由 tsconfig paths（Expo 內建支援）＋ `extraNodeModules` 解析。`mobile/tsconfig.json` 把 `@supabase/supabase-js` 指到 mobile 自己的 node_modules（core 的 `import type` 在 CI 沒有根目錄 node_modules 時也找得到）。已驗證：**移除根目錄 node_modules 後** mobile 的 tsc 與 `expo export` 都會過。
- 版本一律照 `expo/bundledNativeModules.json`（SDK 58 指定版本）。主要套件：expo-router、reanimated 4.7＋worklets、gesture-handler 3.3、safe-area-context、screens、expo-image、expo-haptics、expo-camera、expo-web-browser／auth-session／crypto、expo-blur、expo-linear-gradient、react-native-svg、lucide-react-native、@supabase/supabase-js＋AsyncStorage、@shopify/flash-list v2、**@gorhom/bottom-sheet v5、react-native-keyboard-controller、react-native-view-shot、react-native-mmkv v4（＋nitro-modules）、@react-native-community/netinfo、expo-image-manipulator**（後面幾個是 M1 要用的，先裝好免得之後動到原生）。
- `app.config.ts` 讀根目錄 `native.config.json`（名稱「拍拍」、appId／package／scheme `app.paipai.social`、版本、背景色）；圖示來自 `resources/`（複製到 `mobile/assets/`：icon、adaptive 前景／背景、自動產生的 monochrome、splash 用的海豹）。`android.versionCode` 讀 `ANDROID_VERSION_CODE`（CI 用 run number）。
- Supabase：`mobile/.env` 放 `EXPO_PUBLIC_SUPABASE_URL` 與 **publishable key**（`sb_publishable_…`，本來就公開在網頁裡，可以 commit；`mobile/.gitignore` 用 `!.env` 放行）。service role、VAPID 私鑰**絕對不放**。

**3. 設計系統（`mobile/src/theme`、`mobile/src/ui`）**
- `theme/tokens.ts`：色階＝globals.css（sea／sand／leaf／ink／coral／sun／mist）、語意色（light＋已備好的 dark，`theme/index.tsx` 的 `FOLLOW_SYSTEM` 打開就跟系統）、圓角、間距、字級（標題 28/800、區塊 15/700、內文 16、說明 13、極小 11）、陰影（card／float／press）、拍立得膠帶色、頭像色。
- `theme/motion.ts`：RN-UX §3.1 的 `dur`／`ease`／`spring`（press、snappy、gentle、bouncy、dismiss）＋ `springOrTiming`（減少動態時改淡入）。
- 元件：`Screen`（安全區）、`Text`（字級＋語意色、tabular）、`PressableScale`（UI 執行緒彈簧縮放、觸感、可選「微歪→按下轉正」）、`Button`（primary 天空藍漸層／sun／secondary／ghost／danger、busy 不跳版）、`Card`、`Sheet`（@gorhom/bottom-sheet `BottomSheetModal`，動態高度、下拖關閉、返回鍵、鍵盤 interactive）、`Toast`（頂部膠囊、不擋點擊）、`Skeleton`（呼吸）、`Avatar`、`PhotoTile`、`TextField`、`GoogleG`、`useShake`、`Mascot`（react-native-svg 完整移植，clap／wave 用 Reanimated 在 UI 執行緒動，鰭各自繞肩膀轉；減少動態時靜止）。
- 觸感 `lib/haptics.ts`（light／medium／select／success／warning…，失敗安靜忽略）。

**4. 登入**
- Email 驗證碼：`signInWithOtp` → `(auth)/verify` 6 格輸入（隱藏輸入框、`oneTimeCode` 自動填入、貼上、滿 6 碼自動送出、錯誤抖動、60 秒後可重寄）→ `verifyOtp({ type: "email" })`。
- Google：`signInWithOAuth({ skipBrowserRedirect: true, redirectTo: "app.paipai.social://auth/callback" })`（PKCE，verifier 存 AsyncStorage）→ `WebBrowser.openAuthSessionAsync` → `exchangeCodeForSession(code)` → `syncOAuthName`（core）。先問 `/auth/v1/settings` 有沒有開 Google（和網頁一樣）。Android 若改由深連結開 `app/auth/callback.tsx`，那頁會補換 session（避免同一個 code 換兩次），8 秒換不到就回登入頁。
- Session 存 AsyncStorage、前景才自動換 token；`app/_layout.tsx` 用 `Stack.Protected` 守門；Splash 留到登入狀態讀完才關。登出會清掉 MMKV（換帳號不會看到上一個人的快照）。

**5. 畫面**
- 分頁（`expo-router/js-tabs`＋自訂 `TabBar`）：**旅程｜快門｜我**，`initialRouteName: "index"`（打開就是相機）、`animation: "none"`。中間快門大顆天空藍漸層、凸起；「我」是頭像。
- **快門 `(tabs)/index.tsx`**（RN-UX §5.1 的骨架）：不捲動、所有高度用螢幕尺寸先算好；頂列房間膠囊（→「要拍給哪個旅程？」Sheet，記在 MMKV）＋🔥 連續天數；朋友列（房間成員，今天完成的人藍環）；正方形方框（`CameraView`，只在分頁聚焦且 App 在前景時 active；權限未決定／被拒有海豹＋按鈕）；任務列（今天有排的在前＋「只分享」）；快門（外環顏色＝模式：出發黃／抵達珊瑚／打卡綠／分享藍，中心是海豹）、相簿、翻轉鏡頭（翻轉有旋轉動畫）；「大家的瞬間」把手＋最新 3 張縮圖。按快門有 Medium 觸感＋白閃＋Toast（拍照記錄在 M1 接上）。
- **旅程 `(tabs)/rooms.tsx`**：FlashList v2 masonry 兩欄拍立得（右欄錯開、依 id 固定微歪、紙膠帶、最新照片或主題天空封面、「新」貼紙、計時中的人頭像、🔥 天數、今天成員小愛心）；按下轉正放大；第一次出現依序浮現；下拉重整（原生 RefreshControl）；已抵達的旅程收在一列；空狀態海豹；載入是歪的拍立得骨架。「＋」開 Sheet：建立／邀請碼／公開房間。
- **我 `(tabs)/me.tsx`**：個人卡（頭像 80、名字、一句話）、三格數字（最長連續、照片、旅程）、我的照片 3 欄、設定群組、登出（確認 Sheet，不用 Alert）、版本。
- 資料（`src/data/store.tsx`）：唯讀。用 core 的 `loadTables`（＝網頁同一套 mappers）讀 12 張表 → `PrototypeState` → core selectors。每次讀完寫 MMKV 快照，下次啟動**同步**讀出來先畫（不出現轉圈頁）；回前景超過 30 秒自動重讀；`useData(selector)` 用 `useSyncExternalStore`，只在選到的值變了才重繪。照片簽名網址沿用網頁的 16ms 批次合併，expo-image 用 `sb:路徑` 當 cacheKey（簽名換了不重下載）。
- 還沒搬進 App 的頁面（房間、建房、加入、編輯個人資料、設定）先用 App 內瀏覽器開網頁版（`src/lib/web.ts`；網址來自 `native.config.json` 的 `serverUrl`）。

**6. CI：`.github/workflows/mobile-android.yml`**
- push 到 main 且動到 `mobile/**`、`packages/**`、`native.config.json` 或這個 workflow（也可手動執行）→ `npm ci`（mobile）→ `tsc` → `expo prebuild --platform android --clean` → `gradlew assembleRelease`（arm64-v8a、armeabi-v7a、x86_64；先用 Expo 範本固定的 debug keystore 簽章，所以每次建出來都能覆蓋安裝）→ 更新 Release **`mobile-android-latest`** 的 **`paipai-android.apk`**。不需要 Expo 帳號。
- Capacitor 的 `android.yml`／`ios.yml` 保留。兩個 App 的 appId 相同（`app.paipai.social`）但簽章不同：手機上要先刪掉舊的網頁殼版才能裝新版。

### 怎麼跑
```bash
cd mobile
npm install
npx tsc --noEmit                        # 型別檢查（含 packages/core）
npx expo export --platform android      # 打包 JS（證明可以編譯）
npx expo prebuild --platform android    # 產生 android/（已 gitignore）
npx expo run:android                    # 需要 Android SDK；接手機或模擬器
# 開發：MMKV／nitro、keyboard-controller 是原生模組，要用 development build（expo run:android），不能用 Expo Go
```
網頁照舊：根目錄 `npm run build`。core 單獨檢查：根目錄 `npx tsc -p packages/core`。

### 驗證結果（M0）
- 網頁：`npx tsc --noEmit`、`npx eslint src`、`npm run build` 通過；`tools/e2e.py`（next start :3100）輸出與搬家前完全相同（計時重整後恢復、首頁計時列、建房精靈、私人心得不出現在共享）、沒有 page error。
- core：`npx tsc -p packages/core`（無 DOM）通過。
- App：`npx tsc --noEmit` 通過；`npx expo export --platform android` 成功（Hermes bundle 約 8 MB）；**拿掉根目錄 node_modules 也一樣過**（模擬 CI）；`npx expo prebuild --platform android` 成功（applicationId／scheme／相機權限／移除錄音權限都正確）；`expo install --check`（離線）版本全部符合 SDK 58；expo-doctor 17/20（另外 3 項需要連 Expo API，這個環境連不到）。
- **沒有在本機跑 Gradle**（沒有 Android SDK）：第一次真正的 APK 由 GitHub Actions 建；請看 Actions 第一次的結果。

### 決定
- mobile 獨立 npm 專案（不用 workspace），理由見上。
- 分頁列自己畫（不用 native-tabs）：中間凸起快門與頭像分頁需要自訂外觀。
- Sheet 用 @gorhom/bottom-sheet v5（RN-UX 定案）；PressableScale 目前是 RN `Pressable`＋Reanimated（RN-UX 寫的是 Gesture Tap，M1-1 可換，介面不變）。
- Gesture Handler 是 **v3**（SDK 58 指定）：新手勢請用 v3 hooks（`usePanGesture` 等）＋`GestureDetector`；RN-UX 文件寫的 v2 `Gesture.*` 仍可用（v3 保留舊 API），但新程式優先用 hooks。
- 深色模式 token 已備好但先關（品牌在淺色最好看）；字體用系統字（PingFang TC／Noto Sans TC）。

### 已知缺口／M1 待辦
- 快門只有外觀與手感：拍照、出發／抵達、文字模式、任務轉盤吸附（現在是點選的膠囊列）、朋友列＝限時動態環、上滑進「大家的瞬間」都在 M1。
- 寫入（actions＋outbox＋live-sync）還沒接：M0 是唯讀＋MMKV 快照。M1-2 先把 live-sync／outbox 的邏輯抽進 core（見上），App 用 MMKV＋檔案＋NetInfo＋AppState 實作注入介面。
- 第一次登入的「設定名字」（網頁 /welcome）還沒做；目前名字是 Email 前綴或 Google 名字。
- 房間封面插畫（網頁的 CoverArt／ThemeArt）先用主題色漸層＋圖示代替。
- gorhom bottom-sheet v5 與 Gesture Handler v3 的組合只驗證到能打包，請在第一支 APK 上實測 Sheet 拖曳。
- iOS：設定都寫好了（bundleIdentifier、權限文案），要有 Apple 帳號＋macOS runner 或 EAS 才能建。
- 正式簽章：之後加 `ANDROID_KEYSTORE_*` secrets（照 android.yml 的做法）再上 Google Play。

---

## M1 資料層（2026-12-09）

> 範圍：App 的資料層變成**可寫入、離線優先**，語意和網頁正式模式（`src/lib/store/live-sync.ts`＋`outbox.ts`）相同。相機、動態、限時動態的畫面由其他工作完成，只透過下面的介面使用資料。

### 對外介面（`mobile/src/data/store.tsx` 檔頭有完整說明）
```ts
const { state, actions, refresh, sync } = useStore();
// state:   PrototypeState（沒資料時是 emptyState，不會是 null）
// actions: PrototypeActions（和網頁同名同簽名；全部樂觀、同步回傳 Result）
// refresh: () => Promise<void>（下拉重整：等佇列送完後整份重讀，最多 8 秒；離線直接結束）
// sync:    { pending, online, syncing, lastError?, blocked, noData, pendingIds, clockOffsetMs, retry(), discard(key) }
useData(selector)     // M0 的介面照舊；selector 收到 { state, status, syncedAt, sync, error }
useActions() / useSync() / useRefresh() / useIsPending(id) / useOutboxJobs() / useSyncError(cb)

import { savePendingPhoto, usePhotoUri, usePhotoSource, discardPendingPhoto, resolvePhotoUri } from "@/lib/photos";
const ref = await savePendingPhoto(fileUri, roomId); // → "pending:<uuid>"，不碰網路
actions.startTimer(roomId, taskId, { photo: ref, note });
const uri = usePhotoUri(ref);                         // 本機 file:// 或簽名網址；拿不到時 null
```
- SyncDot：`useIsPending(record.id)`（或 `sync.pendingIds.has(id)`）＝這筆還沒送出；`sync.blocked && sync.lastError` ＝送失敗、等重試；`sync.retry()`＝點一下重試。
- 「我」頁「3 筆還沒送出・重試」：`sync.pending`、`useOutboxJobs()`（每筆有 `key`、`job`、`attempts`、`lastError`），手動刪除 `sync.discard(key)`。
- 同步錯誤 Toast：`app/_layout.tsx` 掛了 `<SyncErrorToast />`（`mobile/src/data/SyncErrorToast.tsx`，在 ToastProvider 裡），被丟掉的寫入、讀不到伺服器時跳 Toast＋Warning 觸感。

### 結構
| 檔案 | 內容 |
|---|---|
| `packages/core/src/store/outbox-core.ts` | **平台無關的佇列**：`Outbox`（排序、先存再送、退避 1s／3s／8s／30s／2m、每 30 秒定時重試、重新打開後重送、丟掉別人的工作、永久錯誤丟棄、手動 `discard`、`lastError`）、`KV` 介面、`prefixedKV`（同步 key-value→KV，MMKV 用）、`memoryKV`／`memorySyncKV`（測試）、`collectPendingRefs`／`replaceRefs`、`jobTargetIds`（SyncDot）、`classifyStorageError` |
| `packages/core/src/store/live-engine.ts` | **平台無關的同步引擎** `LiveEngine`（`live-sync.ts` 的移植）＋ `buildEngineActions`（＝網頁 `buildLiveActions`）。平台能力用 `LiveAdapters` 注入：jobStore、snapshots、flags、photos、newId、isOnline、isForeground（選填：withLock、keepUserWhenSignedOut、backoff） |
| `packages/core/src/store/pending-photos.ts` | **離線照片索引**（`createPendingPhotos`）：pending:→本機檔、上傳（同一張同時只傳一次、檔案不見→null）、上傳後 sb:→本機檔對照留 1 小時、清理 |
| `packages/core/tests/live-engine.test.ts` | 單元測試（假 Supabase＋記憶體 MMKV／檔案） |
| `mobile/src/data/store.tsx` | `DataProvider`＋hooks；把引擎接上 MMKV、NetInfo、AppState、expo-crypto |
| `mobile/src/data/local.ts` | MMKV 轉接：佇列與照片索引放**獨立的 MMKV `paipai-outbox`**（登出 `clearAll` 主 MMKV 時不會被清掉），快照（v2；讀得到 M0 的 v1）與旗標放主 MMKV |
| `mobile/src/data/net.ts` | NetInfo（`isConnected`）、AppState（`active`；`inactive` 不算背景） |
| `mobile/src/lib/photos.ts` | `savePendingPhoto`（複製到 `Paths.document/outbox/<uuid>.jpg`）、上傳（`File.arrayBuffer()` → Storage）、`usePhotoUri`／`usePhotoSource`（本機檔優先；簽名網址 16ms 批次＋50 分鐘快取；cacheKey＝參照） |

網頁**沒有改**：仍用自己的 `live-sync.ts`／`outbox.ts`。core 的新模組是同一套邏輯的平台無關版，之後網頁要共用時：IndexedDB 包成 `KV`、`navigator.onLine`→`isOnline`、`visibilitychange`→`setForeground`、Web Locks→`withLock`、cookie 判斷→`keepUserWhenSignedOut`，開始計時改用 v3。

### 語意（和網頁相同的部分）
- 每個動作：本地樂觀更新 → `diffStates` 差異（或 RPC）→ 先寫進 MMKV 再送；送完才刪。順序永遠照排進來的順序。
- 佇列還有東西時，伺服器讀回來的資料不蓋掉畫面；佇列清空後才重讀（RPC、失敗、重新打開後重送 → 整份重讀）。
- 錯誤：網路→無限重試（退避）；token 過期→最多 20 次；5xx／429→最多 6 次；RLS／constraint／RPC 驗證→丟掉＋Toast。重送時 insert 改 upsert（id 已存在略過）、`23505`／「已經做過了」當作成功，做到第幾步也存著。
- 秒開：快照（含計時 sessions）同步讀出來先畫；動態類資料只留最近 90 天（紀錄全部留）。第一次打開就沒網路又沒快照 → `sync.noData`。
- Realtime：所有表，1.2 秒內的變更合併、只重讀變動的表（房間／成員／任務／申請變了才整份）；**App 到背景時取消訂閱**，回前景重新訂閱＋整份重讀＋送佇列；網路恢復也一樣。
- 照片：送出用到 `pending:` 的工作之前先上傳（路徑 `{roomId}/{userId}/{uuid}.jpg`，拍下時決定，重送同一個檔名，409＝已經傳過），所有待送工作與畫面上的參照換成 `sb:`；畫面繼續用本機檔（不閃、不重下載）。

### 和網頁不同的地方（App 專屬）
- **計時都帶「按下的時間」**：`start_timer_v3(p_id, p_task, p_photo, p_note, p_started_at)`、`pause_timer_v2(p_at)`、`resume_timer_v2(p_at)`（v16）。離線按、晚送都準；重送遇到「沒有進行中／暫停中的計時」當作成功。只有開始／繼續早於 12 小時前（伺服器會夾住）才把計時標成不準。
- **伺服器時鐘**：supabase client 的 fetch 包一層（`mobile/src/data/clock.ts`），每個回應的 `Date` 標頭給一個區間樣本，最近 12 筆取交集的中點（`@paipai/core/clock` 的 `ClockEstimator`；交集變空＝裝置改時間 → 重來；往返 > 5 秒不用；變動 ≥ 100ms 才更新）→ `sync.clockOffsetMs`（server − device）。計時 RPC 的時間＝裝置時間＋偏差；**我的計時在本地 state 也存伺服器時鐘**（base actions 執行時先換回裝置時鐘再換回來），所以伺服器讀回來不會跳。畫面算經過時間：`sessionElapsedSeconds(s, new Date(Date.now() + sync.clockOffsetMs))` 或 `useServerNow()`。
- 骨架畫面：`useData((s) => s.state === null)` 意思不變＝第一次登入、沒有快照、還在讀。第一次打開就沒網路時 state 是 emptyState＋`sync.noData`。
- `finishTimer`：準時送 → `finish_timer_v3(p_id = 本地紀錄 id)`；晚送（排進去超過 20 秒才送）／之前失敗過／計時不準 → `cancel_timer`＋直接寫入手機算的紀錄（upsert）。
- 退避照 RN-UX §5.11（1s／3s／8s／30s／2m），網頁是 1→30 秒倍增。
- 離線時 `joinRoom`／`requestJoin`／`submitFeedback`／`deleteAccount` 直接回「需要網路」。
- 登出：清快照、旗標；**待送佇列留著**（同一個人登入回來接著送，換人時丟掉別人的）。

### 驗證（M1 資料層）
- `npx tsx packages/core/tests/live-engine.test.ts`：79 項全過（離線三筆順序、MMKV 持久化與冷啟動重送、別人的工作丟掉、永久錯誤丟棄、回應遺失的冪等重送、1 秒退避、create_room 23505、start_timer_v3 參數、離線開始／離線結束／晚送暫停（pause_timer_v2 p_at）／resume 重送冪等／時鐘偏差換算／開始超過 12 小時、離線照片上傳一次且在 insert 之前、參照改寫、檔案不見、清理、背景停 Realtime、手動刪除、下拉重整、noData、登出保留佇列）。
- 網頁不變：根目錄 `npx tsc --noEmit`、`npx eslint src`、`npm run build` 通過；`tools/e2e.py`（next start :3100）結果與 M0 相同、沒有 page error；舊的 `tools/qa/outbox.test.ts` 全過；`bash supabase/tests/run-local.sh` 通過；`npx tsc -p packages/core`（無 DOM）通過。
- App：`npx expo export --platform android` 成功（bundle 裡有新資料層）；`npx tsc --noEmit` 對資料層／lib／app 沒有錯誤（同時進行中的相機畫面檔案另有型別錯誤，不屬於資料層）。
- 新增依賴：`expo-file-system ~58.0.17`（SDK 58 指定版本；原生模組，下一支 APK 才會有）。

### 已知缺口
- 沒有在實機跑過（沒有 Android SDK）：MMKV、NetInfo、expo-file-system 的實際行為要在第一支 APK 上驗證（飛航模式拍照→關 App→開網路）。
- `finish_timer_v3` 沒有時間參數：結束晚送（> 20 秒）時仍用 cancel_timer＋直接寫入手機算的紀錄。之後可加 `finish_timer_v4(p_at)` 讓這條路也走 RPC。
- 照片上傳前不壓縮（交給呼叫端，RN-UX §5.1 用 expo-image-manipulator）；頭像、回饋截圖的上傳還沒做（M2）。
- Realtime 斷線重連靠 supabase-js；背景時直接取消訂閱，回前景整份重讀。

---

## M3 桌面小工具（2026-12-10）

> 像 Locket 的桌面小工具。Android 是主要目標（擁有者的手機）；iOS 原始碼與設定都寫好了，但**沒有 Apple 帳號，未建置、未測試**。

### 兩個小工具
| 小工具 | Android | iOS | 內容 | 點一下 |
|---|---|---|---|---|
| 朋友的瞬間 `PaipaiFriend` | 2×2，可拉成 4×2 | systemSmall／systemMedium | 最新一張朋友照片（拍立得：相紙、紙膠帶、圓角）＋名字・「3 分鐘前」＋旅程；寬版多任務名稱與說明 | 24 小時內 → `app.paipai.social://story/<userId>`（那位朋友的限時動態）；更早 → `…://feed` |
| 今天 `PaipaiToday` | 2×1，可拉成 4×1 | systemSmall／systemMedium／鎖定畫面 accessoryRectangular | 🔥 連續天數（`bestStreak`）＋狀態：計時中（任務＋「下午 2:05 出發」）、暫停中（已累積）、今天拍過了 ✓、還沒拍今天的＋天空藍快門 | `app.paipai.social://`（相機；計時中時相機頁就是計時畫面） |

- 外觀＝App 的 token（`src/theme/tokens.ts`）：相紙 `#fffdf8`、天空藍 sea500、陽光黃 sun400／sun100、膠帶 rgba 黃、圓角 22–24。**深淺色都有**：Android 每次畫都給 `{ light, dark }` 兩份，系統自己挑；iOS 用具名顏色（light／dark）。
- 沒有朋友照片：天空→陽光漸層＋🦭「還沒有朋友的瞬間／邀朋友一起拍拍 ›」。登出：「打開拍拍」。
- 計時：Android 小工具不能便宜地每秒更新（react-native-android-widget 也沒有 Chronometer），所以主文字是**出發時間**（不會過時）；iOS 用 `Text(date, style: .timer)` 每秒自己跳。

### 為什麼選 react-native-android-widget（Android）
- 有官方 Expo config plugin（prebuild 產生 AppWidgetProvider、`<receiver>`、`res/xml/widgetprovider_*.xml`、預覽圖、描述字串），**不用自己維護 Kotlin／Glance 與 manifest 合併**，`expo prebuild --clean` 每次都重來也不會掉。
- 版本 0.26.1（2026-12 仍在更新，peer `expo >= 54`，開發用 RN 0.88.1＝我們的版本）；支援新架構（TurboModule）。
- 小工具畫面用 JSX 描述（FlexWidget／TextWidget／ImageWidget／OverlapWidget），和 App 共用 TypeScript、token、`@paipai/core` selectors；圓角、漸層、旋轉（紙膠帶）、深淺色都支援。
- 背景畫圖用 WorkManager 跑 headless JS（`RNWidgetBackgroundTask`），不用常駐服務。
- 自己寫 Glance 的代價：Kotlin＋Compose 編譯設定、資料要經 SharedPreferences 再寫一份 Kotlin 版的格式與文案、深連結與圖片載入全部重寫；目前一個人維護不划算。
- iOS 用 **@bacons/apple-targets 5.0**：把 `mobile/targets/widget`（SwiftUI）在 prebuild 時接成 Xcode target（同步資料夾，不用改 ios/），並提供 `ExtensionStorage`（App Group UserDefaults＋`reloadWidget`）。

### 資料流
```
store（useData）──1.5 秒 debounce──▶ buildWidgetData(state)   ← src/features/widgets/data.ts（純函式，只用 @paipai/core）
   │                                        │ 內容（不含 updatedAt）沒變 → 不寫
   │ App 到背景 → 強制重畫                   ▼
   │                         publishWidgets()（src/features/widgets/sync.ts，依序執行）
   │                           ├─ 朋友照片換了 → 簽名網址下載 → expo-image-manipulator 480px JPEG 0.75
   │                           │    → Paths.document/widget/friend-<postId>.jpg（只留一張）
   │                           ├─ MMKV `paipai-widget`：data（JSON）、image／imageRef
   │                           ├─ Android：requestWidgetUpdate（兩個小工具，依各自尺寸畫）
   │                           └─ iOS：App Group `group.app.paipai.social` 的 `widget.data`／`widget.image`（base64）＋ reloadWidget
Android 系統（每 30 分鐘 WIDGET_UPDATE、放上去 WIDGET_ADDED、改尺寸 WIDGET_RESIZED）
   └─ headless JS：mobile/index.ts → widgetTaskHandler（src/features/widgets/android/taskHandler.tsx）
        ├─ 先用存著的資料畫（「3 分鐘前」、跨日狀態重算）
        ├─ App 不在前景且資料 > 25 分鐘 → refreshInBackground()：Supabase loadTables（同一套 mappers）→ buildWidgetData → 重畫
        └─ 剛放上「朋友的瞬間」但還沒有縮圖 → 補下載
```
- **WidgetData 格式**（Android／iOS 共用，`v: 1`）：`signedIn`、`updatedAt`、`day`（寫入時的今天）、`friend { postId, userId, name, room, task, caption, createdAt, photoRef }`、`streak`、`doneToday`、`session { task, running, accumulatedSec, resumedAt, startedAt }`（裝置時鐘 ms；state 裡是伺服器時鐘，用 `sync.clockOffsetMs` 換回來）。
- 跨日但還沒更新：「今天」一律當還沒拍；連續天數只有資料是昨天寫的而且昨天有拍才沿用，否則顯示 0（可能已經斷了）。
- 進入點改成 `mobile/index.ts`（`package.json` 的 `main`）：先 `import "expo-router/entry"`，Android 再 `registerWidgetTaskHandler`。
- `<WidgetSync />` 掛在 `app/_layout.tsx`（DataProvider 裡、不畫東西）。第一次登入還沒讀到資料（`state === null`）時不發佈，免得把小工具洗成空的。

### 隱私
- 朋友照片只從 core `snapFeed` 拿：已排除**雙向封鎖**的人、我檢舉過的貼文、**別人的私人任務**；只取 `sb:` 參照（別台裝置還沒上傳的照片本來就看不到）。
- 我自己的計時如果是私人任務，桌面只寫「私人任務」（桌面、鎖定畫面別人看得到）。
- 不存網址、token；縮圖在 App 私有資料夾（Android）／App Group（iOS）。沒有朋友照片（登出、封鎖、換帳號）時縮圖一律刪掉；登出後小工具顯示「打開拍拍」。

### 檔案
| 檔案 | 內容 |
|---|---|
| `mobile/src/features/widgets/data.ts` | `buildWidgetData`、`todayView`、`friendTime`、深連結 `links`（純函式） |
| `mobile/src/features/widgets/storage.ts` | MMKV `paipai-widget`、縮圖檔、App Group 鍵名 |
| `mobile/src/features/widgets/sync.ts` | `publishWidgets`／`publishFromState`／`refreshInBackground`／`fillMissingImage`／`renderCached`、`WIDGET_NAMES` |
| `mobile/src/features/widgets/WidgetSync.tsx` | App 裡的 debounce 發佈與背景時重畫 |
| `mobile/src/features/widgets/android/{FriendWidget,TodayWidget,theme}.tsx?` | Android 小工具畫面（light／dark） |
| `mobile/src/features/widgets/android/taskHandler.tsx` | headless 處理 |
| `mobile/index.ts` | 進入點（expo-router＋註冊 headless 任務） |
| `mobile/plugins/widgets.js` | config plugins：Android 小工具宣告、iOS App Group＋apple-targets（`app.config.ts` 用 `...widgetPlugins()` 展開） |
| `mobile/assets/widgets/*-preview.png` | Android 小工具挑選畫面的預覽圖 |
| `mobile/targets/widget/` | iOS WidgetKit：`expo-target.config.js`（顏色、App Group、iOS 17）、`index.swift`、`Shared.swift`（讀資料、Timeline）、`FriendWidget.swift`、`TodayWidget.swift` |

### 驗證（2026-12-10，本機）
- `npx tsc --noEmit`：小工具相關檔案沒有錯誤。
- `buildWidgetData` 用 core 的 seed 資料跑：最新朋友照片、封鎖後消失、私人任務照片消失、自己的私人計時顯示「私人任務」、計時換算裝置時鐘、跨日變「還沒拍今天的」都正確。
- 用 esbuild（假 react-native）把 8 種狀態（朋友：窄／寬／沒照片／登出／沒資料；今天：窄／寬待拍／計時）丟進 react-native-android-widget 的 `buildWidgetTree`，light／dark 都能轉成原生描述。
- `npx expo export --platform android` 成功（bundle 進入點變成 index.ts，含 `RNWidgetBackgroundTask`）。
- `npx expo prebuild --platform android --clean` 成功：`AndroidManifest.xml` 有 `.widget.PaipaiFriend`／`.widget.PaipaiToday` 兩個 `<receiver>`；`res/xml/widgetprovider_paipaifriend.xml`、`widgetprovider_paipaitoday.xml`；`java/app/paipai/social/widget/*.java`；`drawable/*_preview.png`；描述字串。只會多一行 apple-targets 缺 `ios.appleTeamId` 的警告（無害）。
- `npx expo prebuild --platform ios --no-install`（Linux 上只產生專案、不 pod install）也成功：多一個 `PaipaiWidgets` target（`app.paipai.social.widgets`、iOS 17、連到 `targets/widget` 同步資料夾），主 App 與小工具的 entitlements 都有 `group.app.paipai.social`。產生完已刪掉 `ios/`。
- **沒有跑 Gradle**（沒有 Android SDK）；第一支 APK 由 GitHub Actions 建（workflow 不用改：`npm ci` → prebuild → assembleRelease）。

### 怎麼加到桌面（Android）
長按桌面空白處 → 小工具 → 找「拍拍」→ 拖「朋友的瞬間」或「今天」到桌面，長按可以拉大（4×2／4×1）。第一次放上去之前請先打開 App 一次（登入、讓資料寫進來）。

### 已知缺口／待辦
- **要在實機驗證**：headless JS 在 WorkManager 裡載入整個 bundle（expo-router entry）是否順利、`file://` 縮圖解碼、深連結 `story/<id>` 從冷啟動打開、深色模式切換、Android 16 鎖定畫面小工具（宣告了 `home_screen|keyguard`）。
- Android 最快 30 分鐘才會自己更新（系統限制）；App 開著時資料一變 1.5 秒內更新、到背景時再畫一次。背景重讀會載入整份資料（和 App 開啟時一樣大），只在資料超過 25 分鐘、App 不在前景時才做；之後可換成一個只回最新朋友照片＋連續天數的 RPC。
- 推播「朋友剛拍了」收到時目前不會主動更新小工具；之後推播處理可以呼叫 `publishWidgets`（或 refreshInBackground）。
- iOS：需要 Apple Developer 帳號（App Group 要在 Apple 後台開）、`APPLE_TEAM_ID` 環境變數、macOS／EAS 建置；Swift 沒有編譯過。只有主 App 寫資料時會 `reloadAllTimelines`，背景沒有自己抓資料（之後可用 App Intents／背景推播）。
- 沒有 App 內的「加到桌面」按鈕（react-native-android-widget 有 `requestPinWidget`，之後可以放在設定或「我」頁）。
- 不想要 iOS 小工具（例如 iOS 建置出問題時）：`PAIPAI_IOS_WIDGETS=0 npx expo prebuild`。

---

## M3 推播（2026-12-10）

> 範圍：Android（FCM）＋ iOS（APNs）原生推播，沿用既有的通知管線（`notifications` insert → trigger `push_notification()` → pg_net → Edge Function `send-push`）。**不經過 Expo 推播服務、不需要 Expo 帳號**：App 拿原生 token（`getDevicePushTokenAsync`），伺服器直接打 FCM HTTP v1／APNs。
> 狀態：程式、migration、Edge Function 都寫好並在本機驗證；**migration 還沒套用到正式資料庫、Edge Function 還沒部署**，金鑰也還沒設定（見下面「擁有者要做的事」）。沒設定的平台會安靜略過，網頁推播照舊。

### 資料流
1. App 登入後（已授權、沒在設定裡關掉）→ `register_push_token(token, 'android'|'ios', app_version)` → `native_push_tokens`（token unique；同一支手機換帳號時 token 轉給新的人；每人最多留 10 支）。登出前 `unregister_push_token(token)`。
2. 任何通知寫進 `notifications` → `push_notification()`：收件人有網頁訂閱**或**原生 token（`has_push_target`）才呼叫 `send-push`（敲一下推播關掉的人照舊不送）。
3. `send-push`：Web Push（`push_subscriptions`）＋ FCM（Android token）＋ APNs（iOS token）平行送出。失效的 token（FCM 404／`UNREGISTERED`／`SENDER_ID_MISMATCH`、APNs 410／`BadDeviceToken`／`DeviceTokenNotForTopic`）自動刪掉。APNs 遇到 `BadDeviceToken` 會先換另一個環境（sandbox↔正式）再試一次，開發版和 TestFlight 版的 token 可以混用。
4. 推播帶的資料（全是字串）：`notification_id、room_id、kind、topic、sender_id、route、url、channel`。Android 放在 FCM `data`（另外 `data.body`＝同一份 JSON 字串，expo-notifications 的慣例），iOS 放在 payload 的 `body`。

| 通知 | 標題 | Android 頻道 | 點了去（App） |
|---|---|---|---|
| 敲一下（有寄件人的 nudge） | 「小明 敲了你一下 👋」＋【房名】快速訊息 | `poke`（敲一下） | `/?room=<id>`（相機預選房間，`dismissTo`） |
| 每日提醒（沒有寄件人的 nudge） | 每日提醒 ⏰ | `reminder`（提醒） | `/?room=<id>` |
| 朋友剛拍了（topic `friend_posted`） | 朋友剛拍了 📸 | `friend_posted`（朋友剛拍了） | `/story/<寄件人>` |
| 聊天 | 聊天室新訊息 💬 | `social`（互動） | `/room/<id>?tab=chat` |
| 夥伴開始／完成 | 夥伴開始了 ⛵／夥伴完成今天的目標 🎉 | `social` | `/feed?room=<id>` |
| 申請加入／通過／沒通過／出題 | 有人想加入 🙋… | `social` | `/room/<id>/settings`、`/room/<id>`、`/rooms`、`/room/<id>` |

### 「朋友剛拍了」（新）
- 同房間的人發了**有照片**的貼文：行動紀錄（`photo` 或出發照 `start_photo`，insert 或之後補上照片）、分享到房間（`visibility = 'room'`）的照片心得。
- 寫成 `notifications`（kind `posted`、topic `friend_posted`）→ 走同一條推播管線。**這種通知只推播、不進 App 內通知列表**（`notifications_select` policy 排除；舊版網頁／App 不會看到不認得的類型）。
- 節流：同一個人、同一個房間，對同一個收件人 **30 分鐘最多一則**；收件人那個房間的 `notify_prefs.posted = false` 不送（App：旅程設定 › 我的通知 ›「朋友剛拍了（推播）」）；任一方封鎖不送；私人任務的紀錄不送；收件人沒有任何推播裝置就不建；一天以前的 friend_posted 紀錄順手清掉。trigger 出錯只會 warning，不會讓紀錄存不進去。

### App（`mobile/`）
| 檔案 | 內容 |
|---|---|
| `src/lib/push.ts` | 權限、`getDevicePushTokenAsync`、註冊／刪除 token、Android 頻道（互動／敲一下／提醒／朋友剛拍了）、推播資料解析 `readPushData`、`routeFor`。這台裝置的開關與「問過幾次」存在獨立 MMKV `paipai-push`（登出不清） |
| `src/features/push/PushProvider.tsx` | 掛在 `app/_layout.tsx`：登入／回前景時同步權限與 token、token 換了重新註冊、前景不跳系統通知（`setNotificationHandler` 全 false）改成頂部 `InAppBanner`、點系統通知跳 route（冷啟動等登入狀態讀完才跳）、**拍完照片後**（自己的照片數變多）用 `PushAskSheet` 問一次（最多 2 次、隔 5 天），按「開啟通知」才跳系統詢問。**第一次打開 App 不問。** |
| `src/features/push/index.ts` | 對外介面：`useIncomingPush(handler)`、`useIncomingPoke(handler)`（回傳 true＝自己顯示，不用預設橫幅；社交畫面的敲一下橫幅用這個）、`usePushStatus()`、`enablePush`／`disablePush`／`openPushSettings`、`openPushRoute` |
| `src/features/push/state.ts` | 狀態 store、前景事件（推播與 Realtime 兩個來源，同一個 notification id 只處理一次） |
| `src/features/push/PushSettingsGroup.tsx` | 設定 › 通知與敲一下 ›「推播到這台裝置」開關（模擬器／沒有 Firebase 的建置會說明；系統設定關掉了 → 帶去系統設定） |
| `app.config.ts` | `expo-notifications` 外掛（白色海豹小圖示 `assets/notification-icon.png`、顏色 #1f95f2、預設頻道 `social`、iOS `aps-environment` 由 `IOS_APS_ENVIRONMENT` 決定）；有 `google-services.json` 才設 `android.googleServicesFile`；`extra.androidPush` 告訴 App 這次建置有沒有 FCM |
| `src/lib/auth.tsx` | `signOut` 先刪 token（最多等 3 秒）再登出 |

前景橫幅也接 Realtime：推播沒設定好時，App 開著仍然會跳橫幅（90 秒內的新通知；剛回前景 5 秒內的整份重讀不跳；正在看那個房間聊天／那個人的限時動態時不跳）。

### 擁有者要做的事
**0. 套用 migration、部署 Edge Function**（主線處理）
```bash
# migration（依序）：20261210040000_m3_native_push_tokens、20261210040100_m3_push_fanout、20261210040200_m3_friend_posted
supabase db push --project-ref njycmcbibxgbeqhdksrp
# Edge Function（和現在一樣不驗 JWT：trigger 用 x-push-secret 驗證）
supabase functions deploy send-push --project-ref njycmcbibxgbeqhdksrp --no-verify-jwt
```
只部署 function、還沒設金鑰也沒關係：網頁推播照舊，Android／iOS 會在回應的 `skipped` 寫原因。

**1. Firebase（Android 推播）— 加到「既有的」Google Cloud 專案**
你的 Google Cloud 專案配額到 1/8 前都是滿的，新建 Firebase 專案會失敗（新 Firebase 專案＝新 GCP 專案）。改成把 Firebase 加到一個**已經存在**的 GCP 專案（不會多佔配額），建議用 Google 登入那個 OAuth 用的專案：
1. 開 https://console.firebase.google.com → 「建立專案／Add project」→ 在專案名稱那一步，點下方的「**將 Firebase 新增至 Google Cloud 專案**」（或直接在名稱欄的下拉選單選既有專案）→ 選那個 GCP 專案 → Google Analytics 可以不開 → 完成。
2. 專案設定 › 一般 › 「新增應用程式」→ Android，套件名稱 **`app.paipai.social`**（SHA-1 推播不需要，可留空）→ 下載 **`google-services.json`**。
3. 放到 **`mobile/google-services.json`** 並 **commit**。這個檔案不是機密（只有專案識別碼與一把限定給 Firebase 用的 API key，本來就會打包進 APK），Expo／Firebase 的一般做法就是 commit。不想 commit 的話：GitHub repo secret **`GOOGLE_SERVICES_JSON`**（檔案原文或 base64），`mobile-android.yml` 會在 prebuild 前寫出來；EAS 用 file secret 並設環境變數 `GOOGLE_SERVICES_JSON=<路徑>`。
   - 沒有這個檔案：CI 照樣建置成功（會出現一則 notice），App 的推播開關顯示「這個測試版還沒開推播」。
4. 確認 Cloud Messaging API 有開：Firebase 專案設定 › Cloud Messaging 應顯示「Firebase Cloud Messaging API (V1)：已啟用」；若是停用，到 GCP Console › API 和服務 啟用 **Firebase Cloud Messaging API**（`fcm.googleapis.com`）。舊版（Legacy）API 不需要。
5. 服務帳戶金鑰：Firebase 專案設定 › 服務帳戶 › 「產生新的私密金鑰」→ 下載 JSON（**這個是機密，不要 commit**）。
   （想要最小權限：GCP › IAM › 服務帳戶 新建一個，只給「Firebase Cloud Messaging API 管理員」角色再建金鑰。若組織政策禁止建立金鑰，需要先在 IAM › 組織政策 放行 `iam.disableServiceAccountKeyCreation`。）
6. 設到 Supabase（base64 避免換行與引號問題；原文 JSON 也收）：
   ```bash
   supabase secrets set --project-ref njycmcbibxgbeqhdksrp FCM_SERVICE_ACCOUNT="$(base64 -w0 paipai-firebase-adminsdk.json)"   # macOS：base64 -i 檔名
   ```
   然後刪掉電腦上的金鑰檔（或收進密碼管理器）。secrets 設好後不用重新部署 function。
7. 下一支 APK（`mobile-android-latest`）就有推播。測試：手機裝新版 → 登入 → 我 › 通知與敲一下 › 打開「推播到這台裝置」→ 請另一個帳號敲你一下。

**2. iOS（需要 Apple Developer Program，年費 US$99）**
1. developer.apple.com › Certificates, IDs & Profiles › Identifiers：App ID **`app.paipai.social`**，勾 **Push Notifications**。
2. Keys › 「+」→ 勾 **Apple Push Notifications service (APNs)** → 下載 **`AuthKey_XXXXXXXXXX.p8`**（只能下載一次；這個是機密）。記下 **Key ID**（10 碼）與右上角的 **Team ID**。
3. 設到 Supabase：
   ```bash
   supabase secrets set --project-ref njycmcbibxgbeqhdksrp \
     APNS_KEY="$(base64 -w0 AuthKey_XXXXXXXXXX.p8)" APNS_KEY_ID=XXXXXXXXXX APNS_TEAM_ID=YYYYYYYYYY \
     APNS_BUNDLE_ID=app.paipai.social APNS_PRODUCTION=true
   ```
   `APNS_PRODUCTION=true`＝TestFlight／App Store；Xcode 直接裝的開發版是 sandbox（function 會自動換另一邊再試，所以設 true 也能收到開發版）。
4. 建置：iOS 不需要 Firebase（不用 GoogleService-Info.plist）。`expo prebuild --platform ios` 會加上 `aps-environment` entitlement；送 TestFlight／App Store 的建置設環境變數 **`IOS_APS_ENVIRONMENT=production`**（Xcode Archive 匯出 App Store 版時也會自動換成 production）。需要 macOS（Xcode）或 EAS Build，Provisioning Profile 要包含 Push Notifications。

### 驗證（2026-12-10，本機）
- `bash supabase/tests/run-local.sh`：全部通過（新增第 24 段：token 只能用 RPC 註冊、看不到別人的、不能改給別人、換帳號轉移、friend_posted 節流 30 分鐘、`notify_prefs.posted`、封鎖、私人心得／沒照片不送、沒有推播裝置不建、friend_posted 不出現在 App 通知列表、其他通知照常看得到）。
- `deno check`（Deno 2.9）`send-push/index.ts` 通過；另用假 fetch 跑過一次：錯的 x-push-secret → 403；FCM OAuth JWT（RS256）與 APNs JWT（ES256）簽章用公鑰驗證通過；FCM 404 `UNREGISTERED`、APNs 400 `BadDeviceToken`（兩個環境都失敗）的 token 被刪掉；APNs header（topic、push-type、collapse-id）正確。
- App：`npx tsc --noEmit` 通過、`npx expo export --platform android` 成功；`expo prebuild --platform android` 在**沒有** google-services.json 時不套用 google-services 外掛（照樣建置）、**有**的時候複製到 `android/app/` 並套用；manifest 有 FCM 預設頻道／小圖示／顏色。網頁 `npx tsc --noEmit`、`npx tsc -p packages/core`、`packages/core/tests/live-engine.test.ts` 通過。

### 已知缺口
- 沒有在實機收過推播（沒有 Firebase 專案與 Apple 帳號、本機沒有 Android SDK）；第一次請照上面步驟 7 測：前景橫幅、背景系統通知、點通知跳轉（含 App 被關掉時）、登出後不再收到。
- Android 背景時是系統顯示 FCM 通知（notification＋data 訊息）；同一個 tag 會取代舊的那則。沒有做通知分組摘要、沒有 iOS 角標數字。
- 「朋友剛拍了」的開關目前是每個旅程各自的（旅程設定 › 我的通知）；網頁版的房間通知設定還沒有這一列（網頁收到的推播也照這個設定）。
- ~~設定頁「被敲時推播通知我」的說明文字還寫著「（推播開放後）」~~ → 2026-12-10 改成依這台裝置的推播狀態顯示。
- 出發照（計時開始）不會單獨送「朋友剛拍了」（已經有「夥伴開始了」通知）；抵達後的紀錄帶著照片才送。

---

## M2 收尾：原生補齊（2026-12-10）

> 目標：除了法律文件／關於頁的「在瀏覽器打開」，App 裡不再用 openWeb。

| 功能 | 檔案 | 重點 |
|---|---|---|
| 公開房間 `/explore` | `app/explore.tsx`、`src/features/explore/*` | 搜尋＋篩選膠囊（全部／有空位／快要出發／清單裡有的目標類型）、兩欄歪拍立得（Animated.ScrollView，依估計高度分欄）、骨架、預覽 Sheet（申請／取消申請／進房間／滿員）、到上限 → RoomLimitSheet、申請通過 Toast＋Success、`/explore?room=<id>` 深連結 |
| 小測驗 | `app/room/[roomId]/quiz/[quizId].tsx`、`quiz/new.tsx`、`src/features/quiz/*` | 一題一頁作答、分數圓環＋全對彩帶、逐題回顧（正確答案作答後才有）、房主「全員結果」＋刪除；出題（選擇／反思、上下移、截止日、「用本週回顧產生」）。房間首頁卡片：待作答／最新一份／房主「＋ 出一份小回顧」 |
| 旅程成果 | `app/room/[roomId]/summary.tsx`、`src/features/summary/*` | 封面視差、數字 CountUp、共同進度條、照片拼貼（回應最多＋第一張＋最後一張，每人最多 2 張）、夥伴（有紀錄天數環、貢獻、照片數，不排名）、里程碑、心得、重要時刻；成果卡用 view-shot 擷取 1080×1350 PNG → **expo-sharing**（新增依賴 `~58.0.24`，原生模組：下一支 APK 才有；iOS 沒有時退回 RN Share） |
| 番茄鐘 | `src/features/pomodoro/*`；`camera/RunningOverlay.tsx`、`room/tasks/TaskCard.tsx` 小改 | 見下 |
| 敲一下橫幅 | `src/features/social/PokeKnock.tsx`（`app/_layout.tsx` 掛一次） | useIncomingPoke 接走（不顯示預設橫幅）：卡片彈下來、海豹叩叩兩下＋「叩」泡泡、Light×2 觸感、往上滑關閉、點了照 route 去相機 |
| 小工具 | `src/features/widgets/WidgetSync.tsx` | 前景收到 friend_posted → refresh() → publishFromState(force) |
| 邀請碼預覽 | `src/features/room/join/JoinScreen.tsx` | 6 碼填完先呼叫 `preview_room_by_code`（v18）：拍立得掉下來＋人數＋「加入」；已在裡面／滿員／結束各有說明；RPC 拿不到就照舊直接加入 |

### 番茄鐘
- 純邏輯 `model.ts`（advance／upcoming／switchMode…），**全部從時間戳算**：App 在背景錯過的轉換，回前景時依序補上，暫停／繼續的時間算在「該發生的那一刻」。
- 為此 core 的 `pauseTimer(at?)`／`resumeTimer(at?)` 多了選填的時間（伺服器時鐘 ISO；夾在 [這段開始, 現在]），引擎送 `pause_timer_v2／resume_timer_v2(p_at)`（v16 已經支援，**不用改資料庫**）。不給時行為和以前一樣（網頁不受影響）。測試：`live-engine.test.ts` 7e-2。
- `PomodoroDriver`（`app/_layout.tsx`）：只設「下一次轉換」的 setTimeout，不每秒跑；計時／設定／回前景時重算；前景時 Toast＋Success 觸感。
- 本機通知（`notify.ts`，`scheduleNotificationAsync` DATE trigger，Android 頻道 `timer`）：排接下來的專注結束／休息結束（自動接下一輪時往後排最多 8 個）；計劃沒變不重排；`data.kind = "pomodoro"` 的通知在前景時從 App 內橫幅攔掉，點了回相機。第一次打開番茄鐘時問一次通知權限。
- 狀態存主 MMKV：`pomo:s:<sessionId>`、`pomo:prefs`（專注／休息分鐘、自動開始）、`pomo:task:<taskId>`（任務卡「一般｜番茄」切換，**切換不開始、不重置**）。
- 橫向轉盤 `WheelPicker`：每格縮放／淡出／rotateY 都在 UI 執行緒；滑過一格 selection 觸感；放在 Sheet 裡時 Sheet 用 `horizontalContent`（左右滑不被下拖手勢搶走）。

### 已知缺口
- 沒有在實機跑過：轉盤在 Sheet 裡的手勢、view-shot＋expo-sharing、本機通知（Android 12+ 沒有精確鬧鐘權限時系統可能晚幾分鐘送；回到 App 時畫面一定是對的）。
- 沒有每週回顧頁（網頁 /r/[roomId]/review）：小測驗從房間首頁進。
- 成果卡沒有網頁版的船（統一成共同進度條，RN-UX「不用船的比喻」）。

---

## 多語系 i18n（2026-12-10）

> App 有兩種語言：**繁體中文（zh-Hant，原文、預設）**與 **English（en）**。架構上之後加簡體中文、日文只要加語言檔。網頁不變（一直是繁體中文）。

### 做法
- **自己寫的小型 i18n**（`mobile/src/i18n/`），沒有用 i18next：型別直接從繁體中文語言檔推出來，**key 打錯、其他語言少 key 都會讓 `tsc` 失敗**；執行時只有一個查表＋`{參數}`替換＋單複數。
- 語言檔：`src/i18n/locales/<語言>/<功能>.ts`（common、auth、camera、me、rooms、room、roomTasks、roomChat、roomHome、roomProgress、roomSettings、roomCreate、roomJoin、explore、feed、stories、social、summary、quiz、pomodoro、push、plus、settings、language、widgets、errors、dates、nav、ui、system）。`zh-Hant` 是原文（文字和搬家前完全一樣），`en` 每個檔案宣告成 `Messages["<功能>"]`。
- 語言怎麼決定（`src/i18n/index.ts`）：設定（跟隨系統／繁體中文／English，存在**獨立的 MMKV `paipai-prefs`**，登出 clearAll 不會清掉；舊版存在主 MMKV 的 `oar:lang` 會自動搬過來）→ 手機的語言清單（`expo-localization` 的 `getLocales()`，照偏好順序找第一個支援的：zh-TW／zh-HK／zh-Hant → 繁體中文；其他中文（zh-CN…）有 zh-Hans 之前也先用繁體中文；en → English）→ 都沒有就 English。跟隨系統時，App 回到前景會重新讀一次手機語言（Android 設了 `allowDynamicLocaleChangesAndroid`，改系統語言不會重建 Activity）。
- **切換立刻生效、不用重開**：元件用 `const { tr } = useT()`（`tr` 的身分跟著語言變，useMemo／useCallback 的 deps 放 `tr` 或 `locale`；FlashList 的 `extraData` 也帶上）；元件外（Toast 文字、通知、小工具、工具函式）直接 `import { tr }`，拿到的是「現在」的語言。模組最上層的「有文字的常數」（選項清單、標籤對照表）包成 `localized(() => …)`：用法跟原本的陣列／物件一樣，語言變了會重算。語言變了也會：重設 Android 通知頻道名稱（推播＋番茄鐘）、強制重畫桌面小工具、更新 core 的語言（`setCoreLocale`）。
- 單複數：語言檔裡用 `p("繁中原文")`／`p("other", { one: "…" })`；選哪個看 `count` 參數（沒有 count 就看第一個數字參數）。Hermes 沒有 `Intl.PluralRules` 時退回「1＝one，其他 other」。
- 日期時間：`@paipai/core/dates` 的 `formatRelative`／`formatClock`／`formatDateLong` 多了選填的 `locale`（預設＝`setCoreLocale` 設的；網頁不設＝繁體中文，輸出和以前一模一樣）。Hermes 有 `Intl.DateTimeFormat` 但沒有 `Intl.RelativeTimeFormat`，所以相對時間用語言表；`src/i18n/format.ts` 的 `formatTimeOfDay`／`formatFullDate` 在非中文時用 `Intl.DateTimeFormat`，失敗就退回 core 的格式；繁體中文一律用 core 的寫法（「下午 3:05」「2027/1/31」）。

### core（`packages/core`）
- 新的 `src/i18n/`：`zh-Hant.ts`（原文）、`en.ts`（型別＝`CoreMessages`）、`index.ts`（`setCoreLocale`、`coreLocale`、`CORE_MESSAGES`）。
- 有 locale 參數（選填、預設現在的 core 語言）的：`formatNumber`、`formatMinutes`、`formatAmount`、`unitLabel`（新）、`formatDateLong`／`formatDateShort`／`formatClock`／`formatRelative`、`scheduleLabel`、`planName`（新）、`plusPerks`（新，`PLUS_PERKS` 留著是原文）、`framesFor`（新）／`getFrame`、`defaultNudge`／`nudgePresets`（新）、`ROOM_LIMIT_MESSAGE`、`pickEncouragement`／`localizeEncouragement`（新）。
- **每日一句**（`encourage.ts`）：`ENCOURAGEMENT_TEXT.en` 每一句都有英文白話句（另外寫的，不是直譯）＋ **World English Bible（WEB，公版）** 的經文，出處和中文同一節；長的經文取準確的片段。
- 系統存進資料庫的單位（「分鐘」「次」「項」「個里程碑」「個」…）**照舊存中文**（同一個房間可能有不同語言的人）；顯示時用 `unitLabel(unit, n)` 翻譯，使用者自己打的單位（「章」）照原樣。
- core 的動作（actions）失敗時回傳的錯誤訊息**維持中文**（`ROOM_LIMIT_MESSAGE(max, "zh-Hant")`），App 顯示前再翻譯（見下），這樣比對錯誤的邏輯（`isRoomLimitError`、「找不到」）不受語言影響。

### 伺服器／core 的錯誤訊息
- `src/i18n/errors.ts` 的 `localizeError(msg)`：用語言檔的 `errors` 命名空間當對照表（zh-Hant 的值＝core 的 `fail(…)`、live-engine、supabase-backend、資料庫 `raise exception` 的原文，`{v0}`／`{v}` 是萬用字元），抓到的值帶進翻譯（敲一下間隔「10 分鐘」也會換成「10 min」）。不認得的訊息照原樣。
- **Toast 自動經過 `localizeError`**（`src/ui/Toast.tsx`），所以 `toast(r.error)` 不用改；直接顯示在畫面上的錯誤（刪帳號、加入房間、公開房間申請）各自呼叫一次。

### 設定 › 語言
- `app/settings/language.tsx`：「跟隨系統」（用現在的語言寫，副標「現在顯示：English」）＋登記表裡的每個語言（用它自己的語言寫：「繁體中文／台灣」「English」）。新增語言會自動多一個選項。我 › 語言 的值也跟著顯示。

### 檢查
```bash
cd mobile
npm run check:i18n   # = node scripts/check-i18n.js
```
- 用 TypeScript AST 掃 `app/`、`src/` 的字串、樣板字串、JSX 文字、regex（註解不算、`src/i18n/locales/**` 不算），有中日韓文字就列出來並失敗。真的需要中文字面值的地方（存進資料庫的單位、比對伺服器回傳的中文、解析用的 regex）在同一行或上一行寫 `i18n-exempt: 原因`（`--list` 會列出全部豁免）。
- 同時檢查每個語言檔：key 一個不少、`{參數}` 和原文一樣（單複數每一種都要）。

### 新增一個語言（例如簡體中文 zh-Hans、日文 ja）
1. 複製 `mobile/src/i18n/locales/en/` 成 `mobile/src/i18n/locales/<語言>/`，把 `index.ts` 的 `en`／`meta`（`nativeName`：選單上用自己的語言寫的名稱，例如「简体中文」「日本語」；`region`；`intl`：給 Intl 的 BCP-47，例如 `zh-CN`、`ja-JP`）改掉，再一個檔案一個檔案翻（型別是 `Messages`，少一個 key `tsc` 就會失敗；`npm run check:i18n` 會抓 `{參數}` 對不上的）。單複數：日文、中文只需要 `p("…")`（other）。
2. 在 `mobile/src/i18n/locales/index.ts` 的 `LOCALES` 加一行。`matchDeviceLocale` 已經處理 zh-Hans（script Hans 或地區 CN／SG → `zh-Hans`，有登記才會用）；其他語言用語言碼對到就好（`ja`）。
3. core：在 `packages/core/src/i18n/` 加 `<語言>.ts`（型別 `CoreMessages`）並登記到 `CORE_MESSAGES`；每日一句在 `encourage.ts` 的 `ENCOURAGEMENT_TEXT` 加一份（沒加的話 core 先用英文）。
4. `app.config.ts`：expo-localization 的 `supportedLocales`（iOS 與 Android 都加），iOS 的系統文字加 `locales/ios/<語言>.json`（App 名稱、相機／相簿權限說明）並登記到 `locales`。
5. 跑 `npx tsc --noEmit`、`npm run check:i18n`、`npx expo export --platform android`。

### 驗證（2026-12-10，本機）
- `cd mobile && npx tsc --noEmit` 通過；`npm run check:i18n`：0 個寫死的中日韓字串（21 個豁免：存進資料庫的單位、比對伺服器中文的 regex、單位對照 key），語言檔 0 個問題；`npx expo export --platform android` 成功。
- 小型執行測試（在 Node 裡把 RN／MMKV／expo-localization 換成假的）：手機語言對照（zh-TW／zh-HK／zh-Hans／fr+zh-TW → 繁中；ja → 英文）、單複數、`localized` 切換、core 的時間／單位英文、錯誤訊息對照（含萬用字元與時間長度）、切回繁體中文後所有輸出和原本一樣。
- `expo prebuild --platform android`（在暫存複本）：Activity 的 `configChanges` 有 `locale`，`resourceConfigurations` 是 zh-Hant／zh-TW／zh-HK／en。
- 網頁：根目錄 `npx tsc --noEmit`、`npx eslint src`、`npm run build` 通過；`tools/e2e.py`（next start :3100）結果和之前一樣、沒有 page error；`npx tsc -p packages/core` 與 `packages/core/tests/live-engine.test.ts` 通過。網頁唯一的改動：`BulkRecordSheet.tsx` 的 `.map(formatDateShort)` 改成 `.map((d) => formatDateShort(d))`（formatDateShort 多了第二個參數）。

### 已知缺口
- **伺服器產生的文字還是中文**：推播的標題／內容（Edge Function）、資料庫寫進通知表的文字（例如「你已經加入「…」，一起出發吧！」）、敲一下的預設內容。App 開著時從 Realtime 來的橫幅，標題用 App 自己的翻譯（`src/features/push/PushProvider.tsx` 的 TITLES），但內容（body）和系統推播照伺服器給的中文。之後可以讓 Edge Function 依 `profiles` 的語言欄位挑文字（需要新欄位＋遷移，這次沒動資料庫）。
- 資料庫 `raise exception` 的訊息、core 的錯誤訊息是靠對照表翻譯：之後新增的訊息要記得加進 `errors` 命名空間，不然英文介面會看到中文。
- iOS 桌面小工具（`mobile/targets/widget/*.swift`）的文字還是中文寫在 Swift 裡；Android 小工具已經翻好（headless 也會讀語言設定）。
- 使用者自己打的內容（房名、任務名、單位「章」）不翻譯；用英文建立的房間，範本文字（任務名、說明、預設初衷）會是英文，房間裡的中文使用者也會看到英文。
- 英文版的版面沒有在實機上看過：較長的英文在固定寬度的膠囊、轉盤、小工具上可能被截斷，需要第一支 APK 時檢查。
- key 名稱是從英文自動產生的（例如 `settings.couldntUnlinkGiveItAnother`），之後改英文文案時 key 不用跟著改。

---

## M4 回來的理由：推播規則、回顧、旅程回顧（2026-12-24）

> 範圍：讓人會回來、但不吵。伺服器決定「要不要送、什麼時候送」（pg_cron＋SQL），Edge Function 只組文字；App 有對應的設定。
> 狀態：程式、migration、Edge Function 都寫好並在本機驗證；**migration 還沒套用、send-push 還沒重新部署**（主線處理，見下）。

### 套用與部署（依序）
```bash
# migration（依序；全部是新增／create or replace，沒有刪除類的敘述）
#   20261224000000_m4_push_prefs_queue   push_prefs、push_queue、schema paipai_private（內部函式，一般使用者叫不到）
#   20261224000100_m4_journey_reflections journey_reflections＋save_journey_reflection
#   20261224000200_m4_push_events        既有通知改看分類／勿擾／上限、互動與旅程 trigger、排程、pg_cron 兩個 job
supabase db push --project-ref njycmcbibxgbeqhdksrp
supabase functions deploy send-push --project-ref njycmcbibxgbeqhdksrp --no-verify-jwt   # 新增 copy.ts（同一個資料夾）
```

### 分類與規則（設定 › 通知與敲一下）
| 分類 | 內容 | 上限 | 勿擾時段 |
|---|---|---|---|
| 互動 interact | 表情（reaction）、留言（comment）、回覆我留言過的貼文（comment_reply）、加油（cheer）、聊天／@提到我、敲一下、加入申請 | 不算，**會合併**（表情 90 秒、留言 60 秒內同一則貼文併成「小美、阿明和另外 2 人…」） | 延到結束、同一房間併成一則（quiet_digest） |
| 朋友動態 friends | 朋友剛拍了、夥伴出發／完成、有人加入旅程（joined，2 分鐘合併） | 算 | 不送（App 裡看得到） |
| 提醒與連續 streak | 註冊後還沒拍（第 1、3 天 19:00）、好幾天沒來（第 3、7、14 天 18:30，提到最近有拍的朋友）、連續快斷了（昨天有、今天沒有、連續 ≥ 2 天，20:00；今天每日提醒響過就不送） | 算 | 時間窗本來就避開晚上；過期就不送 |
| 回顧 recap | 每週（週日 19:00，這週有紀錄）、每月（1 號 10:00） | 算 | 延到結束 |
| 旅程 journey | 剩 2 天（10:00）、結束了 → 寫最後感想（房主結束／達標＝立刻；照日期結束＝隔天 10:00）、夥伴寫了最後感想（10 分鐘合併）、小測驗 | 算 | 延到結束 |

- 時間都照收件人的 `profiles.timezone`（沒設＝Asia/Taipei）。預設勿擾 22:00–08:00、每天最多 3 則；每日提醒（使用者自己設的時間）不受分類／勿擾／上限影響。
- 封鎖（任一方）不送；收件人沒有推播裝置就不建；同一件事只送一次（`push_queue.dedupe_key`）；排程跑兩次也不會重複。
- 新的推播**不寫進 notifications**（App 內通知列表不會多東西）；`push_queue` 沒有 policy，App 讀不到。
- 文字在 `supabase/functions/send-push/copy.ts`（海豹語氣、同類有幾種說法、依推播 id 固定挑一種），語言照 `push_prefs.locale`（App 註冊推播與換語言時寫入）。
- Android 新頻道：`journey`（旅程）、`recap`（回顧）；提醒與連續用既有的 `reminder`，朋友動態用 `friend_posted`。

### 回顧（`/recap?period=week|month`）
- 5 張故事卡（`src/features/recap/RecapScreen.tsx`，共用 `src/features/storycards/StoryDeck.tsx`）：封面照片拼貼 → 專注分鐘＋每天長條圖＋和上一段比 → 最長連續／現在的 🔥／最拚的一天 → 花最多時間的旅程＋從自己心得挑的一句 → 最常為你加油的人（表情＋留言）。
- 每張都能「分享」：view-shot 擷取 1080×1920 PNG → 系統分享（IG 限時動態、LINE…）。點左右翻、7 秒自動往下（示範建置不自動）。
- 數字在 `packages/core/src/recap.ts`（`recapRange`、`personalRecap`；只用自己的紀錄算）；測試 `packages/core/tests/recap.test.ts`。
- 入口：我 › 數字下面「本週回顧／每月回顧」、旅程 › 進度、推播「你的一週回顧好了」。

### 旅程回顧（`/room/<id>/review`）
- 旅程結束（狀態結束或結束日過了）而且我還沒寫 → 先問**最後感想**（開頭提示、心情 emoji、選填照片）→ 存到 `journey_reflections`（同房間的人看得到；作者退出房間後就看不到）。
- 6 張故事卡（`src/features/review/ReviewScreen.tsx`）：封面 → 第一張 vs 最後一張照片 → 專注分鐘長條圖＋第一週與最後一週每天平均 → 里程碑（第一次打卡、分鐘門檻、連續天數、最拚的一天、最後一次）→ 自己寫下的話（第一則、中間、最後一則）→ 我的＋夥伴的最後感想。全部是 `journeyReview()` 從紀錄算的（沒有 AI）。
- **給其他畫面用**：`openJourneyReview(roomId)`（`src/features/review/index.ts`；`{ write: true }` 直接改感想）。
- 旅程成果頁多一塊：沒寫 →「寫下最後感想」卡；寫了 →「看我的旅程回顧」＋「修改我的感想」；大家的最後感想（橫滑）。

### 驗證（本機）
- `bash supabase/tests/run-local.sh`：全部通過（新增第 26 段：內部函式一般使用者叫不到、偏好只能用 RPC、加入／表情／留言合併、同一人同一則不重推、封鎖、分類關掉、勿擾延後與略過、每日上限與互動不算、過期、排程的每一種提醒（指定時間跑）、再跑不重複、結束旅程、最後感想的權限）。既有測試的帳號先關掉勿擾（不然半夜跑會不同）。
- `deno check send-push/index.ts copy.ts` 通過；copy.ts 中英文每種 topic 都實際組過一次。
- App：`npx tsc --noEmit`、`npx expo export --platform android`、`node scripts/check-i18n.js`（0）、`packages/core/tests/recap.test.ts`、`live-engine.test.ts` 通過。
- E2E：`.maestro/flows/15_recap_review.yaml`（示範資料的「21 天運動同行」已結束；seed v11 幫它加了我的第一／中間／最後一張照片與夥伴的表情）。

### 已知缺口
- 沒在實機收過新的推播（要先套 migration、部署 function；FCM 金鑰見 M3）。
- 合併是「還沒送出時併進同一則」：送出之後的新表情會另外一則（Android 用同一個 tag 取代舊的那則，不會疊很多則）。
- 最後感想沒有外鍵：刪房間不會一起刪（看不到，因為 policy 要求同房間）。之後要清可以另外寫一支清理（需要人確認）。
- 網頁版沒有通知設定頁與回顧頁（網頁推播一樣照這些規則送）。
