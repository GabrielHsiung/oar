import type { CapacitorConfig } from "@capacitor/cli";
import native from "./native.config.json";

/**
 * Capacitor 原生殼設定（Android／iOS）。
 *
 * 做法：遠端網址殼（remote URL shell）。App 直接載入部署在 Vercel 的網站，
 * 網站更新後 App 不用重新上架；webDir（native-shell/）只是沒網路時的備援頁。
 *
 * 名稱、appId、網址都在 native.config.json，這裡不要寫死。
 * 本機測試其他網址：CAP_SERVER_URL=http://192.168.1.10:3000 npx cap sync
 */
const serverUrl = (process.env.CAP_SERVER_URL || native.serverUrl).replace(/\/$/, "");
const serverHost = new URL(serverUrl).hostname;
const isHttp = serverUrl.startsWith("http://");

const config: CapacitorConfig = {
  appId: native.appId,
  appName: native.appName,
  webDir: "native-shell",
  backgroundColor: native.backgroundColor,
  server: {
    url: `${serverUrl}${native.startPath}`,
    // 只有本機開發用 http:// 時才允許明文
    cleartext: isHttp,
    // 只有自己的網域留在 App 內；其他網址會交給系統瀏覽器開啟。
    // Google 登入：Google 禁止在內嵌 WebView 登入，所以用 @capacitor/browser 開系統瀏覽器，
    // 完成後經由自訂 scheme `<appId>://auth/callback` 回到 App（docs/NATIVE.md 第 5 節）。
    // Supabase 的 API 呼叫是 fetch，不受這個限制。
    allowNavigation: [serverHost],
    errorPath: "index.html",
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "never",
    limitsNavigationsToAppBoundDomains: false,
    allowsLinkPreview: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: native.splashBackgroundColor,
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
    },
    // Capacitor 8 內建的系統列處理：網站已用 viewport-fit=cover + env(safe-area-inset-*)
    SystemBars: {
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
      style: "LIGHT",
    },
  },
};

export default config;
