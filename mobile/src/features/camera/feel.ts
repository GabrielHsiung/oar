import * as Haptics from "expo-haptics";
import { haptics } from "@/lib/haptics";

/**
 * 相機頁專用的觸感組合（docs/RN-UX.md §3.2）；單一觸感一律走 @/lib/haptics。
 * 失敗（模擬器、關掉震動）安靜忽略。
 */
const safe = (p: Promise<void>) => void p.catch(() => undefined);

export const feel = {
  /** 出發成功：「咚、噠」像按下碼錶（Rigid，200ms 後 Light） */
  depart: () => {
    safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid));
    setTimeout(() => haptics.light(), 200);
  },
  /** 抵達／打卡完成 */
  success: () => haptics.success(),
  /** 快門 */
  shutter: () => haptics.medium(),
  select: () => haptics.select(),
  light: () => haptics.light(),
  /** 錯誤（送不出、權限被拒）：Warning，不用 Error（太兇） */
  warning: () => haptics.warning(),
};
