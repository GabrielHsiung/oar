/**
 * 所有寫入動作的「本地邏輯」（驗證＋算出下一個 state）。示範模式與正式模式共用：
 * - 示範模式：commit 直接存 localStorage（Phase 1 行為不變）。
 * - 正式模式：commit 先樂觀更新，再由 live-sync 把差異寫回 Supabase；RPC 動作另外包裝（見 live-sync.ts）。
 */
import { todayKey } from "../dates";
import { getRoom, roomProgress, sessionElapsedSeconds } from "../selectors";
import type {
  ActivityLog,
  ChecklistItem,
  CoverKey,
  DateKey,
  GoalType,
  ID,
  JournalEntry,
  JournalVisibility,
  MissionField,
  PrototypeState,
  ReactionType,
  Room,
  Task,
  TaskRecord,
  TrackingType,
  TargetPeriod,
} from "../types";

export type Result = { ok: true } | { ok: false, error: string };
export const ok: Result = { ok: true };
export const fail = (error: string): Result => ({ ok: false, error });

/** 示範模式的 id（Phase 1 原樣） */
export const demoUid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const nowIso = () => new Date().toISOString();

export type JoinResult = Result & { roomId?: ID; roomName?: string };

export interface NewTaskInput {
  title: string;
  description?: string;
  trackingType: TrackingType;
  targetValue: number;
  targetPeriod: TargetPeriod;
  unit: string;
  countsTowardRoom: boolean;
  /** checklist 型的初始項目 */
  checklist?: string[];
}

export interface CreateRoomInput {
  name: string;
  description: string;
  cover: CoverKey;
  mission: string;
  motivation: string;
  hopedChange: string;
  expectedOutcome: string;
  startDate: DateKey;
  endDate: DateKey;
  goalType: GoalType;
  goalUnit: string;
  goalTarget: number;
  memberLimit: number;
  tasks: NewTaskInput[];
}

export interface PrototypeActions {
  /* 計時（PRD §6.1） */
  startTimer(roomId: ID, taskId: ID): Result;
  pauseTimer(): Result;
  resumeTimer(): Result;
  /** 結束並存成一筆紀錄；回傳存下的分鐘數 */
  finishTimer(): Result & { minutes?: number };
  cancelTimer(): Result;
  /* 紀錄 */
  addRecord(input: { roomId: ID; taskId: ID; value: number; date?: DateKey; note?: string; source: TaskRecord["recordSource"] }): Result;
  updateRecord(recordId: ID, patch: { value?: number; note?: string }): Result;
  deleteRecord(recordId: ID): Result;
  /* Checklist（PRD §6.3） */
  toggleChecklistItem(itemId: ID): Result;
  addChecklistItem(taskId: ID, title: string, shared: boolean): Result;
  renameChecklistItem(itemId: ID, title: string): Result;
  deleteChecklistItem(itemId: ID): Result;
  /* 日誌（PRD §10） */
  saveJournal(input: { id?: ID; roomId: ID; entryDate: DateKey; content: string; visibility: JournalVisibility }): Result;
  deleteJournal(id: ID): Result;
  /* 互動 */
  sendReaction(input: { roomId: ID; targetUserId: ID; activityId: ID | null; type: ReactionType }): Result;
  setRestToday(roomId: ID, resting: boolean): Result;
  /* 房間 */
  createRoom(input: CreateRoomInput): Result & { roomId?: ID };
  /** 正式模式要問伺服器，所以回傳 Promise（示範模式也包成 Promise） */
  joinRoom(code: string): Promise<JoinResult>;
  updateMission(roomId: ID, patch: Partial<Record<MissionField, string>>): Result;
  addTask(roomId: ID, input: NewTaskInput): Result;
  endJourney(roomId: ID): Result;
  /* Prototype 工具 */
  resetPrototype(): void;
}

/** 本地邏輯版本：joinRoom 同步回傳（示範模式直接用；正式模式改走 RPC） */
export type BaseActions = Omit<PrototypeActions, "joinRoom" | "resetPrototype"> & {
  joinRoom(code: string): Result & { roomId?: ID };
};

export interface BuildOptions {
  /** 示範模式：demoUid；正式模式：crypto.randomUUID() */
  newId(prefix: string): string;
  /** 建立房間時的邀請碼（正式模式由伺服器產生，本地先放 "------"） */
  inviteCode(): string;
  /** 是否在本地寫入共同使命修改紀錄（正式模式由 trigger 寫，本地不寫以免重複） */
  localRevisions: boolean;
}

export const demoBuildOptions: BuildOptions = {
  newId: demoUid,
  inviteCode: () => Math.random().toString(36).slice(2, 8).toUpperCase(),
  localRevisions: true,
};

export function buildBaseActions(
  get: () => PrototypeState,
  commit: (next: PrototypeState) => void,
  opts: BuildOptions,
): BaseActions {
  const uid = opts.newId;
  const me = () => get().currentUserId;

  /** 跨過 25/50/75/100% 時自動寫一筆里程碑動態 */
  const withMilestone = (prev: PrototypeState, next: PrototypeState, roomId: ID, userId: ID): PrototypeState => {
    const before = roomProgress(prev, roomId).ratio;
    const after = roomProgress(next, roomId).ratio;
    const crossed = [0.25, 0.5, 0.75, 1].filter((m) => before < m && after >= m);
    if (!crossed.length) return next;
    const logs: ActivityLog[] = crossed.map((m) => ({
      id: uid("a"),
      roomId,
      userId,
      activityType: "milestone",
      metadata: { percent: m * 100 },
      createdAt: nowIso(),
    }));
    return { ...next, activities: [...next.activities, ...logs] };
  };

  const activity = (roomId: ID, userId: ID, activityType: ActivityLog["activityType"], metadata: ActivityLog["metadata"] = {}): ActivityLog => {
    return { id: uid("a"), roomId, userId, activityType, metadata, createdAt: nowIso() };
  };

  const taskOf = (s: PrototypeState, taskId: ID) => s.tasks.find((t) => t.id === taskId);

  return {
    startTimer(roomId, taskId) {
      const s = get();
      const existing = s.sessions.find((x) => x.userId === me());
      if (existing) {
        const t = taskOf(s, existing.taskId);
        return fail(`「${t?.title ?? "其他任務"}」還在計時中，請先結束它。`);
      }
      const t = taskOf(s, taskId);
      if (!t || t.trackingType !== "time") return fail("這個任務不是時間型。");
      if (getRoom(s, roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      const start = nowIso();
      commit({
        ...s,
        sessions: [
          ...s.sessions,
          { id: uid("session"), roomId, taskId, userId: me(), startTime: start, resumedAt: start, accumulatedSeconds: 0, status: "running" },
        ],
        activities: [...s.activities, activity(roomId, me(), "task_started", { taskTitle: t.title })],
      });
      return ok;
    },
    pauseTimer() {
      const s = get();
      const cur = s.sessions.find((x) => x.userId === me());
      if (!cur || cur.status !== "running") return fail("沒有進行中的計時。");
      const paused = { ...cur, accumulatedSeconds: sessionElapsedSeconds(cur), resumedAt: null, status: "paused" as const };
      commit({ ...s, sessions: s.sessions.map((x) => (x.id === cur.id ? paused : x)) });
      return ok;
    },
    resumeTimer() {
      const s = get();
      const cur = s.sessions.find((x) => x.userId === me());
      if (!cur || cur.status !== "paused") return fail("沒有暫停中的計時。");
      commit({ ...s, sessions: s.sessions.map((x) => (x.id === cur.id ? { ...x, status: "running", resumedAt: nowIso() } : x)) });
      return ok;
    },
    finishTimer() {
      const s = get();
      const cur = s.sessions.find((x) => x.userId === me());
      if (!cur) return fail("沒有進行中的計時。");
      const seconds = sessionElapsedSeconds(cur);
      const minutes = Math.round((seconds / 60) * 10) / 10;
      const rest = s.sessions.filter((x) => x.id !== cur.id);
      if (seconds < 60) {
        commit({ ...s, sessions: rest });
        return fail("不到 1 分鐘，這次沒有存成紀錄。");
      }
      const t = taskOf(s, cur.taskId)!;
      const record: TaskRecord = {
        id: uid("r"),
        roomId: cur.roomId,
        taskId: cur.taskId,
        userId: me(),
        value: minutes,
        recordDate: todayKey(new Date(cur.startTime)),
        note: "",
        recordSource: "timer",
        createdAt: nowIso(),
      };
      const next: PrototypeState = {
        ...s,
        sessions: rest,
        records: [...s.records, record],
        activities: [...s.activities, activity(cur.roomId, me(), "record_added", { taskTitle: t.title, value: Math.round(minutes), unit: "分鐘" })],
      };
      commit(withMilestone(s, next, cur.roomId, me()));
      return { ok: true, minutes };
    },
    cancelTimer() {
      const s = get();
      commit({ ...s, sessions: s.sessions.filter((x) => x.userId !== me()) });
      return ok;
    },

    addRecord({ roomId, taskId, value, date, note = "", source }) {
      const s = get();
      const t = taskOf(s, taskId);
      if (!t) return fail("找不到任務。");
      if (getRoom(s, roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (t.trackingType !== "free" && (!Number.isFinite(value) || value <= 0)) return fail("請輸入大於 0 的數字。");
      if (t.trackingType === "time" && value > 24 * 60) return fail("一次最多記 24 小時。");
      if (t.trackingType === "free" && !note.trim()) return fail("寫一句今天完成的事吧。");
      const record: TaskRecord = {
        id: uid("r"),
        roomId,
        taskId,
        userId: me(),
        value: t.trackingType === "free" ? 0 : value,
        recordDate: date ?? todayKey(),
        note: note.trim(),
        recordSource: source,
        createdAt: nowIso(),
      };
      const next: PrototypeState = {
        ...s,
        records: [...s.records, record],
        activities: [
          ...s.activities,
          activity(roomId, me(), "record_added", { taskTitle: t.title, value: Math.round(record.value * 10) / 10, unit: t.unit }),
        ],
      };
      commit(withMilestone(s, next, roomId, me()));
      return ok;
    },
    updateRecord(recordId, patch) {
      const s = get();
      const r = s.records.find((x) => x.id === recordId);
      if (!r) return fail("找不到紀錄。");
      if (r.userId !== me()) return fail("只能修改自己的紀錄。");
      if (patch.value !== undefined && (!Number.isFinite(patch.value) || patch.value <= 0)) return fail("請輸入大於 0 的數字。");
      commit({ ...s, records: s.records.map((x) => (x.id === recordId ? { ...x, ...patch } : x)) });
      return ok;
    },
    deleteRecord(recordId) {
      const s = get();
      const r = s.records.find((x) => x.id === recordId);
      if (!r) return fail("找不到紀錄。");
      if (r.userId !== me()) return fail("只能刪除自己的紀錄。");
      commit({ ...s, records: s.records.filter((x) => x.id !== recordId) });
      return ok;
    },

    toggleChecklistItem(itemId) {
      const s = get();
      const item = s.checklistItems.find((c) => c.id === itemId);
      if (!item) return fail("找不到項目。");
      if (item.userId && item.userId !== me()) return fail("這是別人的項目。");
      const t = taskOf(s, item.taskId)!;
      const done = !item.isCompleted;
      const updated: ChecklistItem = { ...item, isCompleted: done, completedAt: done ? nowIso() : null, completedBy: done ? me() : null };
      let next: PrototypeState = { ...s, checklistItems: s.checklistItems.map((c) => (c.id === itemId ? updated : c)) };
      if (done) next = { ...next, activities: [...next.activities, activity(t.roomId, me(), "task_completed", { taskTitle: item.title })] };
      commit(withMilestone(s, next, t.roomId, me()));
      return ok;
    },
    addChecklistItem(taskId, title, shared) {
      const s = get();
      if (!title.trim()) return fail("請輸入項目名稱。");
      const siblings = s.checklistItems.filter((c) => c.taskId === taskId);
      const item: ChecklistItem = {
        id: uid("c"),
        taskId,
        userId: shared ? null : me(),
        title: title.trim(),
        isCompleted: false,
        completedAt: null,
        completedBy: null,
        sortOrder: siblings.length,
      };
      commit({ ...s, checklistItems: [...s.checklistItems, item] });
      return ok;
    },
    renameChecklistItem(itemId, title) {
      const s = get();
      if (!title.trim()) return fail("名稱不能空白。");
      commit({ ...s, checklistItems: s.checklistItems.map((c) => (c.id === itemId ? { ...c, title: title.trim() } : c)) });
      return ok;
    },
    deleteChecklistItem(itemId) {
      const s = get();
      commit({ ...s, checklistItems: s.checklistItems.filter((c) => c.id !== itemId) });
      return ok;
    },

    saveJournal({ id, roomId, entryDate, content, visibility }) {
      const s = get();
      if (!content.trim()) return fail("寫點什麼再儲存吧。");
      const time = nowIso();
      if (id) {
        const existing = s.journalEntries.find((j) => j.id === id);
        if (!existing || existing.userId !== me()) return fail("只能編輯自己的日誌。");
        const nowShared = existing.visibility === "private" && visibility === "room";
        commit({
          ...s,
          journalEntries: s.journalEntries.map((j) => (j.id === id ? { ...j, content: content.trim(), visibility, updatedAt: time } : j)),
          activities: nowShared
            ? [...s.activities, activity(roomId, me(), "journal_shared", { preview: content.trim().slice(0, 40) })]
            : s.activities,
        });
        return ok;
      }
      const entry: JournalEntry = { id: uid("j"), roomId, userId: me(), entryDate, content: content.trim(), visibility, createdAt: time, updatedAt: time };
      const acts =
        visibility === "room"
          ? [...s.activities, activity(roomId, me(), "journal_shared", { preview: content.trim().slice(0, 40) })]
          : s.activities;
      commit({ ...s, journalEntries: [...s.journalEntries, entry], activities: acts });
      return ok;
    },
    deleteJournal(id) {
      const s = get();
      const j = s.journalEntries.find((x) => x.id === id);
      if (!j || j.userId !== me()) return fail("只能刪除自己的日誌。");
      commit({ ...s, journalEntries: s.journalEntries.filter((x) => x.id !== id) });
      return ok;
    },

    sendReaction({ roomId, targetUserId, activityId, type }) {
      const s = get();
      if (targetUserId === me()) return fail("不能替自己加油喔。");
      const dup = s.reactions.find((r) => r.senderId === me() && r.relatedActivityId === activityId && r.reactionType === type);
      if (dup) {
        commit({ ...s, reactions: s.reactions.filter((r) => r.id !== dup.id) });
        return ok;
      }
      commit({
        ...s,
        reactions: [
          ...s.reactions,
          { id: uid("re"), roomId, senderId: me(), targetUserId, relatedActivityId: activityId, reactionType: type, createdAt: nowIso() },
        ],
      });
      return ok;
    },
    setRestToday(roomId, resting) {
      const s = get();
      const today = todayKey();
      commit({
        ...s,
        members: s.members.map((m) =>
          m.roomId === roomId && m.userId === me()
            ? { ...m, restDates: resting ? [...new Set([...m.restDates, today])] : m.restDates.filter((d) => d !== today) }
            : m,
        ),
        activities: resting ? [...s.activities, activity(roomId, me(), "rest_day")] : s.activities,
      });
      return ok;
    },

    createRoom(input) {
      const s = get();
      if (!input.name.trim()) return fail("請輸入房間名稱。");
      if (!input.mission.trim() || !input.motivation.trim()) return fail("請寫下共同目標與出發初衷。");
      if (input.endDate < input.startDate) return fail("結束日期不能早於開始日期。");
      if (input.goalType !== "checklist" && !(input.goalTarget > 0)) return fail("共同目標量要大於 0。");
      const roomId = uid("room");
      const time = nowIso();
      const code = opts.inviteCode();
      const tasks: Task[] = [];
      const items: ChecklistItem[] = [];
      for (const t of input.tasks) {
        const taskId = uid("task");
        tasks.push({
          id: taskId,
          roomId,
          title: t.title,
          description: t.description ?? "",
          trackingType: t.trackingType,
          targetValue: t.targetValue,
          targetPeriod: t.targetPeriod,
          unit: t.trackingType === "time" ? "分鐘" : t.unit,
          countsTowardRoom: t.countsTowardRoom,
          createdBy: me(),
          createdAt: time,
        });
        (t.checklist ?? []).forEach((title, i) =>
          items.push({ id: uid("c"), taskId, userId: null, title, isCompleted: false, completedAt: null, completedBy: null, sortOrder: i }),
        );
      }
      const goalTarget = input.goalType === "checklist" ? items.length || input.goalTarget : input.goalTarget;
      const room: Room = {
        id: roomId,
        name: input.name.trim(),
        description: input.description.trim(),
        cover: input.cover,
        mission: input.mission.trim(),
        motivation: input.motivation.trim(),
        hopedChange: input.hopedChange.trim(),
        expectedOutcome: input.expectedOutcome.trim(),
        startDate: input.startDate,
        endDate: input.endDate,
        goalType: input.goalType,
        goalUnit: input.goalType === "time" ? "分鐘" : input.goalUnit,
        goalTarget,
        inviteCode: code,
        visibility: "private",
        memberLimit: input.memberLimit,
        status: "active",
        createdBy: me(),
        createdAt: time,
      };
      commit({
        ...s,
        rooms: [...s.rooms, room],
        members: [...s.members, { id: uid("m"), roomId, userId: me(), role: "admin", joinedAt: time, restDates: [] }],
        tasks: [...s.tasks, ...tasks],
        checklistItems: [...s.checklistItems, ...items],
        activities: [...s.activities, activity(roomId, me(), "joined")],
      });
      return { ok: true, roomId };
    },
    joinRoom(code) {
      const s = get();
      const room = s.rooms.find((r) => r.inviteCode === code.trim().toUpperCase());
      if (!room) return fail("找不到這個邀請碼，請再確認一次。");
      if (room.status === "ended") return fail("這段旅程已經結束了。");
      if (s.members.some((m) => m.roomId === room.id && m.userId === me())) return { ok: true, roomId: room.id };
      const count = s.members.filter((m) => m.roomId === room.id).length;
      if (count >= room.memberLimit) return fail("這個房間已經滿員了。");
      const time = nowIso();
      commit({
        ...s,
        members: [...s.members, { id: uid("m"), roomId: room.id, userId: me(), role: "member", joinedAt: time, restDates: [] }],
        activities: [...s.activities, activity(room.id, me(), "joined")],
      });
      return { ok: true, roomId: room.id };
    },
    updateMission(roomId, patch) {
      const s = get();
      const room = getRoom(s, roomId);
      if (!room) return fail("找不到房間。");
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me() && m.role === "admin")) return fail("只有管理員可以修改共同使命。");
      const time = nowIso();
      const fields = (Object.keys(patch) as MissionField[]).filter((f) => patch[f] !== undefined && patch[f]!.trim() !== room[f]);
      if (!fields.length) return ok;
      const revisions = fields.map((field) => ({
        id: uid("rev"),
        roomId,
        field,
        before: room[field],
        after: patch[field]!.trim(),
        editedBy: me(),
        editedAt: time,
      }));
      const updated = { ...room };
      for (const f of fields) updated[f] = patch[f]!.trim();
      commit({
        ...s,
        rooms: s.rooms.map((r) => (r.id === roomId ? updated : r)),
        missionRevisions: opts.localRevisions ? [...s.missionRevisions, ...revisions] : s.missionRevisions,
        activities: [...s.activities, activity(roomId, me(), "mission_updated", { fields: fields.length, fieldNames: fields.join(",") })],
      });
      return ok;
    },
    addTask(roomId, input) {
      const s = get();
      if (!input.title.trim()) return fail("請輸入任務名稱。");
      const taskId = uid("task");
      const time = nowIso();
      commit({
        ...s,
        tasks: [
          ...s.tasks,
          {
            id: taskId,
            roomId,
            title: input.title.trim(),
            description: input.description ?? "",
            trackingType: input.trackingType,
            targetValue: input.targetValue,
            targetPeriod: input.targetPeriod,
            unit: input.trackingType === "time" ? "分鐘" : input.unit,
            countsTowardRoom: input.countsTowardRoom,
            createdBy: me(),
            createdAt: time,
          },
        ],
        checklistItems: [
          ...s.checklistItems,
          ...(input.checklist ?? []).map((title, i) => ({
            id: uid("c"),
            taskId,
            userId: null,
            title,
            isCompleted: false,
            completedAt: null,
            completedBy: null,
            sortOrder: i,
          })),
        ],
      });
      return ok;
    },
    endJourney(roomId) {
      const s = get();
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me() && m.role === "admin")) return fail("只有管理員可以結束旅程。");
      commit({
        ...s,
        rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, status: "ended" } : r)),
        sessions: s.sessions.filter((x) => x.roomId !== roomId),
        activities: [...s.activities, activity(roomId, me(), "journey_ended")],
      });
      return ok;
    },
  };
}
