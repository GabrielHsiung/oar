import type { ConfigContext, ExpoConfig } from "expo/config";
// App 名稱、appId、版本、背景色：和 Capacitor 版共用 repo 根目錄的 native.config.json（只改一個地方）
import native from "../native.config.json";

/**
 * Android 推播（FCM）需要 Firebase 的 google-services.json（docs/RN.md「M3 推播」）。
 * 放在 mobile/google-services.json（可以 commit；裡面只有公開的專案識別碼），或用環境變數 GOOGLE_SERVICES_JSON 指定路徑
 * （EAS file secret／CI 寫出來的檔案）。沒有這個檔案時照樣能建置，只是 Android 推播關閉（設定頁會說明）。
 */
function findGoogleServices(projectRoot: string): string | undefined {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require("fs") as { existsSync: (p: string) => boolean };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("path") as { resolve: (...p: string[]) => string };
  const p = process.env.GOOGLE_SERVICES_JSON || "./google-services.json";
  return fs.existsSync(path.resolve(projectRoot, p)) ? p : undefined;
}
// 桌面小工具（M3）：Android react-native-android-widget＋iOS WidgetKit（@bacons/apple-targets），見 plugins/widgets.js
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { widgetPlugins } = require("./plugins/widgets.js") as { widgetPlugins: () => NonNullable<ExpoConfig["plugins"]> };

/**
 * 拍拍 原生 App（Expo）設定。
 * - appId／scheme＝app.paipai.social：Google 登入回 App 的網址 app.paipai.social://auth/callback
 *   （Supabase → Authentication → Redirect URLs 已經有這一條，和 Capacitor 版相同）
 * - 圖示來源：mobile/assets（由 repo 根目錄 resources/ 複製，見 docs/RN.md）
 */
export default ({ config, projectRoot }: ConfigContext): ExpoConfig => {
  const googleServicesFile = findGoogleServices(projectRoot);
  return {
    ...config,
    name: native.appName,
    slug: "paipai",
    version: native.versionName,
    scheme: native.appId,
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    backgroundColor: native.backgroundColor,
    // iOS 的系統文字（App 名稱、相機／相簿權限說明）依手機語言顯示；App 內文字見 src/i18n
    locales: {
      "zh-Hant": "./locales/ios/zh-Hant.json",
      en: "./locales/ios/en.json",
    },
    ios: {
      bundleIdentifier: native.appId,
      supportsTablet: false,
      infoPlist: {
        CFBundleDevelopmentRegion: "zh_TW",
        CFBundleAllowMixedLocalizations: true,
      },
    },
    // 網頁版（app-web 分支，docs/APP-WEB.md）：同一套程式用 react-native-web 打包成單頁 PWA；
    // HTML 樣板在 public/index.html（viewport、PWA、iPhone 安全區），public/ 其他檔案（manifest、圖示）原樣複製
    web: {
      bundler: "metro",
      output: "single",
      name: "拍拍 Paipai",
      shortName: "拍拍",
      themeColor: native.backgroundColor,
      backgroundColor: native.backgroundColor,
    },
    android: {
      package: native.appId,
      versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-foreground.png",
        backgroundImage: "./assets/adaptive-background.png",
        monochromeImage: "./assets/adaptive-monochrome.png",
      },
      // 預測返回（enableOnBackInvokedCallback）關掉：打開時 Android 13+ 的返回鍵不會進到 Activity.onBackPressed，
      // RN 的 BackHandler／react-navigation 收不到 → 系統預設把整個 App 丟到背景（E2E 實測：關鍵盤、離開建房／加入 modal 都會跳回桌面）。
      // 關掉後返回鍵照原生順序：鍵盤 → 面板（Modal onRequestClose）→ 畫面自己的 BackHandler（精靈上一步）→ 導覽 pop → 根分頁才離開。
      predictiveBackGestureEnabled: false,
      ...(googleServicesFile ? { googleServicesFile } : {}),
      // 邀請連結 https://<網頁>/join?code=… 用 App 打開（app.paipai.social://join?code=… 由 scheme 處理）。
      // 沒有 autoVerify（網站還沒放 assetlinks.json）：第一次會問要用 App 還是瀏覽器開。
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true, // public/.well-known/assetlinks.json（簽章指紋要跟打包用的金鑰一致）
          category: ["BROWSABLE", "DEFAULT"],
          data: [{ scheme: "https", host: new URL(native.serverUrl).host, pathPrefix: "/join" }],
        },
      ],
      // POST_NOTIFICATIONS（Android 13+ 推播權限）由 expo-notifications 函式庫的 manifest 合併進來
      permissions: ["android.permission.CAMERA", "android.permission.VIBRATE"],
      // 選照片走系統的照片挑選器（Android 13+ 內建；舊版由 Google Play 服務補上），不需要「儲存裝置」權限：
      // expo-image-picker 的 manifest 會帶 READ/WRITE_EXTERNAL_STORAGE（maxSdk 32），這裡擋掉，設定頁就不會出現一個被拒的「儲存裝置」。
      blockedPermissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
      ],
    },
    plugins: [
      "expo-router",
      // Android 14+ 系統抽樣的 GWP-ASan 和 Hermes 的獨立堆疊不合，偶發冷開機當機（plugins/gwp-asan-off.js）
      "./plugins/gwp-asan-off.js",
      [
        "expo-notifications",
        {
          // Android 狀態列小圖示（白色海豹剪影）與強調色；預設頻道＝互動（頻道在 App 啟動時建立：src/lib/push.ts）
          icon: "./assets/notification-icon.png",
          color: "#1f95f2",
          defaultChannel: "social",
          // iOS aps-environment：開發版 development；送審／TestFlight 的建置設 IOS_APS_ENVIRONMENT=production
          mode: process.env.IOS_APS_ENVIRONMENT === "production" ? "production" : "development",
        },
      ],
      "expo-web-browser",
      "expo-image",
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 150,
          resizeMode: "contain",
          backgroundColor: native.splashBackgroundColor,
          dark: { image: "./assets/splash-icon.png", backgroundColor: native.splashBackgroundColorDark },
        },
      ],
      // 多語系（src/i18n）：iOS 宣告支援的語言；Android 改系統語言時不重建 Activity（回到前景時 App 自己換）
      [
        "expo-localization",
        {
          supportedLocales: { ios: ["zh-Hant", "en"], android: ["zh-Hant", "en"] },
          allowDynamicLocaleChangesAndroid: true,
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission: "拍拍需要使用相機，讓你拍下今天的行動。",
          recordAudioAndroid: false,
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "拍拍需要讀取相簿，讓你選一張照片分享給夥伴。",
          // 注意：這裡不能寫 cameraPermission: false——外掛會把 android.permission.CAMERA 加進「封鎖清單」
          // （tools:node="remove"），連 expo-camera 宣告的相機權限一起被拿掉：App 永遠問不到、系統設定裡也沒有相機（實機回報）。
          // 拍照用的是 expo-camera，這段文字只給 iOS 的 NSCameraUsageDescription 用（和 expo-camera 的一致）。
          cameraPermission: "拍拍需要使用相機，讓你拍下今天的行動。",
          microphonePermission: false,
        },
      ],
      // 桌面小工具（M3）
      ...widgetPlugins(),
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      // 執行時讀得到的設定（EXPO_PUBLIC_* 也會在打包時內嵌）
      appId: native.appId,
      // 還沒搬進 App 的頁面先開網頁版（src/lib/web.ts）
      webUrl: native.serverUrl,
      // 這次建置有沒有 google-services.json（沒有＝Android 推播關閉，設定頁顯示「這個版本還沒開推播」）
      androidPush: Boolean(googleServicesFile),
    },
  };
};
