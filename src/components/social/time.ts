import { formatClock, formatRelative } from "@/lib/dates";

/** 貼文／留言時間：一天內用「3 小時前」，更早用時鐘（日期已在分組標題） */
export function postTime(iso: string, now: Date = new Date()): string {
  return now.getTime() - new Date(iso).getTime() < 24 * 3600_000 ? formatRelative(iso, now) : formatClock(iso);
}
