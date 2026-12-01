/**
 * 「我的進度」頁專用的計算（不改 selectors，依 CONTRACT 放在自己的檔案）。
 */
import { todayKey } from "@/lib/dates";
import { checklistFor, getRoomTasks, mainTask, recordsFor } from "@/lib/selectors";
import type { DayPoint } from "@/lib/selectors";
import type { DateKey, ID, PrototypeState, Task } from "@/lib/types";

export const reached = (p: DayPoint) => (p.target > 0 ? p.value >= p.target : p.value > 0);

/** 畫每日長條的任務：主任務若是 checklist／free，就改用第一個時間或數量型任務 */
export function seriesTask(s: PrototypeState, roomId: ID): Task | undefined {
  const main = mainTask(s, roomId);
  if (main && (main.trackingType === "time" || main.trackingType === "quantity")) return main;
  return getRoomTasks(s, roomId).find((t) => t.trackingType === "time" || t.trackingType === "quantity");
}

export interface AchievedDays {
  achieved: number;
  /** 分母：已過的天數，不含休息日；今天還沒達標時不算今天 */
  counted: number;
  restDays: number;
}

export function achievedDays(points: DayPoint[], restDates: DateKey[], today: DateKey = todayKey()): AchievedDays {
  const rest = new Set(restDates);
  let achieved = 0;
  let counted = 0;
  let restDays = 0;
  for (const p of points) {
    const ok = reached(p);
    if (rest.has(p.date) && !ok) {
      restDays++;
      continue;
    }
    if (p.date === today && !ok) continue;
    counted++;
    if (ok) achieved++;
  }
  return { achieved, counted, restDays };
}

export interface WeekCompare {
  recentAvg: number;
  /** 前 7 天不足時為 null */
  prevAvg: number | null;
}

/** 最近 7 天（不含今天）與再前 7 天的每日平均 */
export function weekCompare(points: DayPoint[], today: DateKey = todayKey()): WeekCompare | null {
  const done = points.filter((p) => p.date < today);
  if (!done.length) return null;
  const recent = done.slice(-7);
  const prev = done.slice(-14, -7);
  const avg = (xs: DayPoint[]) => xs.reduce((a, p) => a + p.value, 0) / xs.length;
  return { recentAvg: avg(recent), prevAvg: prev.length === 7 ? avg(prev) : null };
}

export interface TaskTotal {
  task: Task;
  /** time／quantity：累積量；checklist：完成數 */
  value: number;
  /** checklist 才有：項目總數 */
  total?: number;
  /** checklist 是房間共同里程碑（value 是我親手完成的項數） */
  shared?: boolean;
}

/** 每個非 free 任務的個人累積 */
export function taskTotals(s: PrototypeState, roomId: ID, userId: ID): TaskTotal[] {
  return getRoomTasks(s, roomId)
    .filter((t) => t.trackingType !== "free")
    .map((task) => {
      if (task.trackingType === "checklist") {
        const items = checklistFor(s, task, userId);
        const shared = items.length > 0 && items.every((i) => i.userId === null);
        const value = shared
          ? items.filter((i) => i.isCompleted && i.completedBy === userId).length
          : items.filter((i) => i.isCompleted).length;
        return { task, value, total: items.length, shared };
      }
      const value = recordsFor(s, { roomId, taskId: task.id, userId }).reduce((a, r) => a + r.value, 0);
      return { task, value };
    });
}
