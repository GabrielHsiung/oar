/**
 * 旅程現在走到哪一段（旅程牆的小徽章、房間頂部橫幅、到期詢問面板共用）。
 * - ended：已結束（status = ended）
 * - due：結束日已經過了，但還沒有人按「結束旅程」（資料庫不會自己結束，要房主決定延長或結束）
 * - goal：共同目標已經達成，但這段旅程不是「達標自動結束」
 * - last：今天是最後一天
 * - ending：剩 2～7 天
 * - upcoming：還沒出發
 * - open：其他（沒有期限或還很久）
 */
import { daysLeft, daysUntilStart, diffDays, todayKey } from "@paipai/core/dates";
import { roomProgress } from "@paipai/core/selectors";
import type { PrototypeState, Room } from "@paipai/core/types";

export type JourneyPhase =
  | { kind: "ended" }
  | { kind: "due"; overdue: number }
  | { kind: "goal" }
  | { kind: "last" }
  | { kind: "ending"; left: number }
  | { kind: "upcoming"; in: number }
  | { kind: "open" };

export function journeyPhase(s: PrototypeState, room: Room, today = todayKey()): JourneyPhase {
  if (room.status !== "active") return { kind: "ended" };
  if (room.endDate && room.endDate < today) return { kind: "due", overdue: diffDays(room.endDate, today) };
  if (!room.endsOnGoal && room.goalMode !== "none" && roomProgress(s, room.id, today).finished) return { kind: "goal" };
  const notYet = daysUntilStart(room.startDate, today);
  if (notYet > 0) return { kind: "upcoming", in: notYet };
  const left = daysLeft(room.endDate, today);
  if (left === 1) return { kind: "last" };
  if (left !== null && left <= 7) return { kind: "ending", left };
  return { kind: "open" };
}

/** 需要房主做決定（延長或結束） */
export const needsDecision = (p: JourneyPhase) => p.kind === "due" || p.kind === "goal";
