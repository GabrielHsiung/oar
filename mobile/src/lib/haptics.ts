import * as Haptics from "expo-haptics";
import { storage } from "./storage";

/**
 * 震動回饋（和網頁版 src/lib/haptics.ts 同一組名稱）。
 * 失敗（模擬器、使用者關掉震動）一律安靜忽略。
 * 設定 › 觸感回饋 可以整個關掉（MMKV `oar:haptics` = "off"；預設開）。
 */
export const HAPTICS_KEY = "oar:haptics";
let enabled = storage.getString(HAPTICS_KEY) !== "off";

/** 觸感開關（設定頁用；即時生效） */
export function setHapticsEnabled(on: boolean) {
  enabled = on;
  try {
    storage.set(HAPTICS_KEY, on ? "on" : "off");
  } catch {
    /* 存不了不影響使用 */
  }
}
export const hapticsEnabled = () => enabled;

const safe = (fn: () => Promise<void>) => {
  if (!enabled) return;
  void fn().catch(() => undefined);
};

export const haptics = {
  /** 一般按鈕、切換分頁 */
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** 主要動作（快門、送出） */
  medium: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  /** 選擇改變（滑動選項） */
  select: () => safe(() => Haptics.selectionAsync()),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
