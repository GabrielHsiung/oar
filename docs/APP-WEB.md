# App 網頁版（app-web 分支）

> 目的：iPhone 的朋友在還沒有 Apple 開發者帳號（不能 TestFlight）之前，也能用到**和原生 App 一模一樣**的拍拍。
> 做法：**同一套 Expo 程式碼**（`mobile/`）用 react-native-web 打包成網頁（PWA），不是另外重寫。
> 這個分支**不會**合併回 main；main 與正式站（https://oar-hazel.vercel.app，Next.js 網頁版）完全沒有動。

## 網址

| | 網址 |
| --- | --- |
| 預覽（這個分支最新一次） | **https://oar-git-app-web-gabrielhsiungs-projects.vercel.app** |
| 正式站（main，Next 網頁，不受影響） | https://oar-hazel.vercel.app |

每次 push 到 `app-web`，Vercel 會自動建一個新的預覽；上面的 `oar-git-app-web-…` 網址永遠指到這個分支最新的那一次。

### 給朋友的安裝方式（iPhone）

1. 用 **Safari** 打開上面的預覽網址（第一次打開時，App 會在上方提示一次怎麼加到主畫面）。
2. 點下方的「分享」→「加入主畫面」。
3. 從主畫面的拍拍圖示打開：全螢幕、沒有網址列，用起來就像 App。

## 怎麼建置／部署

- `mobile/app.config.ts` 的 `web`：`bundler: "metro"`、`output: "single"`（單頁 App，所有網址都回 `index.html`，由 expo-router 處理）。
- HTML 樣板：`mobile/public/index.html`
  - `viewport-fit=cover`：iPhone 瀏海／底部橫條的安全區由 react-native-safe-area-context 讀 `env(safe-area-inset-*)`
  - 不能縮放（`maximum-scale=1`＋擋 `gesturestart`）、不能選字／長按選單、沒有點擊灰框、`100dvh`、body 不捲動（捲動交給各畫面的 ScrollView／列表）
  - `svg { position: relative }`：讓「absoluteFill 漸層背景＋圖示」在網頁上也照順序疊（不然中間的拍照鈕圖示會被漸層蓋住）
  - PWA：`manifest.webmanifest`、`apple-touch-icon.png`、`icons/`（和 Next 網頁版同一組圖示）、`apple-mobile-web-app-capable`
- `mobile/public/` 其他檔案原樣複製到輸出。
- Vercel（這個分支的 `vercel.json`）：
  - `installCommand`: `cd mobile && npm ci`
  - `buildCommand`: `cd mobile && npx expo export --platform web --output-dir dist`
  - `outputDirectory`: `mobile/dist`，所有路徑 rewrite 到 `/index.html`；`/_expo/static`、`/assets` 長快取，`index.html` 不快取
  - `.vercelignore`：main 上是忽略 `/mobile`（正式站只建 Next），這個分支改成上傳 `mobile/`、只忽略原生專案與建置產物
- Supabase 設定來自 `mobile/.env`（publishable key，已經在 repo 裡），打包時內嵌。

本機：

```bash
cd mobile
npx tsc --noEmit
npx expo export --platform web            # 輸出到 mobile/dist
npx serve dist --single                   # 或任何有 SPA fallback 的靜態伺服器
EXPO_PUBLIC_DEMO=1 npx expo export --platform web   # 示範模式（不用登入、離線假資料，截圖用）
```

## 網頁版和原生的差別（替代做法）

| 功能 | 網頁版 |
| --- | --- |
| 相機 | expo-camera 的網頁版（getUserMedia）。第一次按「打開相機」時 Safari 會詢問；被拒時顯示「到網站設定允許相機，再重新試試」，畫面自動切文字模式。離開相機畫面／Safari 到背景時關掉鏡頭串流。網頁沒有指定點對焦、捏合縮放、閃光燈。 |
| 相簿選照片 | expo-image-picker 網頁版（檔案選擇器）；壓縮／裁切用 expo-image-manipulator 網頁版（canvas）。 |
| 離線照片佇列 | 原生存在 App 資料夾；網頁版存成 `data:` 網址放在 localStorage（`src/lib/localFiles.web.ts`），上傳成功一小時後清掉。 |
| 分享成果卡／限時動態卡／回顧 | react-native-view-shot（html2canvas-pro）擷取 → Web Share API 帶檔案（iPhone 會跳系統分享面板，可存照片、分享到 IG／LINE）。圖片產生太久被 Safari 擋下時會提示「再按一次就能分享」；不支援分享檔案的瀏覽器直接下載 PNG。 |
| 邀請連結 | 用目前的網址（`{預覽網址}/join?code=…`），朋友點開就是同一個網頁 App；還沒登入的話登入後會回到加入頁。 |
| Google 登入／連結 Google | 整頁轉到 Google，回到 `{網址}/auth/callback?code=…` 換登入（不用彈出視窗，主畫面 App 才不會被擋）。**需要把網址加進 Supabase（見下方）**。 |
| Email 驗證碼登入 | 和 App 相同，不需要額外設定。 |
| 推播通知 | **沒有**（設定頁會顯示「這台裝置不支援推播」）。App 開著時的頂部橫幅、敲一下卡片照常（Realtime）。 |
| 番茄鐘到點通知 | 沒有系統通知（App 開著時照常自動暫停／繼續）。 |
| 桌面小工具 | **沒有**（`WidgetSync.web.tsx` 什麼都不做）。 |
| 觸感回饋 | iPhone Safari 不支援震動，安靜略過。 |
| 數字滾動動畫 | 原生用 Reanimated 改 TextInput 文字；網頁版改用 requestAnimationFrame（`src/ui/WebCountUp.tsx`）。 |
| Android 返回鍵／iOS 右滑返回 | 網頁用瀏覽器的上一頁；主畫面 App 沒有右滑返回，用畫面上的返回鈕。 |

程式上的分法：只有網頁不同的地方用 `*.web.ts(x)`（Metro 自動挑）或 `Platform.OS === "web"`，原生行為不變。

## 需要 owner 做的事

1. **Supabase → Authentication → URL Configuration → Redirect URLs** 加上（Google 登入／連結才回得來）：
   - `https://oar-git-app-web-gabrielhsiungs-projects.vercel.app/auth/callback`
   - （建議再加萬用的，之後每次預覽的專屬網址也能用）`https://oar-*-gabrielhsiungs-projects.vercel.app/**`
   - 沒加的話 Supabase 會把 Google 登入轉回 Site URL（正式站），網頁 App 這邊不會登入。Email 驗證碼登入不受影響。
2. **Vercel 預覽的存取保護**：Vercel 預設對預覽網址開「Vercel Authentication」，朋友打開會先看到 Vercel 登入頁。
   二選一：
   - Vercel → oar 專案 → Settings → Deployment Protection → **Vercel Authentication 關掉**（最簡單；預覽網址任何人都能開）；
   - 同一頁的 **Shareable Links**：為這個分支產生一個帶權杖的分享連結，傳給朋友。
3. 想要好記的網址（選擇性）：Settings → Domains 新增自訂網域、Git Branch 選 `app-web`（分支網域也算預覽，一樣要先處理第 2 點；記得也加進 Supabase Redirect URLs）。
