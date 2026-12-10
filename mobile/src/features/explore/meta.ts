/**
 * 探索頁的小工具（和網頁 src/components/explore/meta.ts 同一套規則）：
 * 我跟房間的關係、期間／倒數文字、搜尋、篩選。
 */
import { daysLeft, daysUntilStart, formatDateShort, journeyDay } from "@paipai/core/dates";
import { formatNumber } from "@paipai/core/format";
import type { GoalType, PublicRoom } from "@paipai/core/types";

/** 我跟公開房間的關係（滿員只在還沒加入時才算） */
export type ExploreStatus = "member" | "pending" | "rejected" | "full" | "open";

export function exploreStatus(r: PublicRoom): ExploreStatus {
  if (r.myStatus === "member" || r.myStatus === "approved") return "member";
  if (r.myStatus === "pending") return "pending";
  if (r.memberCount >= r.memberLimit) return "full";
  if (r.myStatus === "rejected") return "rejected";
  return "open";
}

export const STATUS_STICKER: Record<Exclude<ExploreStatus, "open">, { label: string; tone: "leaf" | "sun" | "coral" | "sand" }> = {
  member: { label: "已加入", tone: "leaf" },
  pending: { label: "申請中", tone: "sun" },
  rejected: { label: "可再申請", tone: "coral" },
  full: { label: "已滿員", tone: "sand" },
};

export const GOAL_TYPE_INFO: Record<GoalType, { label: string; emoji: string }> = {
  time: { label: "計時", emoji: "⏱️" },
  count: { label: "次數", emoji: "🔁" },
  quantity: { label: "數量", emoji: "📦" },
  pages: { label: "讀書", emoji: "📖" },
  distance: { label: "距離", emoji: "🏃" },
  checklist: { label: "里程碑", emoji: "✅" },
};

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

/** 目標的一句話 */
export function goalText(r: PublicRoom): string {
  if (r.goalMode === "none") return "各自前進，不設共同目標";
  if (r.goalMode === "individual") return `各自設定每天的${GOAL_TYPE_INFO[r.goalType].label}目標`;
  if (r.goalType === "checklist") return `一起完成 ${formatNumber(r.goalTarget)} 個里程碑`;
  if (r.goalMode === "per_member") return `每人 ${formatNumber(r.goalTarget)} ${r.goalUnit}`;
  return `一起累積 ${formatNumber(r.goalTarget)} ${r.goalUnit}`;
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
    { key: "all", label: "全部" },
    { key: "open", label: "有空位" },
  ];
  if (rooms.some((r) => daysUntilStart(r.startDate) > 0)) out.push({ key: "soon", label: "快要出發" });
  const types = new Set(rooms.map((r) => r.goalType));
  for (const t of Object.keys(GOAL_TYPE_INFO) as GoalType[])
    if (types.has(t)) out.push({ key: `type:${t}`, label: `${GOAL_TYPE_INFO[t].emoji} ${GOAL_TYPE_INFO[t].label}` });
  return out;
}
