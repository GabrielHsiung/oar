import { toDateKey, todayKey } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { checklistFor, getMyTasks, taskDayProgress } from "@/lib/selectors";
import type { DateKey, ID, PrototypeState } from "@/lib/types";

export interface SummaryItem {
  /** 唯一鍵 */
  key: string;
  /** Pill 主文字，例「每日讀經 22 分鐘」 */
  label: string;
  /** 當天紀錄裡的備註（合併） */
  notes: string[];
  /** 點一下加到心得的句子 */
  text: string;
}

/**
 * 今天做了哪些任務的簡短摘要（心得參考用，不強迫寫進去），含紀錄裡的備註。
 * 例：[{ label: "每日讀經 22 分鐘", notes: ["讀了詩篇 23"] }]
 */
export function todayTaskSummary(s: PrototypeState, roomId: ID, userId: ID, date: DateKey = todayKey()): SummaryItem[] {
  const out: SummaryItem[] = [];
  const push = (key: string, label: string, notes: string[] = []) =>
    out.push({ key, label, notes, text: notes.length ? `今天：${label}（${notes.join("；")}）。` : `今天：${label}。` });

  for (const task of getMyTasks(s, roomId, userId)) {
    if (task.trackingType === "checklist") {
      const n = checklistFor(s, task, userId).filter(
        (i) =>
          i.isCompleted &&
          i.completedAt &&
          toDateKey(new Date(i.completedAt)) === date &&
          (i.completedBy === userId || i.userId === userId),
      ).length;
      if (n > 0) push(task.id, `${task.title} 完成 ${n} 項`);
      continue;
    }
    const p = taskDayProgress(s, task, userId, date);
    const notes = p.records.map((r) => r.note.trim()).filter(Boolean);
    if (task.trackingType === "free") {
      if (p.records.length > 0) push(task.id, `${task.title} 已紀錄`, notes);
      continue;
    }
    if (p.value > 0) push(task.id, `${task.title} ${formatAmount(p.value, task.unit)}`, notes);
  }
  return out;
}
