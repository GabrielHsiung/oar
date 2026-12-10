/**
 * iOS 桌面小工具（WidgetKit，SwiftUI）。@bacons/apple-targets 在 `expo prebuild --platform ios` 時
 * 把這個資料夾接成 Xcode 的 widget extension target（見 plugins/widgets.js）。
 *
 * ⚠️ 未測試：還沒有 Apple Developer 帳號，沒有在 Xcode／實機建置過。
 * 資料：主 App 用 ExtensionStorage 寫進 App Group `group.app.paipai.social` 的 UserDefaults
 *   - `widget.data`：JSON（格式＝src/features/widgets/data.ts 的 WidgetData）
 *   - `widget.image`：朋友照片縮圖（JPEG base64）
 */
const { APP_GROUP } = require("../../plugins/widgets.js");

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: "widget",
  name: "PaipaiWidgets",
  displayName: "拍拍",
  bundleIdentifier: ".widgets",
  deploymentTarget: "17.0",
  icon: "../../assets/icon.png",
  frameworks: ["SwiftUI", "WidgetKit"],
  colors: {
    // 編輯小工具時按鈕的顏色、小工具底色（Info.plist 會引用）
    $accent: "#1f95f2",
    $widgetBackground: { light: "#fffdf8", dark: "#1c2a38" },
    // SwiftUI 裡用 Color("paper") 等等（值＝src/theme/tokens.ts）
    paper: { light: "#fffdf8", dark: "#1c2a38" },
    ink: { light: "#172331", dark: "#eef4fa" },
    inkMuted: { light: "#6a7789", dark: "#9fb0c2" },
    inkFaint: { light: "#b6c2cf", dark: "#5d6f82" },
    sea: { light: "#1f95f2", dark: "#4cb0fb" },
    seaSoft: { light: "#eef8ff", dark: "#12314d" },
    sun: { light: "#ffcc1a", dark: "#ffcc1a" },
    sunSoft: { light: "#fff6cc", dark: "#3a3110" },
    onSun: { light: "#8a6500", dark: "#ffcc1a" },
    leaf: { light: "#22b573", dark: "#8fe0b6" },
    leafSoft: { light: "#ecfbf3", dark: "#123526" },
    skyFrom: { light: "#d9efff", dark: "#12314d" },
    skyTo: { light: "#fff6cc", dark: "#13212f" },
  },
  entitlements: {
    "com.apple.security.application-groups": (config.ios && config.ios.entitlements && config.ios.entitlements["com.apple.security.application-groups"]) || [APP_GROUP],
  },
});
