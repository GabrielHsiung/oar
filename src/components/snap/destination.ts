import { todayKey } from "@/lib/dates";
import { getMyRooms, getMyTasks, isScheduledOn, taskDayProgress } from "@/lib/selectors";
import type { PrototypeState, Room, Task, TaskSession } from "@/lib/types";

/** 這張照片要記到哪裡：房間＋任務（taskId=null：只是分享到房間） */
export interface Dest {
  roomId: string;
  taskId: string | null;
}

/** 快門模式：出發（開始計時）／抵達（結束計時）／打卡／分享 */
export type SnapMode = "depart" | "arrive" | "checkin" | "share";

export const MODE_LABEL: Record<SnapMode, string> = {
  depart: "出發",
  arrive: "抵達",
  checkin: "打卡",
  share: "分享",
};

const KEY = "oar:snap:dest";

export function readStoredDest(): Dest | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Dest | null;
    return v && typeof v.roomId === "string" ? { roomId: v.roomId, taskId: v.taskId ?? null } : null;
  } catch {
    return null;
  }
}

export function storeDest(d: Dest) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* 無痕模式等存不了就算了 */
  }
}

export const activeRooms = (s: PrototypeState): Room[] => getMyRooms(s).filter((r) => r.status === "active");

/** 今天的任務：今天有排的在前，沒排的在後 */
export function todayTasks(s: PrototypeState, roomId: string): { task: Task; scheduled: boolean; done: boolean }[] {
  const today = todayKey();
  return getMyTasks(s, roomId)
    .map((task) => ({ task, scheduled: isScheduledOn(task, today), done: taskDayProgress(s, task, s.currentUserId, today).done }))
    .sort((a, b) => Number(b.scheduled) - Number(a.scheduled));
}

/**
 * 相機頁轉盤上的任務：今天有排的（含「只有今天」的課表任務）；
 * 今天一件都沒排的話，列出所有不是「只在別天」的任務，免得轉盤空空的
 */
export function stripTasks(s: PrototypeState, roomId: string): { task: Task; done: boolean }[] {
  const list = todayTasks(s, roomId);
  const today = list.filter((x) => x.scheduled);
  const use = today.length ? today : list.filter((x) => !x.task.onlyDate);
  return use.map(({ task, done }) => ({ task, done }));
}

/** 房間的預設任務：今天有排、還沒完成的（時間型優先，拍照就能出發） */
export function defaultTaskFor(s: PrototypeState, roomId: string): string | null {
  const list = stripTasks(s, roomId);
  const open = list.filter((x) => !x.done);
  return (open.find((x) => x.task.trackingType === "time") ?? open[0] ?? list[0])?.task.id ?? null;
}

/** 決定目前的目的地：計時中 → 計時的那個；否則用上次選的（還有效的話）；再不然挑一個 */
export function resolveDest(s: PrototypeState, picked: Dest | null, session: TaskSession | null): Dest | null {
  if (session) return { roomId: session.roomId, taskId: session.taskId };
  const rooms = activeRooms(s);
  if (!rooms.length) return null;
  const room = rooms.find((r) => r.id === picked?.roomId);
  if (room && picked) {
    const ok = picked.taskId === null || stripTasks(s, room.id).some((x) => x.task.id === picked.taskId);
    return { roomId: room.id, taskId: ok ? picked.taskId : defaultTaskFor(s, room.id) };
  }
  return { roomId: rooms[0].id, taskId: defaultTaskFor(s, rooms[0].id) };
}

export function modeFor(task: Task | undefined, session: TaskSession | null): SnapMode {
  if (session) return "arrive";
  if (!task) return "share";
  return task.trackingType === "time" ? "depart" : "checkin";
}

export function taskEmoji(task: Task): string {
  if (task.trackingType === "time") return "⏱️";
  if (task.trackingType === "checklist") return "📝";
  if (task.trackingType === "free") return "✨";
  return task.simpleCheck ? "✅" : "🔢";
}
