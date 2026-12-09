import NetInfo from "@react-native-community/netinfo";
import { AppState, type AppStateStatus } from "react-native";

/**
 * 網路與前景狀態（給同步引擎）：
 * - online：NetInfo 的 isConnected（只看「有沒有連上網路」，不看 isInternetReachable：
 *   那個要另外 ping 一個網址，誤判成 false 時佇列會一直卡住；真的連不上時請求會失敗、照樣退避重試）。
 *   還沒收到第一次回報前當作有網路。
 * - foreground：AppState === "active"。
 */
let online = true;
let foreground = AppState.currentState === "active" || AppState.currentState == null;

const netListeners = new Set<(online: boolean) => void>();
const fgListeners = new Set<(active: boolean) => void>();

NetInfo.addEventListener((s) => {
  const next = s.isConnected !== false;
  if (next === online) return;
  online = next;
  netListeners.forEach((l) => l(next));
});

AppState.addEventListener("change", (s: AppStateStatus) => {
  // inactive（iOS 下拉通知中心、切 App 的瞬間）不算背景
  if (s === "inactive") return;
  const next = s === "active";
  if (next === foreground) return;
  foreground = next;
  fgListeners.forEach((l) => l(next));
});

export const isOnline = () => online;
export const isForeground = () => foreground;

export function onOnlineChange(fn: (online: boolean) => void): () => void {
  netListeners.add(fn);
  return () => netListeners.delete(fn);
}

export function onForegroundChange(fn: (active: boolean) => void): () => void {
  fgListeners.add(fn);
  return () => fgListeners.delete(fn);
}
