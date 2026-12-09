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
