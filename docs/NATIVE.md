# 原生 App（Android／iOS）

拍拍的 Android／iOS App 是用 [Capacitor 8](https://capacitorjs.com/) 包起來的**遠端網址殼**：
App 打開後直接載入部署在 Vercel 的網站（`https://oar-hazel.vercel.app/snap`）。

- 網站更新 → App 內容立刻是最新的，**不用重新安裝**。
- 只有改到原生部分（名稱、圖示、權限、外掛、widget）才需要重新建置 App。
- 沒網路時顯示 `native-shell/index.html`（「需要網路連線」＋重新連線按鈕）。

> 為什麼是 Capacitor 8 而不是 9：Capacitor 9 的 CLI 要求 Node 24，本專案／Vercel 目前用 Node 22。
> 之後升級：把 Node 升到 24，`npx cap migrate`，再把 workflow 的 `node-version` 改成 24。

---

## 1. 改名／換 appId／換圖示（只改一個地方）

| 要改的東西 | 改哪裡 |
| --- | --- |
| App 名稱、appId、版本、網址、背景色 | `native.config.json` |
| 圖示、啟動畫面 | `resources/`（見下表） |

`native.config.json`：

```json
{
  "appId": "app.paipai.social",       // 反向網域格式；上架後就不能再改！
  "appName": "拍拍",                // 手機桌面上的名字
  "serverUrl": "https://oar-hazel.vercel.app",
  "startPath": "/snap",
  "versionName": "0.1.0",
  "backgroundColor": "#f5f9fd",
  "iconBackgroundColor": "#f5f9fd",
  "splashBackgroundColor": "#f5f9fd",
  "splashBackgroundColorDark": "#0f2a44"
}
```

誰會讀它：
- `capacitor.config.ts`（appId／appName／網址）
- `android/app/build.gradle`（建置時直接讀：applicationId、App 名稱、versionName）
- `scripts/native-config.mjs`（寫進 iOS 的 `project.pbxproj` 與 `Info.plist`）

改完之後：

```bash
npm run native:assets   # 換了 resources/ 的圖才需要
npm run native:sync     # 套用設定到 iOS + cap sync
```

CI 每次也都會自動跑這兩步，所以只改 `native.config.json`／`resources/` 再 push 也可以。

> 注意：Java 套件路徑 `android/app/src/main/java/app/paipai/social/` 與 Gradle `namespace`
> 只是程式碼內部名稱，換 appId 時**不需要**跟著改。
> appId 一旦上架 Google Play／App Store 就不能改（會變成另一個 App）；側載測試期間隨便改。
> 側載版改了 appId，手機上會出現兩個 App，把舊的刪掉即可。

### 圖示來源檔（`resources/`）

| 檔名 | 尺寸 | 用途 |
| --- | --- | --- |
| `icon-only.png` | 1024×1024，不透明 | iOS 圖示、Android 舊版圖示 |
| `icon-foreground.png` | 1024×1024，透明背景 | Android 自適應圖示前景（主體放在中間約 60% 內，外圈會被裁成圓形／圓角） |
| `icon-background.png` | 1024×1024 | Android 自適應圖示背景 |
| `splash.png` | 2732×2732 | 啟動畫面（主體放正中間約 1/5 大小，四周會被裁切） |
| `splash-dark.png` | 2732×2732 | 深色模式啟動畫面 |

正式吉祥物圖示直接覆蓋這 5 個檔名即可（CI 會自動重新產生各尺寸）。
**不要**在 `resources/` 放 `icon.png` 或 `logo.png`——@capacitor/assets 會把它當成「單一 logo 模式」。

---

## 2. 下載與安裝

### Android（免費、可直接安裝）

push 到 `main`（動到 `android/`、`native.config.json`、`resources/` 等）或在 GitHub Actions 手動執行
**Android APK** workflow，就會更新：

**https://github.com/GabrielHsiung/oar/releases/tag/android-latest**

手機上：
1. 用手機開上面的網址，下載 `oar-android.apk`。
2. 開啟檔案，系統會問是否允許「安裝不明來源的應用程式」→ 允許 Chrome（或你用的瀏覽器／檔案管理員）。
3. 安裝完成後打開；第一次拍照時允許相機。
4. 之後有新版，重新下載安裝即可覆蓋（簽章固定，資料保留）。

> APK 用的是 repo 內固定的 debug 金鑰（`android/app/debug.keystore`，密碼 `android`），
> 只適合側載測試，**不能上架 Google Play**。上架請見 §6。

### iOS

iPhone 不能像 Android 一樣直接裝 APK 類的檔案，選項：

| 方式 | 費用 | 說明 |
| --- | --- | --- |
| **加到主畫面（PWA）** | 免費 | Safari 開網站 → 分享 → 加入主畫面。現在就能用，也支援網頁推播（iOS 16.4+）。 |
| **Sideloadly／AltStore + 免費 Apple ID** | 免費 | 下載 Release `ios-latest` 的 `oar-ios-unsigned.ipa`，用電腦上的 Sideloadly 重新簽章裝到 iPhone。**7 天後要重裝**，一次最多 3 個 App。 |
| **Xcode 免費佈建** | 免費（要 Mac） | Mac 上 `npm run native:ios` 打開 Xcode → Signing 選自己的 Apple ID（Personal Team）→ 手機接線 → Run。同樣 7 天有效。 |
| **TestFlight** | Apple Developer Program US$99/年 | 正式的測試發佈，朋友用 TestFlight App 安裝，90 天有效、可自動更新。之後上架 App Store 也是同一個帳號。 |

GitHub Actions 的 **iOS build** workflow（macOS runner）每次會：
- 建出模擬器版（證明能編譯）
- 建出未簽章的 `oar-ios-unsigned.ipa` 並更新 Release **ios-latest**

---

## 3. 本機開發

需要：Node 22、Android Studio（Android）、Mac + Xcode 16+（iOS）。

```bash
npm ci
npm run native:sync        # 套用設定、同步外掛
npm run native:android     # 打開 Android Studio → Run
npm run native:ios         # 打開 Xcode → Run（Swift Package Manager，不需要 CocoaPods）
```

讓 App 連到你電腦上的 `next dev`（手機與電腦同一個 Wi-Fi）：

```bash
CAP_SERVER_URL=http://192.168.1.23:3000 npx cap sync
```

（`http://` 時會自動允許明文連線；記得之後不帶變數再 sync 一次改回正式網址。）

除錯：Android 用 Chrome 的 `chrome://inspect`；iOS 用 Safari → 開發 → 你的 iPhone（debug 版）。

---

## 4. 相機、權限與平台差異

### 相機（網頁的 `getUserMedia`）
- **Android**：Manifest 已宣告 `CAMERA`。網頁呼叫 `getUserMedia` 時，Capacitor 的
  `BridgeWebChromeClient.onPermissionRequest` 會自動跳出 Android 執行期權限對話框，
  使用者同意後才把相機交給 WebView；拒絕時網頁收到 `NotAllowedError`（現有的「denied」畫面會顯示）。
  所以**不需要** `@capacitor/camera` 或自訂 MainActivity。
  使用者若選了「不再詢問」，要到 系統設定 → App → 拍拍 → 權限 打開。
- **iOS**：`Info.plist` 已有 `NSCameraUsageDescription`（中文說明）。Capacitor 的 WKWebView 預設
  `allowsInlineMediaPlayback = true`，並自動核准網頁的相機請求，所以只會出現一次系統相機權限框。
  iOS 14.3 以上才支援 WKWebView 的 getUserMedia（本專案最低 iOS 15）。
- `<input type="file" accept="image/*">` 選相簿兩個平台都可用；iOS 已有 `NSPhotoLibraryUsageDescription`。

### 網址導覽
- 只有 `oar-hazel.vercel.app` 會留在 App 內（`server.allowNavigation`）；其他網址會用系統瀏覽器開啟。
- Supabase 的 API／Realtime 都是 fetch／WebSocket，不受影響；登入狀態（cookie）存在 App 自己的 WebView 裡，跟手機瀏覽器分開。
- 系統列（狀態列／手勢列）：Capacitor 8 內建 `SystemBars`，網站已有 `viewport-fit=cover` 與
  `env(safe-area-inset-*)`，App 內會正確留白；另外也會注入 `--safe-area-inset-*` CSS 變數可用。

### 在網頁程式碼中判斷是不是 App
`src/lib/native.ts`：

```ts
import { isNativeApp, nativePlatform, hapticTap } from "@/lib/native";
if (isNativeApp()) { /* App 內 */ }
```

---

## 5. 登入（重要）

目前 `/login`（`src/components/auth/MagicLinkLogin.tsx`）提供三種方式，在 App 內的狀況：

| 方式 | App 內 | 原因 |
| --- | --- | --- |
| **Email 6 位數驗證碼**（`verifyOtp`） | ✅ 可用（建議） | 全部在 App 的 WebView 內完成。 |
| Email 登入連結（magic link） | ⚠️ 會登入到「手機瀏覽器」而不是 App | 從郵件 App 點連結會開系統瀏覽器，cookie 不會進 App。使用者回到 App 輸入同一封信裡的驗證碼即可。 |
| Google 登入（`signInWithOAuth`） | ❌ 目前不行 | Google 禁止在內嵌 WebView 登入（`disallowed_useragent`），而且 `accounts.google.com` 會被丟到系統瀏覽器，登入結果回不到 App。 |

建議（由 main 決定、需要改 src 的部分）：
1. App 內（`isNativeApp()`）把 Google 按鈕隱藏，並把文案改成「輸入信中的 6 位數驗證碼」為主。
2. 之後要支援 Google：用 `@capacitor/browser` 開系統瀏覽器做 OAuth（PKCE），
   `redirectTo` 設成 App Link／Universal Link（例如 `https://oar-hazel.vercel.app/auth/native`）或自訂 scheme
   （`app.paipai.social://auth`），再用 `@capacitor/app` 的 `appUrlOpen` 拿到 `code` 呼叫
   `exchangeCodeForSession`。需要在 Supabase → Auth → URL Configuration 加入該 redirect URL。
   或改用原生 Google Sign-In 外掛拿 ID token → `signInWithIdToken`。

---

## 6. 已知限制

- **推播通知**：Web Push 在 App 的 WebView 內不能用（Android WebView 沒有 PushManager；
  iOS WKWebView 只有在 App-Bound Domains 下才有 service worker，而且沒有 Web Push）。
  `src/lib/push.ts` 會回傳 `unsupported`，不會壞掉。要在 App 內推播，需要：
  `@capacitor/push-notifications` + Firebase Cloud Messaging（Android，放 `android/app/google-services.json`）
  + APNs 金鑰（iOS，需 Apple Developer 帳號），並讓 Edge Function `send-push` 也能送 FCM／APNs token。
- **「進行中」通知**（`src/lib/ongoing.ts`）依賴 service worker，App 內同樣不可用；可改用原生前景服務／Live Activity（未來）。
- **離線**：沒有網路時只顯示「需要網路連線」頁。
- **上架**：
  - Google Play：需 Google Play 開發者帳號（US$25 一次）、正式簽章金鑰。產生金鑰後把下列 secrets 加到
    GitHub repo（Settings → Secrets → Actions），workflow 會自動多建出已簽章的 `oar-android-release.apk` 與 `.aab`：
    `ANDROID_KEYSTORE_BASE64`（`base64 -w0 release.keystore`）、`ANDROID_KEYSTORE_PASSWORD`、
    `ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`。
    （正式金鑰簽的 APK 與 debug 版簽章不同，從 debug 版換過去要先解除安裝。）
  - 純網頁殼的 App 可能被 App Store 以「Guideline 4.2 最低功能」退件，上架 iOS 前最好先加上
    原生功能（推播、widget、原生分享等）。
- **iOS 正式簽章（未來）**：`ios.yml` 底部有 TestFlight job 的註解範本。兩種做法擇一：
  1. 手動憑證：`IOS_CERT_P12_BASE64`、`IOS_CERT_PASSWORD`、`IOS_PROFILE_BASE64`、`IOS_TEAM_ID`
  2. fastlane match：`MATCH_GIT_URL`、`MATCH_PASSWORD`、`MATCH_GIT_BASIC_AUTHORIZATION`

  上傳 TestFlight 再加 App Store Connect API key：`ASC_KEY_ID`、`ASC_ISSUER_ID`、`ASC_KEY_P8_BASE64`。

---

## 7. 主畫面小工具（Widget）——未來規劃，尚未實作

### 要做哪些
1. **今日進度**（小／中）：今天各房間的完成度、連續天數、小船前進的格數。點了開 `/rooms`。
2. **開始計時**（小）：一鍵開啟 `/rooms?quick=timer`（Android 也可做成 App Shortcut；iOS 17 可用 App Intent 直接開始）。
3. **最新夥伴照片**（中／大）：同房夥伴最新一張打卡照片＋名字，點了開該則貼文。
4. （加碼）快門按鈕：開 `/snap`。

### 資料怎麼給 widget
Widget 是獨立的原生行程，讀不到 WebView 的 cookie，所以要把資料或 token 放到共享儲存：

- **做法 A（推薦，先做）**：寫一個很小的自訂 Capacitor 外掛 `WidgetBridge`：
  網頁在資料變動時（打卡、計時完成）呼叫 `WidgetBridge.update({ json })`，
  原生端存起來並要求 widget 重繪。
  - Android：存到 `SharedPreferences("oar_widget")`，呼叫
    `AppWidgetManager.notifyAppWidgetViewDataChanged` / `updateAppWidget`。
  - iOS：存到 App Group（例如 `group.app.paipai.social`）的 `UserDefaults(suiteName:)`，呼叫
    `WidgetCenter.shared.reloadAllTimelines()`。
- **做法 B（之後要「自己更新」才需要）**：把 Supabase 的 refresh token 存到共享儲存
  （Android EncryptedSharedPreferences；iOS 共享 Keychain access group），widget 定時
  用 Supabase REST（`/rest/v1/...`，帶 `apikey` 與 `Authorization: Bearer <access token>`）抓資料，
  token 過期時用 `/auth/v1/token?grant_type=refresh_token` 換新。要注意 refresh token 會輪替，
  App 與 widget 不能同時用同一顆，建議只由一邊負責刷新。
- 照片：widget 不能載入太大的圖，先在網頁端選好縮圖 URL（Supabase Storage 的 transform）再傳給 widget。

### Android App Widget（Kotlin，在 `android/app` 內）
1. `android/build.gradle` 加 Kotlin 外掛（或用 Jetpack Glance：`androidx.glance:glance-appwidget`）。
2. 新增 `android/app/src/main/java/app/paipai/social/widget/TodayWidget.kt`
   （`GlanceAppWidget` 或傳統 `AppWidgetProvider` + `RemoteViews`）與 `TodayWidgetReceiver`。
3. `res/xml/today_widget_info.xml`（尺寸、`updatePeriodMillis` 最短 30 分鐘、預覽圖）。
4. `AndroidManifest.xml` 註冊 `<receiver>`（`android.appwidget.action.APPWIDGET_UPDATE`）。
5. 點擊：`PendingIntent` 開 `MainActivity` 並帶深層連結，用 `@capacitor/app` 的 `appUrlOpen` 導到對應頁面。
6. 定時更新用 WorkManager（做法 B 時）。
7. 這些都能在 GitHub Actions 的 Linux runner 上建置，不需要額外工具。

### iOS WidgetKit 擴充（Swift，需要 Mac + Xcode）
1. Xcode → File → New → Target → **Widget Extension**（SwiftUI + `TimelineProvider`）。
2. App 與 Widget 兩個 target 都開 **App Groups** capability（`group.app.paipai.social`）。
   → 這需要 Apple Developer 帳號才能在實機上使用（免費帳號不支援 App Groups）。
3. 時間軸：`getTimeline` 讀 App Group 的 UserDefaults（做法 A）或打 Supabase REST（做法 B），
   `.after(Date().addingTimeInterval(30*60))`。
4. 點擊：`widgetURL(URL(string: "app.paipai.social://rooms"))` → App 的 `appUrlOpen` 導頁。
5. iOS 17+ 可加 App Intent 做「開始計時」按鈕；iOS 16.1+ 可用 Live Activity 顯示計時中的狀態。
6. Extension 的 bundle id 是 `<appId>.widget`；`scripts/native-config.mjs` 之後要一併更新它。

---

## 8. 檔案一覽

| 路徑 | 說明 |
| --- | --- |
| `native.config.json` | 名稱／appId／版本／網址（唯一要改的地方） |
| `capacitor.config.ts` | Capacitor 設定（讀上面的 JSON；`CAP_SERVER_URL` 可覆蓋網址） |
| `native-shell/index.html` | 離線備援頁（Capacitor 的 webDir） |
| `resources/` | 圖示／啟動畫面來源圖 |
| `scripts/native-config.mjs` | 把設定套到 iOS 專案；`--assets` 產生圖示 |
| `android/` | Android Studio 專案（Gradle 讀 native.config.json） |
| `ios/` | Xcode 專案（Swift Package Manager） |
| `src/lib/native.ts` | 網頁端判斷是否在 App 內、震動、返回鍵 |
| `.github/workflows/android.yml` | 建 APK → Release `android-latest` |
| `.github/workflows/ios.yml` | 建模擬器版＋未簽章 IPA → Release `ios-latest` |
