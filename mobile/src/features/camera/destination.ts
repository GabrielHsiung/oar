/**
 * 這張照片要記到哪裡（房間＋任務）與快門模式——網頁版 src/components/snap/destination.ts 的原生版
 * （同一套規則；儲存改 MMKV `snap:dest`，下次打開記得）。
 */
import { todayKey } from "@paipai/core/dates";
import { getMyRooms, getMyTasks, isScheduledOn, taskDayProgress } from "@paipai/core/selectors";
import type { PrototypeState, Room, Task, TaskSession } from "@paipai/core/types";
import { palette } from "@/theme";
import { readJSON, writeJSON } from "@/lib/storage";
import { localized, tr } from "@/i18n";

/** taskId=null：只分享到房間 */
export interface Dest {
  roomId: string;
  taskId: string | null;
}

export type SnapMode = "depart" | "arrive" | "checkin" | "share";

export const MODE: Record<SnapMode, { label: string; ring: string; ink: string }> = localized(() => ({
  depart: { label: tr("common.setOff"), ring: palette.sun400, ink: palette.sun700 },
  arrive: { label: tr("common.arrived"), ring: palette.coral400, ink: palette.coral700 },
  checkin: { label: tr("camera.checkIn"), ring: palette.leaf500, ink: palette.leaf600 },
  share: { label: tr("camera.share"), ring: palette.sea500, ink: palette.sea600 },
}));

export const PLACEHOLDER: Record<SnapMode, string> = localized(() => ({
  depart: tr("camera.saySomethingBeforeYouGo"),
  arrive: tr("camera.youMadeItSaySomething"),
  checkin: tr("camera.saySomething2"),
  share: tr("camera.saySomething2"),
}));

const KEY = "snap:dest";
/** 每個房間各自記得上次選的任務 */
const ROOM_KEY = "snap:dest:rooms";

export function readStoredDest(): Dest | null {
  const v = readJSON<Dest>(KEY);
  return v && typeof v.roomId === "string" ? { roomId: v.roomId, taskId: v.taskId ?? null } : null;
}

export function storeDest(d: Dest) {
  writeJSON(KEY, d);
  const per = readJSON<Record<string, string | null>>(ROOM_KEY) ?? {};
  per[d.roomId] = d.taskId;
  writeJSON(ROOM_KEY, per);
}

/** 這個房間上次選的任務（undefined＝沒記過） */
export function rememberedTask(roomId: string): string | null | undefined {
  const per = readJSON<Record<string, string | null>>(ROOM_KEY);
  return per && roomId in per ? per[roomId] : undefined;
}

export const activeRooms = (s: PrototypeState): Room[] => getMyRooms(s).filter((r) => r.status === "active");

/** 轉盤上的任務：今天有排的；今天一件都沒排就列出不是「只在別天」的任務 */
export function stripTasks(s: PrototypeState, roomId: string): { task: Task; done: boolean }[] {
  const today = todayKey();
  const list = getMyTasks(s, roomId).map((task) => ({
    task,
    scheduled: isScheduledOn(task, today),
    done: taskDayProgress(s, task, s.currentUserId, today).done,
  }));
  const scheduled = list.filter((x) => x.scheduled);
  const use = scheduled.length ? scheduled : list.filter((x) => !x.task.onlyDate);
  return use.map(({ task, done }) => ({ task, done }));
}

/** 房間的預設任務：今天有排、還沒完成的（時間型優先，拍照就能出發） */
export function defaultTaskFor(s: PrototypeState, roomId: string): string | null {
  const list = stripTasks(s, roomId);
  const open = list.filter((x) => !x.done);
  return (open.find((x) => x.task.trackingType === "time") ?? open[0] ?? list[0])?.task.id ?? null;
}

/** 選房間時要跳到的任務：記住的（還有效）→ 預設 */
export function taskForRoom(s: PrototypeState, roomId: string): string | null {
  const mem = rememberedTask(roomId);
  if (mem === null) return null;
  if (mem && stripTasks(s, roomId).some((x) => x.task.id === mem)) return mem;
  return defaultTaskFor(s, roomId);
}

/** 目前的目的地：計時中 → 計時那個；否則上次選的（還有效）；再不然挑一個 */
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

/** 任務名最長 8 字（轉盤） */
export const shortTitle = (t: string) => (Array.from(t).length > 8 ? Array.from(t).slice(0, 8).join("") + "…" : t);
