import { formatRelative } from "@paipai/core/dates";
import { formatTimeOfDay } from "@/i18n/format";

/** 貼文／留言時間：一天內用「3 分鐘前」，更早用「下午 3:05」（和網頁 social/time.ts 一樣） */
export function postTime(iso: string, now: Date = new Date()): string {
  return now.getTime() - new Date(iso).getTime() < 24 * 3600_000 ? formatRelative(iso, now) : formatTimeOfDay(iso);
}
