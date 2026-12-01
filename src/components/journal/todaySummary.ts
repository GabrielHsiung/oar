import { toDateKey, todayKey } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { checklistFor, getRoomTasks, taskDayProgress } from "@/lib/selectors";
import type { DateKey, ID, PrototypeState } from "@/lib/types";

/**
 * 今天做了哪些任務的簡短摘要（日誌參考用，不強迫寫進去）。
 * 例：["每日讀經 22 分鐘", "讀完的章數 1 章"]
 */
export function todayTaskSummary(s: PrototypeState, roomId: ID, userId: ID, date: DateKey = todayKey()): string[] {
  const out: string[] = [];
  for (const task of getRoomTasks(s, roomId)) {
    if (task.trackingType === "checklist") {
      const n = checklistFor(s, task, userId).filter(
        (i) =>
          i.isCompleted &&
          i.completedAt &&
          toDateKey(new Date(i.completedAt)) === date &&
          (i.completedBy === userId || i.userId === userId),
      ).length;
      if (n > 0) out.push(`${task.title} 完成 ${n} 項`);
      continue;
    }
    const p = taskDayProgress(s, task, userId, date);
    if (task.trackingType === "free") {
      if (p.records.length > 0) out.push(`${task.title} 已紀錄`);
      continue;
    }
    if (p.value > 0) out.push(`${task.title} ${formatAmount(p.value, task.unit)}`);
  }
  return out;
}
