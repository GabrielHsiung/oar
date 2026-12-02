import { BookOpen, ListTodo, Package, Repeat, Route, Timer, type LucideIcon } from "lucide-react";
import { daysLeft, daysUntilStart, formatDateShort, journeyDay } from "@/lib/dates";
import type { GoalType, PublicRoom } from "@/lib/types";

/** 目標類型的圖示（跟建立房間精靈一致） */
export const GOAL_TYPE_ICON: Record<GoalType, LucideIcon> = {
  time: Timer,
  count: Repeat,
  quantity: Package,
  pages: BookOpen,
  distance: Route,
  checklist: ListTodo,
};

/** 我跟公開房間的關係（滿員只在還沒加入時才算） */
export type ExploreStatus = "member" | "pending" | "rejected" | "full" | "open";

export function exploreStatus(r: PublicRoom): ExploreStatus {
  if (r.myStatus === "member" || r.myStatus === "approved") return "member";
  if (r.myStatus === "pending") return "pending";
  if (r.memberCount >= r.memberLimit) return "full";
  if (r.myStatus === "rejected") return "rejected";
  return "open";
}

/** 期間文字：「12/1 – 12/30」或「12/1 起・不設期限」 */
export function periodText(r: Pick<PublicRoom, "startDate" | "endDate">): string {
  return r.endDate ? `${formatDateShort(r.startDate)} – ${formatDateShort(r.endDate)}` : `${formatDateShort(r.startDate)} 起・不設期限`;
}

/** 倒數文字：N 天後出發／剩 N 天／最後一天／第 N 天 */
export function countdownText(r: Pick<PublicRoom, "startDate" | "endDate">): string {
  const wait = daysUntilStart(r.startDate);
  if (wait > 0) return `${wait} 天後出發`;
  const left = daysLeft(r.endDate);
  if (left === null) return `第 ${journeyDay(r.startDate, null)} 天`;
  return left <= 1 ? "最後一天" : `剩 ${left} 天`;
}

/** 搜尋：名稱、說明、使命、初衷、房主 */
export function matchesQuery(r: PublicRoom, q: string): boolean {
  const k = q.trim().toLowerCase();
  if (!k) return true;
  return [r.name, r.description, r.mission, r.motivation, r.ownerName].some((x) => x.toLowerCase().includes(k));
}
