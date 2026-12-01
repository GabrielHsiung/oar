/**
 * 旅程成果頁的計算（C-5、PRD §11）。只組合 selectors，不改 selectors。
 */
import { journeyDay, journeyLength, toDateKey } from "@/lib/dates";
import {
  dailySeries,
  getRoom,
  getRoomMembers,
  getRoomTasks,
  memberContribution,
  roomProgress,
  visibleJournal,
  type MemberWithProfile,
  type RoomProgress,
} from "@/lib/selectors";
import type { ActivityLog, ChecklistItem, JournalEntry, PrototypeState, Room } from "@/lib/types";

export interface MemberResult {
  member: MemberWithProfile;
  /** 對共同進度的貢獻量（checklist 型為完成的里程碑數） */
  contributed: number;
  /** 有行動紀錄的天數 */
  activeDays: number;
}

export interface JourneySummary {
  room: Room;
  progress: RoomProgress;
  totalDays: number;
  /** 進行中：目前第幾天；已結束：總天數 */
  elapsedDays: number;
  members: MemberResult[];
  /** 房間共同里程碑中已完成的項目 */
  completedMilestones: (ChecklistItem & { taskTitle: string })[];
  /** 我看得到的心得數（自己的全部＋別人的房間共享） */
  journalCount: number;
  /** 房間共享心得，依日期由舊到新 */
  sharedJournal: JournalEntry[];
  /** 里程碑與結束等重要紀錄，由舊到新 */
  highlights: ActivityLog[];
}

export function journeySummary(s: PrototypeState, roomId: string): JourneySummary | undefined {
  const room = getRoom(s, roomId);
  if (!room) return undefined;
  const tasks = getRoomTasks(s, roomId);
  const recordTasks = tasks.filter((t) => t.trackingType !== "checklist");
  const checklistTasks = tasks.filter((t) => t.trackingType === "checklist");

  const members: MemberResult[] = getRoomMembers(s, roomId).map((member) => {
    const days = new Set<string>();
    for (const task of recordTasks) {
      for (const p of dailySeries(s, task, member.userId, room)) if (p.value > 0) days.add(p.date);
    }
    // Checklist 沒有 TaskRecord，用勾選完成的日期補上
    const ids = new Set(checklistTasks.map((t) => t.id));
    for (const c of s.checklistItems) {
      if (ids.has(c.taskId) && c.completedBy === member.userId && c.completedAt) {
        const d = toDateKey(new Date(c.completedAt));
        if (d >= room.startDate && d <= room.endDate) days.add(d);
      }
    }
    return { member, contributed: memberContribution(s, roomId, member.userId), activeDays: days.size };
  });

  const completedMilestones = checklistTasks.flatMap((t) =>
    s.checklistItems
      .filter((c) => c.taskId === t.id && c.userId === null && c.isCompleted)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ ...c, taskTitle: t.title })),
  );

  const journal = visibleJournal(s, roomId);
  const sharedJournal = journal
    .filter((j) => j.visibility === "room")
    .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.createdAt.localeCompare(b.createdAt));

  const highlights = s.activities
    .filter((a) => a.roomId === roomId && (a.activityType === "milestone" || a.activityType === "journey_ended"))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const totalDays = journeyLength(room.startDate, room.endDate);
  return {
    room,
    progress: roomProgress(s, roomId),
    totalDays,
    elapsedDays: room.status === "ended" ? totalDays : journeyDay(room.startDate, room.endDate),
    members,
    completedMilestones,
    journalCount: journal.length,
    sharedJournal,
    highlights,
  };
}

/** 挑幾則共享心得：第一則、最後一則，中間平均取 */
export function pickJournal(entries: JournalEntry[], n = 3): JournalEntry[] {
  if (entries.length <= n) return entries;
  const out: JournalEntry[] = [];
  for (let i = 0; i < n; i++) out.push(entries[Math.round((i * (entries.length - 1)) / (n - 1))]);
  return out;
}
