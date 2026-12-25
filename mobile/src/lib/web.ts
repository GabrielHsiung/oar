import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { palette } from "@/theme";

/**
 * 網頁版網址（和 Capacitor 版同一個）。
 * App 網頁版（docs/APP-WEB.md）用自己的網址：邀請連結 {網站}/join?code=… 讓朋友直接打開同一個網頁 App。
 */
export const WEB_URL: string =
  Platform.OS === "web" && typeof window !== "undefined"
    ? window.location.origin
    : ((Constants.expoConfig?.extra?.webUrl as string | undefined) ?? "https://oar-hazel.vercel.app");

/**
 * 還沒搬進 App 的頁面（房間、建房、加入、設定…）：M0 先用 App 內瀏覽器開網頁版。
 * M2 追平網頁版後就不需要了。
 */
export function openWeb(path: string) {
  void WebBrowser.openBrowserAsync(`${WEB_URL}${path}`, {
    toolbarColor: palette.mist,
    controlsColor: palette.sea600,
    enableBarCollapsing: true,
    showTitle: true,
  }).catch(() => undefined);
}
