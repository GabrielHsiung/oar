// Metro 設定：讓 App 可以 import repo 根目錄的 packages/core（共用純邏輯）。
// mobile 是獨立的 npm 專案（自己的 node_modules，React 版本與網頁 Next.js 不同），
// 所以 core 裡 import 的套件（例如 @supabase/supabase-js 的型別）一律從 mobile/node_modules 解析。
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const coreRoot = path.resolve(projectRoot, "../packages/core");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...(config.watchFolders ?? []), coreRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];
// 找不到時先找 mobile/node_modules（例如 core 檔案所在的目錄往上找不到時）
// core 只有相對路徑與 import type，不會在執行時抓到根目錄（網頁版）的 node_modules。
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules ?? {}),
  "@paipai/core": path.resolve(coreRoot, "src"),
};

module.exports = config;
