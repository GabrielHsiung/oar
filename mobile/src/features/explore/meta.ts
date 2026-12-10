/**
 * 探索頁的小工具（和網頁 src/components/explore/meta.ts 同一套規則）：
 * 我跟房間的關係、期間／倒數文字、搜尋、篩選。
 */
import { daysLeft, daysUntilStart, formatDateShort, journeyDay } from "@paipai/core/dates";
import { formatNumber, unitLabel } from "@paipai/core/format";
import type { GoalType, PublicRoom } from "@paipai/core/types";
import { localized, tr } from "@/i18n";

/** 我跟公開房間的關係（滿員只在還沒加入時才算） */
export type ExploreStatus = "member" | "pending" | "rejected" | "full" | "open";

export function exploreStatus(r: PublicRoom): ExploreStatus {
  if (r.myStatus === "member" || r.myStatus === "approved") return "member";
  if (r.myStatus === "pending") return "pending";
  if (r.memberCount >= r.memberLimit) return "full";
  if (r.myStatus === "rejected") return "rejected";
  return "open";
}

export const STATUS_STICKER: Record<Exclude<ExploreStatus, "open">, { label: string; tone: "leaf" | "sun" | "coral" | "sand" }> = localized(() => ({
  member: { label: tr("explore.joined"), tone: "leaf" },
  pending: { label: tr("explore.requested"), tone: "sun" },
  rejected: { label: tr("explore.canRequestAgain"), tone: "coral" },
  full: { label: tr("explore.full"), tone: "sand" },
}));

export const GOAL_TYPE_INFO: Record<GoalType, { label: string; emoji: string }> = localized(() => ({
  time: { label: tr("common.timer"), emoji: "⏱️" },
  count: { label: tr("explore.count"), emoji: "🔁" },
  quantity: { label: tr("common.amount"), emoji: "📦" },
  pages: { label: tr("explore.reading"), emoji: "📖" },
  distance: { label: tr("explore.distance"), emoji: "🏃" },
  checklist: { label: tr("explore.milestones"), emoji: "✅" },
}));

/** 期間文字：「12/1 – 12/30」或「12/1 起・不設期限」 */
export function periodText(r: Pick<PublicRoom, "startDate" | "endDate">): string {
  return r.endDate ? `${formatDateShort(r.startDate)} – ${formatDateShort(r.endDate)}` : tr("explore.fromNoEndDate", { dateShort: formatDateShort(r.startDate) });
}

/** 倒數文字：N 天後出發／剩 N 天／最後一天／第 N 天 */
export function countdownText(r: Pick<PublicRoom, "startDate" | "endDate">): string {
  const wait = daysUntilStart(r.startDate);
  if (wait > 0) return tr("explore.setsOffInDays", { wait });
  const left = daysLeft(r.endDate);
  if (left === null) return tr("explore.day", { journeyDay: journeyDay(r.startDate, null) });
  return left <= 1 ? tr("explore.lastDay") : tr("explore.daysLeft", { left });
}

/** 目標的一句話 */
export function goalText(r: PublicRoom): string {
  if (r.goalMode === "none") return tr("explore.everyoneAtTheirOwnPace");
  if (r.goalMode === "individual") return tr("explore.everyoneSetsTheirOwnDaily", { label: GOAL_TYPE_INFO[r.goalType].label });
  if (r.goalType === "checklist") return tr("explore.milestonesTogether", { number: formatNumber(r.goalTarget) });
  if (r.goalMode === "per_member") return tr("explore.each", { number: formatNumber(r.goalTarget), goalUnit: unitLabel(r.goalUnit, r.goalTarget) });
  return tr("explore.together", { number: formatNumber(r.goalTarget), goalUnit: unitLabel(r.goalUnit, r.goalTarget) });
}

/** 搜尋：名稱、說明、使命、初衷、房主 */
export function matchesQuery(r: PublicRoom, q: string): boolean {
  const k = q.trim().toLowerCase();
  if (!k) return true;
  return [r.name, r.description, r.mission, r.motivation, r.ownerName].some((x) => (x ?? "").toLowerCase().includes(k));
}

export type ExploreFilter = "all" | "open" | "soon" | `type:${GoalType}`;

export function matchesFilter(r: PublicRoom, f: ExploreFilter): boolean {
  if (f === "all") return true;
  if (f === "open") {
    const s = exploreStatus(r);
    return s === "open" || s === "rejected";
  }
  if (f === "soon") return daysUntilStart(r.startDate) > 0;
  return r.goalType === f.slice(5);
}

/** 篩選膠囊：固定的三個＋清單裡真的有的目標類型（沒有的不顯示，不會點了變空） */
export function filtersFor(rooms: PublicRoom[]): { key: ExploreFilter; label: string }[] {
  const out: { key: ExploreFilter; label: string }[] = [
    { key: "all", label: tr("explore.all") },
    { key: "open", label: tr("explore.hasSpots") },
  ];
  if (rooms.some((r) => daysUntilStart(r.startDate) > 0)) out.push({ key: "soon", label: tr("explore.startingSoon") });
  const types = new Set(rooms.map((r) => r.goalType));
  for (const t of Object.keys(GOAL_TYPE_INFO) as GoalType[])
    if (types.has(t)) out.push({ key: `type:${t}`, label: `${GOAL_TYPE_INFO[t].emoji} ${GOAL_TYPE_INFO[t].label}` });
  return out;
}
