import Constants from "expo-constants";
import { Platform } from "react-native";
import { configurePlatform } from "@paipai/core/platform";
import { kv } from "./storage";

/**
 * 把 App 的平台能力注入共用邏輯（@paipai/core）：版本、平台、同步儲存。
 * 在 app/_layout.tsx 最上面 import 一次即可（副作用模組）。
 */
configurePlatform({
  appVersion: Constants.expoConfig?.version ?? "0.1.0",
  platform: () => Platform.OS,
  storage: kv,
});
