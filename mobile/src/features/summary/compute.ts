/**
 * 旅程成果的計算（網頁 src/components/summary/compute.ts 的原生版，只組合 @paipai/core selectors）。
 * 多了 highlightPhotos：挑最有代表性的幾張照片做拼貼（大家回應最多的＋第一張＋最後一張，依時間排）。
 */
import { formatDateFull, journeyDay, journeyLength, toDateKey } from "@paipai/core/dates";
import { formatAmount, formatPercent } from "@paipai/core/format";
import {
  commentsOf,
  dailySeries,
  getRoom,
  getRoomMembers,
  getRoomTasks,
  memberContribution,
  reactionsOf,
  roomProgress,
  snapFeed,
  visibleJournal,
  type FeedPost,
  type MemberWithProfile,
  type RoomProgress,
} from "@paipai/core/selectors";
import type { ActivityLog, ChecklistItem, JournalEntry, PrototypeState, Room } from "@paipai/core/types";
import { tr } from "@/i18n";

export interface MemberResult {
  member: MemberWithProfile;
  /** 對共同進度的貢獻量（checklist 型為完成的里程碑數） */
  contributed: number;
  /** 有行動紀錄的天數 */
  activeDays: number;
  /** 分享了幾張照片 */
  photos: number;
}

export interface JourneySummary {
  room: Room;
  endKey: string | null;
  progress: RoomProgress;
  totalDays: number;
  /** 進行中：目前第幾天；已結束：總天數 */
  elapsedDays: number;
  members: MemberResult[];
  completedMilestones: (ChecklistItem & { taskTitle: string })[];
  journalCount: number;
  sharedJournal: JournalEntry[];
  highlights: ActivityLog[];
  /** 拼貼用的照片（最多 7 張，舊到新） */
  photos: FeedPost[];
  photoCount: number;
}

/** 挑照片：回應（表情＋留言＋愛心）最多的幾張，加上第一張和最後一張；依時間排 */
export function highlightPhotos(s: PrototypeState, feed: FeedPost[], n = 7): FeedPost[] {
  if (feed.length <= n) return [...feed].reverse();
  const score = (p: FeedPost) => reactionsOf(s, p.kind, p.id).length + commentsOf(s, p.kind, p.id).length * 2 + (p.caption ? 0.5 : 0);
  const first = feed[feed.length - 1];
  const last = feed[0];
  const rest = feed.slice(1, -1).sort((a, b) => score(b) - score(a) || b.createdAt.localeCompare(a.createdAt));
  const picked = new Map<string, FeedPost>([[first.id, first], [last.id, last]]);
  // 同一個人最多 2 張（大家都有出現）
  const perUser = new Map<string, number>([[first.userId, 1]]);
  perUser.set(last.userId, (perUser.get(last.userId) ?? 0) + 1);
  for (const p of rest) {
    if (picked.size >= n) break;
    if ((perUser.get(p.userId) ?? 0) >= 2) continue;
    picked.set(p.id, p);
    perUser.set(p.userId, (perUser.get(p.userId) ?? 0) + 1);
  }
  for (const p of rest) {
    if (picked.size >= n) break;
    picked.set(p.id, p);
  }
  return [...picked.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function journeySummary(s: PrototypeState, roomId: string): JourneySummary | undefined {
  const room = getRoom(s, roomId);
  if (!room) return undefined;
  const tasks = getRoomTasks(s, roomId);
  const recordTasks = tasks.filter((t) => t.trackingType !== "checklist");
  const checklistTasks = tasks.filter((t) => t.trackingType === "checklist");
  const feed = snapFeed(s, roomId);

  const members: MemberResult[] = getRoomMembers(s, roomId).map((member) => {
    const days = new Set<string>();
    for (const task of recordTasks) for (const p of dailySeries(s, task, member.userId, room)) if (p.value > 0) days.add(p.date);
    const ids = new Set(checklistTasks.map((t) => t.id));
    for (const c of s.checklistItems) {
      if (ids.has(c.taskId) && c.completedBy === member.userId && c.completedAt) {
        const d = toDateKey(new Date(c.completedAt));
        if (d >= room.startDate && (room.endDate === null || d <= room.endDate)) days.add(d);
      }
    }
    return { member, contributed: memberContribution(s, roomId, member.userId), activeDays: days.size, photos: feed.filter((p) => p.userId === member.userId).length };
  });

  const completedMilestones = checklistTasks.flatMap((t) =>
    s.checklistItems
      .filter((c) => c.taskId === t.id && c.userId === null && c.isCompleted)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ ...c, taskTitle: t.title })),
  );

  const journal = visibleJournal(s, roomId);
  const sharedJournal = journal.filter((j) => j.visibility === "room").sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.createdAt.localeCompare(b.createdAt));
  const highlights = s.activities
    .filter((a) => a.roomId === roomId && (a.activityType === "milestone" || a.activityType === "journey_ended"))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const endedAt = [...highlights].reverse().find((a) => a.activityType === "journey_ended");
  const endKey = room.endDate ?? (room.status === "ended" && endedAt ? toDateKey(new Date(endedAt.createdAt)) : null);
  const totalDays = journeyLength(room.startDate, endKey);
  return {
    room,
    endKey,
    progress: roomProgress(s, roomId),
    totalDays,
    elapsedDays: room.status === "ended" ? totalDays : journeyDay(room.startDate, endKey),
    members,
    completedMilestones,
    journalCount: journal.length,
    sharedJournal,
    highlights,
    photos: highlightPhotos(s, feed),
    photoCount: feed.length,
  };
}

export function dateRangeText({ room, endKey }: Pick<JourneySummary, "room" | "endKey">): string {
  const start = formatDateFull(room.startDate);
  if (endKey) return `${start} – ${formatDateFull(endKey)}`;
  return room.status === "ended" ? tr("summary.setOffNoEndDate", { start }) : tr("summary.ongoing", { start });
}

export function totalActiveDays(summary: JourneySummary): number {
  return summary.members.reduce((a, m) => a + m.activeDays, 0);
}

/** 挑幾則共享心得：第一則、最後一則，中間平均取 */
export function pickJournal(entries: JournalEntry[], n = 3): JournalEntry[] {
  if (entries.length <= n) return entries;
  const out: JournalEntry[] = [];
  for (let i = 0; i < n; i++) out.push(entries[Math.round((i * (entries.length - 1)) / (n - 1))]);
  return out;
}

export function totalText({ room, progress }: JourneySummary): string {
  return room.goalType === "checklist" ? `${progress.completed} ${progress.unit}` : formatAmount(progress.completed, progress.unit);
}

/** 成果卡的四格數字 */
export function cardStats(summary: JourneySummary): { value: string; label: string }[] {
  const { progress, totalDays, members, journalCount } = summary;
  return [
    { value: `${members.length}`, label: tr("summary.buddies") },
    { value: `${totalDays}`, label: tr("common.days") },
    progress.enabled ? { value: formatPercent(progress.ratio), label: tr("summary.completion") } : { value: `${totalActiveDays(summary)}`, label: tr("summary.personDaysOfAction2") },
    { value: `${summary.photoCount || journalCount}`, label: summary.photoCount ? tr("summary.photos") : tr("summary.reflections3") },
  ];
}
