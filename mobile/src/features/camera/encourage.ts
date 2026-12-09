import { todayKey } from "@paipai/core/dates";
import { pickEncouragement, type EncourageContext } from "@paipai/core/encourage";

/** 每日一句的純文字版（慶祝層用）；偏好關掉時回傳空字串。畫面上的一行請用 @/ui/EncourageLine */
export function encourageText(ctx: EncourageContext, userId: string, salt: string, enabled: boolean): string {
  if (!enabled) return "";
  return pickEncouragement(ctx, todayKey(), userId, salt).text;
}
