import type { ConfigContext, ExpoConfig } from "expo/config";
// App 名稱、appId、版本、背景色：和 Capacitor 版共用 repo 根目錄的 native.config.json（只改一個地方）
import native from "../native.config.json";

/**
 * 拍拍 原生 App（Expo）設定。
 * - appId／scheme＝app.paipai.social：Google 登入回 App 的網址 app.paipai.social://auth/callback
 *   （Supabase → Authentication → Redirect URLs 已經有這一條，和 Capacitor 版相同）
 * - 圖示來源：mobile/assets（由 repo 根目錄 resources/ 複製，見 docs/RN.md）
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: native.appName,
  slug: "paipai",
  version: native.versionName,
  scheme: native.appId,
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  backgroundColor: native.backgroundColor,
  ios: {
    bundleIdentifier: native.appId,
    supportsTablet: false,
    infoPlist: {
      CFBundleDevelopmentRegion: "zh_TW",
      CFBundleAllowMixedLocalizations: true,
    },
  },
  android: {
    package: native.appId,
    versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-foreground.png",
      backgroundImage: "./assets/adaptive-background.png",
      monochromeImage: "./assets/adaptive-monochrome.png",
    },
    predictiveBackGestureEnabled: true,
    // 邀請連結 https://<網頁>/join?code=… 用 App 打開（app.paipai.social://join?code=… 由 scheme 處理）。
    // 沒有 autoVerify（網站還沒放 assetlinks.json）：第一次會問要用 App 還是瀏覽器開。
    intentFilters: [
      {
        action: "VIEW",
        category: ["BROWSABLE", "DEFAULT"],
        data: [{ scheme: "https", host: new URL(native.serverUrl).host, pathPrefix: "/join" }],
      },
    ],
    permissions: ["android.permission.CAMERA", "android.permission.VIBRATE"],
    blockedPermissions: ["android.permission.RECORD_AUDIO"],
  },
  plugins: [
    "expo-router",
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
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    // 執行時讀得到的設定（EXPO_PUBLIC_* 也會在打包時內嵌）
    appId: native.appId,
    // 還沒搬進 App 的頁面先開網頁版（src/lib/web.ts）
    webUrl: native.serverUrl,
  },
});
