import * as Haptics from "expo-haptics";

/**
 * 震動回饋（和網頁版 src/lib/haptics.ts 同一組名稱）。
 * 失敗（模擬器、使用者關掉震動）一律安靜忽略。
 */
const safe = (p: Promise<void>) => void p.catch(() => undefined);

export const haptics = {
  /** 一般按鈕、切換分頁 */
  light: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** 主要動作（快門、送出） */
  medium: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  /** 選擇改變（滑動選項） */
  select: () => safe(Haptics.selectionAsync()),
  success: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
