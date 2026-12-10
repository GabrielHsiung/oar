/**
 * 桌面小工具（M3）的 Expo config plugins，app.config.ts 用 `...widgetPlugins()` 展開。
 *
 * Android（必須能用）：react-native-android-widget 的 config plugin
 *   → prebuild 時產生 AppWidgetProvider（android/app/src/main/java/app/paipai/social/widget/*.java）、
 *     <receiver>（AndroidManifest）、res/xml/widgetprovider_*.xml、預覽圖。小工具畫面是 JS（headless），
 *     見 src/features/widgets/android/。
 *
 * iOS（未測試：還沒有 Apple 帳號）：@bacons/apple-targets 把 targets/widget（SwiftUI WidgetKit）
 *   接成 Xcode target；主 App 與小工具共用 App Group `group.app.paipai.social`（UserDefaults）。
 *   - 這些 plugin 只有 iOS 的 mods，`expo prebuild --platform android` 完全不受影響（CI 照常出 APK）。
 *   - 沒有 Apple 帳號也能 prebuild iOS（只會警告缺 appleTeamId）；有帳號後設 `APPLE_TEAM_ID` 環境變數。
 *   - 要整個關掉 iOS 小工具：`PAIPAI_IOS_WIDGETS=0`。
 */
const APP_GROUP = "group.app.paipai.social";

/** Android 小工具（名稱要和 src/features/widgets/sync.ts 的 WIDGET_NAMES 一樣） */
const androidWidgets = {
  widgets: [
    {
      name: "PaipaiFriend",
      label: "朋友的瞬間",
      description: "朋友最新的一張照片，點一下看他的限時動態",
      // 2×2（可拉成 4×2）：minWidth/minHeight 用官方公式 70n−30
      minWidth: "110dp",
      minHeight: "110dp",
      targetCellWidth: 2,
      targetCellHeight: 2,
      maxResizeWidth: "420dp",
      maxResizeHeight: "260dp",
      resizeMode: "horizontal|vertical",
      previewImage: "./assets/widgets/friend-preview.png",
      // 30 分鐘（Android 允許的最短）：重畫「3 分鐘前」，資料舊了在背景重讀
      updatePeriodMillis: 1800000,
      widgetCategory: "home_screen|keyguard",
    },
    {
      name: "PaipaiToday",
      label: "今天",
      description: "連續天數、計時狀態，還沒拍就一鍵開相機",
      // 2×1（可拉成 4×1）
      minWidth: "110dp",
      minHeight: "40dp",
      targetCellWidth: 2,
      targetCellHeight: 1,
      maxResizeWidth: "420dp",
      maxResizeHeight: "120dp",
      resizeMode: "horizontal|vertical",
      previewImage: "./assets/widgets/today-preview.png",
      updatePeriodMillis: 1800000,
      widgetCategory: "home_screen|keyguard",
    },
  ],
};

/** 主 App 加上 App Group（小工具的 expo-target.config.js 讀同一個值） */
function withPaipaiAppGroup(config) {
  config.ios = config.ios || {};
  if (process.env.APPLE_TEAM_ID && !config.ios.appleTeamId) config.ios.appleTeamId = process.env.APPLE_TEAM_ID;
  const ent = { ...(config.ios.entitlements || {}) };
  const groups = new Set(ent["com.apple.security.application-groups"] || []);
  groups.add(APP_GROUP);
  ent["com.apple.security.application-groups"] = [...groups];
  config.ios.entitlements = ent;
  return config;
}

function widgetPlugins() {
  const plugins = [["react-native-android-widget", androidWidgets]];
  if (process.env.PAIPAI_IOS_WIDGETS !== "0") {
    plugins.push(withPaipaiAppGroup, ["@bacons/apple-targets", { root: "./targets", match: "*" }]);
  }
  return plugins;
}

module.exports = { widgetPlugins, APP_GROUP };
