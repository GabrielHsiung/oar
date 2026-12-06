#!/usr/bin/env node
/**
 * 把 native.config.json（App 名稱／appId／版本）套用到 iOS 專案。
 * Android 不需要：android/app/build.gradle 建置時直接讀 native.config.json。
 *
 * 用法：node scripts/native-config.mjs   （npm run native:sync 會自動先跑）
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(root, "native.config.json"), "utf8"));

for (const key of ["appId", "appName", "versionName"]) {
  if (!cfg[key] || typeof cfg[key] !== "string") throw new Error(`native.config.json 缺少 ${key}`);
}
if (!/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(cfg.appId)) {
  throw new Error(`appId 格式不對（要像 com.example.app，只能有英數與底線）：${cfg.appId}`);
}

const xmlEscape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function patch(file, fn) {
  const p = join(root, file);
  if (!existsSync(p)) {
    console.log(`略過（不存在）：${file}`);
    return;
  }
  const before = readFileSync(p, "utf8");
  const after = fn(before);
  if (after !== before) {
    writeFileSync(p, after);
    console.log(`已更新：${file}`);
  } else {
    console.log(`沒有變更：${file}`);
  }
}

// iOS：bundle id 與版本號在 project.pbxproj
patch("ios/App/App.xcodeproj/project.pbxproj", (s) =>
  s
    .replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${cfg.appId};`)
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${cfg.versionName};`),
);

// iOS：主畫面顯示的名稱
patch("ios/App/App/Info.plist", (s) =>
  s.replace(
    /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/,
    `$1${xmlEscape(cfg.appName)}$2`,
  ),
);

console.log(`native config：${cfg.appName}（${cfg.appId}）v${cfg.versionName}`);

// --assets：用 resources/ 的圖產生 Android／iOS 圖示與啟動畫面（顏色同樣取自 native.config.json）
if (process.argv.includes("--assets")) {
  const { execFileSync } = await import("node:child_process");
  const platforms = process.argv.includes("--android-only") ? ["--android"] : ["--android", "--ios"];
  execFileSync(
    "npx",
    [
      "capacitor-assets",
      "generate",
      ...platforms,
      "--iconBackgroundColor",
      cfg.iconBackgroundColor ?? cfg.backgroundColor,
      "--splashBackgroundColor",
      cfg.splashBackgroundColor ?? cfg.backgroundColor,
      "--splashBackgroundColorDark",
      cfg.splashBackgroundColorDark ?? "#0f2a44",
    ],
    { stdio: "inherit", cwd: root },
  );
}
