import { formatRelative } from "@paipai/core/dates";
import { formatFullDate, formatTimeOfDay } from "@/i18n/format";
import { getLocale } from "@/i18n";


/**
 * 貼文時間：一天內「3 小時前」；昨天「昨天 下午 1:21」；今年「12/26 下午 1:21」；更早「2025/12/26」。
 * （以前超過一天只寫「下午 1:21」，看不出是哪一天）
 */
export function postTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (now.getTime() - d.getTime() < 12 * 3600_000) return formatRelative(iso, now);
  const dayKey = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const time = formatTimeOfDay(iso);
  const en = getLocale() !== "zh-Hant";
  if (dayKey(d) === dayKey(now)) return en ? `Today ${time}` : `今天 ${time}`;
  if (dayKey(d) === dayKey(y)) return en ? `Yesterday ${time}` : `昨天 ${time}`;
  if (d.getFullYear() === now.getFullYear()) {
    const md = en ? d.toLocaleDateString("en", { month: "short", day: "numeric" }) : `${d.getMonth() + 1}/${d.getDate()}`;
    return `${md} ${time}`;
  }
  return formatFullDate(iso);
}
