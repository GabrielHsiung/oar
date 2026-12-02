import { formatAmount } from "@/lib/format";
import { getTask, visibleJournal } from "@/lib/selectors";
import type { DateKey, ID, ISOTime, JournalEntry, PrototypeState, Task, TaskRecord } from "@/lib/types";

/**
 * 日誌時間軸：同一天有兩種內容
 * - 心得（JournalEntry）：特地寫的
 * - 行動紀錄（TaskRecord 有備註或照片）：完成任務時留下的，自動出現在當天，不用寫兩次
 */
export type TimelineItem =
  | { kind: "journal"; id: ID; date: DateKey; at: ISOTime; userId: ID; entry: JournalEntry }
  | { kind: "record"; id: ID; date: DateKey; at: ISOTime; userId: ID; record: TaskRecord; task: Task };

export type JournalView = "room" | "mine" | "photos";

export interface TimelineDay {
  date: DateKey;
  items: TimelineItem[];
}

/** 一筆紀錄是否值得出現在日誌（有備註或照片） */
export const hasStory = (r: TaskRecord) => r.note.trim().length > 0 || !!r.photo;

/** 房間裡有備註或照片的行動紀錄（紀錄本來就是房間成員都看得到） */
export function storyRecords(s: PrototypeState, roomId: ID): { record: TaskRecord; task: Task }[] {
  const out: { record: TaskRecord; task: Task }[] = [];
  for (const record of s.records) {
    if (record.roomId !== roomId || !hasStory(record)) continue;
    const task = getTask(s, record.taskId);
    if (task) out.push({ record, task });
  }
  return out;
}

/** 依分頁組出時間軸項目（新的在前） */
export function timelineItems(s: PrototypeState, roomId: ID, view: JournalView): TimelineItem[] {
  const me = s.currentUserId;
  // visibleJournal 已排除別人的私人心得
  const entries = visibleJournal(s, roomId).filter(
    (j) => (view === "mine" ? j.userId === me : j.visibility === "room") && (view !== "photos" || !!j.photo),
  );
  const records = storyRecords(s, roomId).filter(({ record }) =>
    view === "mine" ? record.userId === me : view === "photos" ? !!record.photo : true,
  );

  const items: TimelineItem[] = [
    ...entries.map((entry): TimelineItem => ({ kind: "journal", id: entry.id, date: entry.entryDate, at: entry.createdAt, userId: entry.userId, entry })),
    ...records.map(({ record, task }): TimelineItem => ({ kind: "record", id: record.id, date: record.recordDate, at: record.createdAt, userId: record.userId, record, task })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
}

/** 時間軸項目的照片（心得或行動紀錄） */
export function itemPhoto(it: TimelineItem): string | null {
  return it.kind === "journal" ? it.entry.photo : it.record.photo;
}

/** 依日期分組（新的日子在上） */
export function groupByDay(items: TimelineItem[]): TimelineDay[] {
  const map = new Map<DateKey, TimelineItem[]>();
  for (const it of items) map.set(it.date, [...(map.get(it.date) ?? []), it]);
  return [...map.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, list]) => ({ date, items: list }));
}

/** 紀錄的數值文字：「22 分鐘」「3 章」；自由紀錄沒有數值 */
export function recordAmount(record: TaskRecord, task: Task): string | null {
  if (task.trackingType === "free" || task.trackingType === "checklist" || record.value <= 0) return null;
  return formatAmount(record.value, task.unit);
}

/** 某人某天、這個房間裡有照片的紀錄（寫心得時參考） */
export function dayPhotos(s: PrototypeState, roomId: ID, userId: ID, date: DateKey): { record: TaskRecord; task: Task }[] {
  return storyRecords(s, roomId)
    .filter(({ record }) => record.userId === userId && record.recordDate === date && !!record.photo)
    .sort((a, b) => a.record.createdAt.localeCompare(b.record.createdAt));
}
