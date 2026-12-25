/**
 * 純函式：從資料快照計算進度。頁面只呼叫這裡，不自己算。
 * Phase 2 時，共同進度改由資料庫 view / RPC 計算（PRD §15：不完全信任前端數字），
 * 但計算規則必須與這裡一致。
 */
import { addDays, diffDays, eachDay, fromDateKey, journeyLength, todayKey } from "./dates";
import { coreLocale, coreMessages, fill, plural, type CoreLocale } from "./i18n";
import type {
  ISOTime,
  ActivityLog,
  ChecklistCheck,
  ChecklistItem,
  DateKey,
  ID,
  JournalEntry,
  MemberDayStatus,
  PostKind,
  Profile,
  PrototypeState,
  Room,
  RoomMember,
  Task,
  TaskRecord,
  TaskSession,
} from "./types";

/* ───────── 基本查詢 ───────── */


/* ───────── 快取：state 是不可變的，同一份 state 算過的結果直接重用（切頁不卡） ───────── */
const memoStore = new WeakMap<PrototypeState, Map<string, unknown>>();
function memo<T>(s: PrototypeState, key: string, fn: () => T): T {
  let m = memoStore.get(s);
  if (!m) {
    m = new Map();
    memoStore.set(s, m);
  }
  if (m.has(key)) return m.get(key) as T;
  const v = fn();
  m.set(key, v);
  return v;
}

/**
 * 依某個鍵分組的索引，掛在「陣列本身」上：只要那個陣列沒換（例如只按了愛心），索引就一直重用。
 * 人多、紀錄多的時候，連續天數／團隊看板這類「每人 × 每天 × 每任務」的計算從 O(全部紀錄) 變成 O(1)。
 */
const indexStore = new WeakMap<object, Map<string, Map<string, unknown[]>>>();
function indexBy<T>(arr: readonly T[], name: string, keyOf: (x: T) => string): Map<string, T[]> {
  let byName = indexStore.get(arr);
  if (!byName) {
    byName = new Map();
    indexStore.set(arr, byName);
  }
  let idx = byName.get(name) as Map<string, T[]> | undefined;
  if (!idx) {
    idx = new Map();
    for (const x of arr) {
      const k = keyOf(x);
      const list = idx.get(k);
      if (list) list.push(x);
      else idx.set(k, [x]);
    }
    byName.set(name, idx as Map<string, unknown[]>);
  }
  return idx;
}
const NONE: never[] = [];

/** ISO 時間（UTC）→ 使用者本地的日期。不要用 createdAt.slice(0, 10)：台灣凌晨 0–8 點會變成前一天 */
export const localDateOf = (iso: ISOTime): DateKey => (iso ? todayKey(new Date(iso)) : "");

export const getRoom = (s: PrototypeState, roomId: ID): Room | undefined => s.rooms.find((r) => r.id === roomId);

export const getProfile = (s: PrototypeState, userId: ID): Profile | undefined =>
  indexBy(s.profiles, "id", (p) => p.id).get(userId)?.[0];

/** 房間的共同任務（不含任何人的個人任務） */
export const getRoomTasks = (s: PrototypeState, roomId: ID): Task[] => s.tasks.filter((t) => t.roomId === roomId && t.ownerId === null);

/** 某人在房間裡要做的任務：共同任務＋自己的個人任務 */
export const getMyTasks = (s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): Task[] =>
  s.tasks.filter((t) => t.roomId === roomId && (t.ownerId === null || t.ownerId === userId) && !(t.isPrivate && t.ownerId !== s.currentUserId));

/** 某人在房間的個人任務 */
export const getPersonalTasks = (s: PrototypeState, roomId: ID, userId: ID): Task[] =>
  s.tasks.filter((t) => t.roomId === roomId && t.ownerId === userId && !(t.isPrivate && t.ownerId !== s.currentUserId));

export const getTask = (s: PrototypeState, taskId: ID): Task | undefined => s.tasks.find((t) => t.id === taskId);

export interface MemberWithProfile extends RoomMember {
  profile: Profile;
}

export function getRoomMembers(s: PrototypeState, roomId: ID): MemberWithProfile[] {
  return s.members
    .filter((m) => m.roomId === roomId)
    .map((m) => ({ ...m, profile: getProfile(s, m.userId)! }))
    .filter((m) => m.profile);
}

export function isMember(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): boolean {
  return s.members.some((m) => m.roomId === roomId && m.userId === userId);
}

export function isAdmin(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): boolean {
  return s.members.some((m) => m.roomId === roomId && m.userId === userId && m.role === "admin");
}

/** 我加入的房間：進行中在前 */
/** 我的房間（不含我封存的） */
export function getMyRooms(s: PrototypeState): Room[] {
  const ids = new Set(s.members.filter((m) => m.userId === s.currentUserId && !m.archivedAt).map((m) => m.roomId));
  return s.rooms
    .filter((r) => ids.has(r.id))
    .sort((a, b) => (a.status === b.status ? b.startDate.localeCompare(a.startDate) : a.status === "active" ? -1 : 1));
}

/* ───────── 目標與紀錄 ───────── */

/** 個人在某任務的目標值（有 PersonalGoal 用個人的，沒有用任務預設） */
export function personalTarget(s: PrototypeState, task: Task, userId: ID): number {
  const g = s.personalGoals.find((p) => p.taskId === task.id && p.userId === userId && p.active);
  return g ? g.targetValue : task.targetValue;
}

export function recordsFor(s: PrototypeState, filter: { roomId?: ID; taskId?: ID; userId?: ID; date?: DateKey }): TaskRecord[] {
  // 最常見的查法（某任務 × 某人 × 某天）直接查索引
  if (filter.taskId && filter.userId && filter.date) {
    const hit = indexBy(s.records, "tud", (r) => `${r.taskId}|${r.userId}|${r.recordDate}`).get(`${filter.taskId}|${filter.userId}|${filter.date}`) ?? NONE;
    return filter.roomId ? hit.filter((r) => r.roomId === filter.roomId) : hit.slice();
  }
  const base = filter.taskId ? (indexBy(s.records, "t", (r) => r.taskId).get(filter.taskId) ?? NONE) : s.records;
  return base.filter(
    (r) =>
      (!filter.roomId || r.roomId === filter.roomId) &&
      (!filter.taskId || r.taskId === filter.taskId) &&
      (!filter.userId || r.userId === filter.userId) &&
      (!filter.date || r.recordDate === filter.date),
  );
}

const sum = (rs: TaskRecord[]) => rs.reduce((acc, r) => acc + r.value, 0);

/** 進行中計時的已經過秒數（以時間戳記計算） */
export function sessionElapsedSeconds(session: TaskSession, now: Date = new Date()): number {
  const running = session.status === "running" && session.resumedAt
    ? (now.getTime() - new Date(session.resumedAt).getTime()) / 1000
    : 0;
  return session.accumulatedSeconds + Math.max(0, running);
}

export function getActiveSession(s: PrototypeState, userId: ID = s.currentUserId): TaskSession | undefined {
  return s.sessions.find((x) => x.userId === userId);
}

export function getRoomSessions(s: PrototypeState, roomId: ID): TaskSession[] {
  return s.sessions.filter((x) => x.roomId === roomId);
}

/* ───────── 任務今日狀態 ───────── */

export interface TaskDayProgress {
  task: Task;
  /** 今日已完成量（time 型為分鐘，不含進行中的計時） */
  value: number;
  /** 今日目標；free 型為 0 */
  target: number;
  /** 0..∞；checklist 型為完成項目比例 */
  ratio: number;
  done: boolean;
  /** checklist 型才有 */
  checklist?: { total: number; completed: number; items: ChecklistItem[] };
  records: TaskRecord[];
}

/**
 * 任務的清單項目（共同＋我的）。給 date 時只留那天看得到的：
 * 每天都有的項目（planDate 為 null）＋綁那天的計畫項目；不給 date 則全部列出。
 */
export function checklistFor(s: PrototypeState, task: Task, userId: ID, date?: DateKey): ChecklistItem[] {
  return (indexBy(s.checklistItems, "t", (c) => c.taskId).get(task.id) ?? NONE)
    .filter((c) => c.userId === null || c.userId === userId)
    .filter((c) => date === undefined || c.planDate === null || c.planDate === date)
    .sort((a, b) => (a.planDate === null) !== (b.planDate === null) ? (a.planDate === null ? -1 : 1) : a.sortOrder - b.sortOrder);
}

/** 我封存的房間 */
export function getArchivedRooms(s: PrototypeState): Room[] {
  const ids = new Set(s.members.filter((m) => m.userId === s.currentUserId && m.archivedAt).map((m) => m.roomId));
  return s.rooms.filter((r) => ids.has(r.id)).sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** 每日計畫：清單裡有綁日期的項目 */
export function isPlanTask(s: PrototypeState, task: Task): boolean {
  return task.trackingType === "checklist" && s.checklistItems.some((c) => c.taskId === task.id && c.planDate !== null);
}

export function taskDayProgress(s: PrototypeState, task: Task, userId: ID, date: DateKey = todayKey()): TaskDayProgress {
  return memo(s, `tdp:${task.id}:${userId}:${date}`, () => {
  if (task.trackingType === "checklist") {
    const items = checklistFor(s, task, userId, date);
    const completed = items.filter((i) => itemDoneOn(s, i, userId, date)).length;
    const ratio = items.length ? completed / items.length : 0;
    return {
      task,
      value: completed,
      target: items.length,
      ratio,
      done: items.length > 0 && completed === items.length,
      checklist: { total: items.length, completed, items },
      records: [],
    };
  }
  const records = recordsFor(s, { taskId: task.id, userId, date });
  const value = sum(records);
  const target = task.trackingType === "free" ? 0 : personalTarget(s, task, userId);
  const ratio = target > 0 ? value / target : 0;
  return { task, value, target, ratio, done: target > 0 ? value >= target : records.length > 0, records };
  });
}

/* ───────── 共同船隻進度（PRD §8.2） ───────── */

export interface RoomProgress {
  /** false = 目標模式「沒有共同目標」，不顯示船 */
  enabled: boolean;
  /** 已完成量 */
  completed: number;
  target: number;
  /** 0..∞（允許超額） */
  ratio: number;
  /** 船的位置：0..1 */
  boatPosition: number;
  remaining: number;
  unit: string;
  /** 達標 */
  finished: boolean;
}

/**
 * 共同進度，依目標模式計算（規則與資料庫 view room_progress_all 一致）：
 * - total：計入任務的紀錄總和 ÷ goalTarget
 * - per_member：紀錄總和 ÷（goalTarget × 人數）
 * - individual：紀錄總和 ÷ Σ（每位成員在每個計入任務的每日目標 × 旅程天數）＝大家完成率的加權平均
 * - none：不計算
 * - checklist 型：完成的共同里程碑 ÷ 全部共同里程碑
 */
export function roomProgress(s: PrototypeState, roomId: ID, today: DateKey = todayKey()): RoomProgress {
  const room = getRoom(s, roomId);
  const empty = { enabled: false, completed: 0, target: 0, ratio: 0, boatPosition: 0, remaining: 0, unit: room?.goalUnit ?? "", finished: false };
  if (!room || room.goalMode === "none") return empty;
  const counted = getRoomTasks(s, roomId).filter((t) => t.countsTowardRoom && t.ownerId === null);
  const ids = new Set(counted.map((t) => t.id));
  let completed = 0;
  let target = room.goalTarget;
  if (room.goalType === "checklist") {
    const items = s.checklistItems.filter((c) => ids.has(c.taskId) && c.userId === null && !c.isDaily);
    completed = items.filter((c) => c.isCompleted).length;
    target = items.length || room.goalTarget;
  } else {
    completed = sum(s.records.filter((r) => r.roomId === roomId && ids.has(r.taskId)));
    const members = s.members.filter((m) => m.roomId === roomId);
    if (room.goalMode === "per_member") target = room.goalTarget * Math.max(1, members.length);
    if (room.goalMode === "individual") {
      const days = journeyLength(room.startDate, room.endDate, today);
      target = members.reduce((acc, m) => acc + counted.reduce((a, t) => a + personalTarget(s, t, m.userId) * days, 0), 0);
    }
  }
  const ratio = target > 0 ? completed / target : 0;
  return {
    enabled: true,
    completed,
    target,
    ratio,
    boatPosition: Math.min(1, ratio),
    remaining: Math.max(0, target - completed),
    unit: room.goalUnit,
    finished: target > 0 && completed >= target,
  };
}

/** 某成員在 individual 模式下的個人完成率（0..1+） */
export function memberGoalRatio(s: PrototypeState, roomId: ID, userId: ID, today: DateKey = todayKey()): number {
  const room = getRoom(s, roomId);
  if (!room) return 0;
  const counted = getRoomTasks(s, roomId).filter((t) => t.countsTowardRoom && t.ownerId === null && t.trackingType !== "checklist");
  const days = journeyLength(room.startDate, room.endDate, today);
  const target = counted.reduce((a, t) => a + personalTarget(s, t, userId) * days, 0);
  const done = sum(s.records.filter((r) => r.roomId === roomId && r.userId === userId && counted.some((t) => t.id === r.taskId)));
  return target > 0 ? done / target : 0;
}

/* ───────── 成員狀態（PRD §9.1） ───────── */

export interface MemberToday {
  member: MemberWithProfile;
  status: MemberDayStatus;
  /** 主要任務（第一個計入共同進度的任務）的今日進度 */
  main?: TaskDayProgress;
  session?: TaskSession;
  /** 個人累積貢獻（計入共同進度的部分） */
  contributed: number;
}

export function mainTask(s: PrototypeState, roomId: ID): Task | undefined {
  const tasks = getRoomTasks(s, roomId);
  return tasks.find((t) => t.countsTowardRoom) ?? tasks[0];
}

export function memberContribution(s: PrototypeState, roomId: ID, userId: ID): number {
  const room = getRoom(s, roomId);
  const counted = getRoomTasks(s, roomId).filter((t) => t.countsTowardRoom);
  if (room?.goalType === "checklist") {
    const ids = new Set(counted.map((t) => t.id));
    return s.checklistItems.filter((c) => ids.has(c.taskId) && c.userId === null && c.completedBy === userId).length;
  }
  const ids = new Set(counted.map((t) => t.id));
  return sum(s.records.filter((r) => r.roomId === roomId && r.userId === userId && ids.has(r.taskId)));
}

export function membersToday(s: PrototypeState, roomId: ID, date: DateKey = todayKey()): MemberToday[] {
  const task = mainTask(s, roomId);
  return getRoomMembers(s, roomId).map((member) => {
    const session = s.sessions.find((x) => x.roomId === roomId && x.userId === member.userId);
    const main = task ? taskDayProgress(s, task, member.userId, date) : undefined;
    let status: MemberDayStatus = "not_started";
    if (session?.status === "running") status = "active";
    else if (main?.done) status = "done";
    else if (member.restDates.includes(date)) status = "resting";
    else if (main && (main.value > 0 || session)) status = "in_progress";
    return { member, status, main, session, contributed: memberContribution(s, roomId, member.userId) };
  });
}

/* ───────── 個人進度與歷史（My Progress） ───────── */

export interface DayPoint {
  date: DateKey;
  value: number;
  target: number;
}

/** 某任務每天的完成量，從旅程開始到今天（或結束日） */
export function dailySeries(s: PrototypeState, task: Task, userId: ID, room: Room, today: DateKey = todayKey()): DayPoint[] {
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  if (last < room.startDate) return [];
  const target = personalTarget(s, task, userId);
  return eachDay(room.startDate, last).map((date) => ({
    date,
    value: sum(recordsFor(s, { taskId: task.id, userId, date })),
    target,
  }));
}

/** 連續完成天數（從今天或昨天往回數） */
export function streak(points: DayPoint[]): number {
  let n = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    const ok = p.target > 0 ? p.value >= p.target : p.value > 0;
    if (ok) n++;
    else if (i === points.length - 1) continue; // 今天還沒做不打斷
    else break;
  }
  return n;
}

/* ───────── 日誌與動態 ───────── */

/** 我看得到的日誌：自己的全部 + 別人的房間共享（PRD §10.2） */
export function visibleJournal(s: PrototypeState, roomId: ID): JournalEntry[] {
  return s.journalEntries
    .filter((j) => j.roomId === roomId && (j.userId === s.currentUserId || j.visibility === "room"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function roomActivities(s: PrototypeState, roomId: ID, limit = 20): ActivityLog[] {
  return s.activities
    .filter((a) => a.roomId === roomId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/* ───────── 累計型輸入（讀到第幾頁） ───────── */

/** 到某天（含）為止的累計量＝目前「做到第幾」 */
export function cumulativeUpTo(s: PrototypeState, taskId: ID, userId: ID, date: DateKey): number {
  return sum(s.records.filter((r) => r.taskId === taskId && r.userId === userId && r.recordDate <= date));
}

/** 輸入「做到第 position」→ 這次的量（可能 ≤ 0，表示比之前還少，呼叫端要擋） */
export function cumulativeDelta(s: PrototypeState, taskId: ID, userId: ID, date: DateKey, position: number): number {
  return position - cumulativeUpTo(s, taskId, userId, date);
}

/* ───────── 聊天與通知 ───────── */

export function roomMessages(s: PrototypeState, roomId: ID) {
  const hidden = hiddenUsers(s);
  const gone = reportedIds(s);
  return s.messages.filter((m) => m.roomId === roomId && !hidden.has(m.userId) && !gone.has(m.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** 我收到的通知（新到舊） */
export function myNotifications(s: PrototypeState, roomId?: ID) {
  const hidden = hiddenUsers(s);
  return s.notifications
    .filter((n) => n.targetUserId === s.currentUserId && (!roomId || n.roomId === roomId) && !(n.senderId && hidden.has(n.senderId)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function unreadCount(s: PrototypeState, roomId?: ID, kinds?: string[]) {
  return myNotifications(s, roomId).filter((n) => !n.readAt && (!kinds || kinds.includes(n.kind))).length;
}

export function reactionsFor(s: PrototypeState, activityId: ID) {
  return s.reactions.filter((r) => r.relatedActivityId === activityId);
}

/* ───────── 排程、每日清單、連續天數（v5） ───────── */

/** 0＝週日 … 6＝週六 */
export const weekdayOf = (date: DateKey): number => fromDateKey(date).getDay();

/** 那天有沒有排這個任務（一週 N 天的任務每天都可以做） */
export function isScheduledOn(task: Task, date: DateKey): boolean {
  if (task.onlyDate) return task.onlyDate === date;
  if (task.timesPerWeek) return true;
  return !task.scheduleDays.length || task.scheduleDays.includes(weekdayOf(date));
}

/** 排程的人話：「每天」「平日」「週一、三、五」「一週 3 天」 */
export function scheduleLabel(task: Task, locale: CoreLocale = coreLocale()): string {
  const t = coreMessages(locale).schedule;
  if (task.onlyDate) {
    const [, m, d] = task.onlyDate.split("-").map(Number);
    return `${m}/${d}`;
  }
  if (task.timesPerWeek) return plural(t.timesPerWeek, task.timesPerWeek, locale);
  const d = [...task.scheduleDays].sort();
  if (!d.length || d.length === 7) return t.everyDay;
  if (d.join() === "1,2,3,4,5") return t.weekdays;
  if (d.join() === "0,6") return t.weekend;
  const order = [1, 2, 3, 4, 5, 6, 0].filter((x) => d.includes(x));
  return fill(t.days, { days: order.map((x) => t.dayNames[x]).join(t.joiner) });
}

/** 那天所在的一週（週一到週日） */
export function weekOf(date: DateKey): DateKey[] {
  const offset = (weekdayOf(date) + 6) % 7;
  const monday = addDays(date, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** 每日清單：至少有一個項目是每天重新打勾的 */
export function isDailyChecklist(s: PrototypeState, task: Task): boolean {
  return task.trackingType === "checklist" && s.checklistItems.some((c) => c.taskId === task.id && (c.isDaily || c.planDate !== null));
}

export function checksFor(s: PrototypeState, filter: { itemId?: ID; userId?: ID; date?: DateKey; roomId?: ID }): ChecklistCheck[] {
  return s.checklistChecks.filter(
    (c) =>
      (!filter.itemId || c.itemId === filter.itemId) &&
      (!filter.userId || c.userId === filter.userId) &&
      (!filter.date || c.checkDate === filter.date) &&
      (!filter.roomId || c.roomId === filter.roomId),
  );
}

/** 清單項目在某天算不算完成：每日項目看那天的勾，一般項目看 isCompleted */
export function itemDoneOn(s: PrototypeState, item: ChecklistItem, userId: ID, date: DateKey = todayKey()): boolean {
  if (!item.isDaily) return item.isCompleted;
  return indexBy(s.checklistChecks, "iud", (c) => `${c.itemId}|${c.userId}|${c.checkDate}`).has(`${item.id}|${userId}|${date}`);
}

/** 一週 N 天任務：這週做了幾天 */
export interface WeekProgress {
  days: { date: DateKey; done: boolean; scheduled: boolean }[];
  doneDays: number;
  /** 一週要幾天（timesPerWeek，或排程的天數） */
  target: number;
  done: boolean;
}

export function weekProgress(s: PrototypeState, task: Task, userId: ID, date: DateKey = todayKey()): WeekProgress {
  const days = weekOf(date).map((d) => ({
    date: d,
    done: taskDayProgress(s, task, userId, d).done,
    scheduled: task.timesPerWeek ? true : isScheduledOn(task, d),
  }));
  const doneDays = days.filter((d) => d.done).length;
  const target = task.timesPerWeek ?? days.filter((d) => d.scheduled).length;
  return { days, doneDays, target, done: target > 0 && doneDays >= target };
}

/** 那天「該做」的任務：排到那天、有目標的任務（自由紀錄、一般里程碑清單、一週 N 天的不算） */
export function requiredTasksOn(s: PrototypeState, roomId: ID, userId: ID, date: DateKey): Task[] {
  return getMyTasks(s, roomId, userId).filter((t) => {
    if (t.trackingType === "free" || t.timesPerWeek) return false;
    if (t.trackingType === "checklist" && !isDailyChecklist(s, t)) return false;
    // 每日計畫：那天沒有項目就不算該做
    if (t.trackingType === "checklist" && checklistFor(s, t, userId, date).length === 0) return false;
    if (!t.onlyDate && t.createdAt && localDateOf(t.createdAt) > date) return false;
    if (t.trackingType !== "checklist" && !(personalTarget(s, t, userId) > 0)) return false;
    return isScheduledOn(t, date);
  });
}

export interface DayStatus {
  date: DateKey;
  tasks: TaskDayProgress[];
  doneCount: number;
  total: number;
  /** 0..1：完成任務數 ÷ 該做任務數（每個任務最多算 1） */
  ratio: number;
  allDone: boolean;
  /** 那天有任何紀錄或打勾 */
  anyActivity: boolean;
  resting: boolean;
}

export function dayStatus(s: PrototypeState, roomId: ID, userId: ID, date: DateKey = todayKey()): DayStatus {
  return memo(s, `ds:${roomId}:${userId}:${date}`, () => {
  const tasks = requiredTasksOn(s, roomId, userId, date).map((t) => taskDayProgress(s, t, userId, date));
  const doneCount = tasks.filter((t) => t.done).length;
  const partial = tasks.reduce((a, t) => a + Math.min(1, t.ratio), 0);
  const member = s.members.find((m) => m.roomId === roomId && m.userId === userId);
  const anyActivity =
    indexBy(s.records, "rud", (r) => `${r.roomId}|${r.userId}|${r.recordDate}`).has(`${roomId}|${userId}|${date}`) ||
    indexBy(s.checklistChecks, "rud", (c) => `${c.roomId}|${c.userId}|${c.checkDate}`).has(`${roomId}|${userId}|${date}`);
  return {
    date,
    tasks,
    doneCount,
    total: tasks.length,
    ratio: tasks.length ? partial / tasks.length : anyActivity ? 1 : 0,
    allDone: tasks.length > 0 && doneCount === tasks.length,
    anyActivity,
    resting: !!member?.restDates.includes(date),
  };
  });
}

/** 連續天數的慶祝點 */
export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 100, 200, 365];

/**
 * 🔥 連續完成天數（某人在某房間）：
 * - 那天至少完成一個該做的任務 → +1（全部完成另外顯示，不要求才算數，免得一忙就斷）
 * - 休息日、沒有排任務的日子 → 不加也不斷（那天有做事的話照樣 +1）
 * - 今天還沒完成 → 不斷（從昨天往回數）
 */
export function roomStreak(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId, today: DateKey = todayKey()): number {
  return memo(s, `rs:${roomId}:${userId}:${today}`, () => {
  const room = getRoom(s, roomId);
  if (!room) return 0;
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  let n = 0;
  for (let d = last, i = 0; d >= room.startDate && i < 400; d = addDays(d, -1), i++) {
    const st = dayStatus(s, roomId, userId, d);
    if (st.doneCount > 0 || (st.total === 0 && st.anyActivity)) n++;
    else if (st.resting || st.total === 0) continue;
    else if (d === today) continue;
    else break;
  }
  return n;
  });
}

/** 首頁用：所有進行中房間裡最長的連續天數 */
export function bestStreak(s: PrototypeState, userId: ID = s.currentUserId): { roomId: ID | null; days: number } {
  let best = { roomId: null as ID | null, days: 0 };
  for (const m of s.members.filter((x) => x.userId === userId && !x.archivedAt)) {
    const room = getRoom(s, m.roomId);
    if (!room || room.status !== "active") continue;
    const days = roomStreak(s, room.id, userId);
    if (days > best.days) best = { roomId: room.id, days };
  }
  return best;
}

/** 今天的團隊看板：每個人完成幾趴 */
export interface TeamMemberToday {
  member: MemberWithProfile;
  status: MemberDayStatus;
  day: DayStatus;
  /** 0..100 */
  percent: number;
  session?: TaskSession;
  streak: number;
}

export function teamToday(s: PrototypeState, roomId: ID, date: DateKey = todayKey()): TeamMemberToday[] {
  return memo(s, `tt:${roomId}:${date}`, () => {
  return getRoomMembers(s, roomId)
    .map((member) => {
      const day = dayStatus(s, roomId, member.userId, date);
      const session = s.sessions.find((x) => x.roomId === roomId && x.userId === member.userId);
      let status: MemberDayStatus = "not_started";
      if (session?.status === "running") status = "active";
      else if (day.allDone) status = "done";
      else if (day.resting) status = "resting";
      else if (day.ratio > 0 || session) status = "in_progress";
      return { member, status, day, percent: Math.round(Math.min(1, day.ratio) * 100), session, streak: roomStreak(s, roomId, member.userId, date) };
    })
    .sort((a, b) => (a.member.userId === s.currentUserId ? -1 : b.member.userId === s.currentUserId ? 1 : b.percent - a.percent));
  });
}

/** 航行背景：依時段（清晨／白天／夕陽／夜晚）＋快到終點時出現森林島 */
export type SkyPhase = "dawn" | "day" | "sunset" | "night";

export function skyPhase(now: Date = new Date()): SkyPhase {
  const h = now.getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 19) return "sunset";
  return "night";
}

/** 旅程第幾週（1 起算） */
export function journeyWeek(room: Room, today: DateKey = todayKey()): number {
  return Math.max(1, Math.floor(Math.max(0, diffDays(room.startDate, today)) / 7) + 1);
}

/* ───────── 貼文愛心與留言 ───────── */

const likesIndex = (s: PrototypeState) => indexBy(s.postLikes, "target", (l) => `${l.targetKind}|${l.targetId}`);

export function likesOf(s: PrototypeState, kind: PostKind, targetId: ID) {
  return (likesIndex(s).get(`${kind}|${targetId}`) ?? NONE).slice();
}

export function likedByMe(s: PrototypeState, kind: PostKind, targetId: ID) {
  return (likesIndex(s).get(`${kind}|${targetId}`) ?? NONE).some((l) => l.userId === s.currentUserId);
}

export function commentsOf(s: PrototypeState, kind: PostKind, targetId: ID) {
  const hidden = hiddenUsers(s);
  const reported = reportedIds(s);
  return (indexBy(s.postComments, "target", (c) => `${c.targetKind}|${c.targetId}`).get(`${kind}|${targetId}`) ?? NONE)
    .filter((c) => !hidden.has(c.userId) && !reported.has(c.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/* ───────── 加入申請（v6） ───────── */

/** 房間待審核的申請（含申請人資料），新到舊 */
export function pendingJoinRequests(s: PrototypeState, roomId: ID) {
  return s.joinRequests
    .filter((j) => j.roomId === roomId && j.status === "pending")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((j) => ({ ...j, profile: getProfile(s, j.userId) }));
}

/** 我送出的申請（還沒變成員的） */
export function myJoinRequests(s: PrototypeState) {
  return s.joinRequests
    .filter((j) => j.userId === s.currentUserId && !isMember(s, j.roomId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ───────── 小測驗／反思題（v6） ───────── */

export function roomQuizzes(s: PrototypeState, roomId: ID) {
  return s.quizzes.filter((q) => q.roomId === roomId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function quizQuestionsOf(s: PrototypeState, quizId: ID) {
  return s.quizQuestions.filter((q) => q.quizId === quizId).sort((a, b) => a.sortOrder - b.sortOrder);
}

export interface QuizScore {
  /** 已作答題數 */
  answered: number;
  /** 全部題數 */
  total: number;
  /** 選擇題答對幾題（看得到答案時才算） */
  correct: number;
  /** 選擇題題數 */
  choiceTotal: number;
  /** 交過了（至少答一題） */
  submitted: boolean;
}

export function quizScore(s: PrototypeState, quizId: ID, userId: ID = s.currentUserId): QuizScore {
  const qs = quizQuestionsOf(s, quizId);
  const mine = s.quizAnswers.filter((a) => a.quizId === quizId && a.userId === userId);
  let correct = 0;
  for (const a of mine) {
    const q = qs.find((x) => x.id === a.questionId);
    if (q?.kind === "choice" && q.correctIndex !== null && a.choice === q.correctIndex) correct++;
  }
  return {
    answered: mine.length,
    total: qs.length,
    correct,
    choiceTotal: qs.filter((q) => q.kind === "choice").length,
    submitted: mine.length > 0,
  };
}

/** 每位成員的作答狀況（房主看結果用） */
export function quizResults(s: PrototypeState, quizId: ID) {
  const quiz = s.quizzes.find((q) => q.id === quizId);
  if (!quiz) return [];
  return getRoomMembers(s, quiz.roomId).map((member) => ({ member, score: quizScore(s, quizId, member.userId) }));
}

/** 某題大家的回答（反思題看大家寫什麼；選擇題看分布） */
export function answersFor(s: PrototypeState, questionId: ID) {
  return s.quizAnswers.filter((a) => a.questionId === questionId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/* ───────── 階段回顧（每週） ───────── */

export interface WeekReview {
  /** 這週落在旅程裡的日子（週一～週日，夾在開始日與今天／結束日之間） */
  days: DateKey[];
  weekStart: DateKey;
  weekEnd: DateKey;
  /** 旅程第幾週 */
  weekNo: number;
  /** 我這週：有紀錄的天數、完成至少一個任務的天數 */
  myActiveDays: number;
  myDoneDays: number;
  /** 我每個任務這週的總量 */
  myTotals: { task: Task; total: number }[];
  /** 我這週做最多的一天（時間型任務的分鐘） */
  bestDay: { date: DateKey; minutes: number } | null;
  /** 團隊這週：每人有紀錄天數、完成天數、時間 */
  team: { member: MemberWithProfile; activeDays: number; doneDays: number; minutes: number }[];
  /** 這週的照片（公開紀錄） */
  photos: TaskRecord[];
  /** 這週大家分享的心得，愛心多的在前 */
  highlights: JournalEntry[];
  /** 這週的共同進度增加量（計入共同進度的紀錄） */
  sharedGain: number;
  /** 這週出的小測驗 */
  quizzes: ReturnType<typeof roomQuizzes>;
}

export function weekReview(s: PrototypeState, roomId: ID, anyDayInWeek: DateKey = todayKey(), userId: ID = s.currentUserId): WeekReview | null {
  const room = getRoom(s, roomId);
  if (!room) return null;
  const today = todayKey();
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  const week = weekOf(anyDayInWeek);
  const days = week.filter((d) => d >= room.startDate && d <= last);
  const inWeek = (d: DateKey) => d >= week[0] && d <= week[6];
  const recs = s.records.filter((r) => r.roomId === roomId && inWeek(r.recordDate));
  const timeTaskIds = new Set(s.tasks.filter((t) => t.roomId === roomId && t.trackingType === "time").map((t) => t.id));
  const doneOn = (uid: ID, d: DateKey) => dayStatus(s, roomId, uid, d).doneCount > 0;
  const activeOn = (uid: ID, d: DateKey) => dayStatus(s, roomId, uid, d).anyActivity;

  const myTotals = getMyTasks(s, roomId, userId)
    .filter((t) => t.trackingType !== "checklist" && t.trackingType !== "free")
    .map((task) => ({ task, total: recs.filter((r) => r.taskId === task.id && r.userId === userId).reduce((a, r) => a + r.value, 0) }))
    .filter((x) => x.total > 0);

  let bestDay: WeekReview["bestDay"] = null;
  for (const d of days) {
    const minutes = recs.filter((r) => r.userId === userId && r.recordDate === d && timeTaskIds.has(r.taskId)).reduce((a, r) => a + r.value, 0);
    if (minutes > 0 && (!bestDay || minutes > bestDay.minutes)) bestDay = { date: d, minutes };
  }

  const team = getRoomMembers(s, roomId)
    .map((member) => ({
      member,
      activeDays: days.filter((d) => activeOn(member.userId, d)).length,
      doneDays: days.filter((d) => doneOn(member.userId, d)).length,
      minutes: recs.filter((r) => r.userId === member.userId && timeTaskIds.has(r.taskId)).reduce((a, r) => a + r.value, 0),
    }))
    .sort((a, b) => b.doneDays - a.doneDays || b.minutes - a.minutes);

  const counted = new Set(getRoomTasks(s, roomId).filter((t) => t.countsTowardRoom).map((t) => t.id));
  const likeCount = (id: ID) => s.postLikes.filter((l) => l.targetKind === "journal" && l.targetId === id).length;

  return {
    days,
    weekStart: week[0],
    weekEnd: week[6],
    weekNo: journeyWeek(room, week[0] < room.startDate ? room.startDate : week[0]),
    myActiveDays: days.filter((d) => activeOn(userId, d)).length,
    myDoneDays: days.filter((d) => doneOn(userId, d)).length,
    myTotals,
    bestDay,
    team,
    photos: recs.filter((r) => r.photo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    highlights: s.journalEntries
      .filter((j) => j.roomId === roomId && j.visibility === "room" && inWeek(j.entryDate))
      .sort((a, b) => likeCount(b.id) - likeCount(a.id) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5),
    sharedGain: recs.filter((r) => counted.has(r.taskId)).reduce((a, r) => a + r.value, 0),
    quizzes: roomQuizzes(s, roomId).filter((q) => inWeek(localDateOf(q.createdAt))),
  };
}

/** 旅程有哪些週（給週次切換用），由新到舊；每項是那週的週一 */
export function journeyWeeks(s: PrototypeState, roomId: ID): DateKey[] {
  const room = getRoom(s, roomId);
  if (!room) return [];
  const today = todayKey();
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  if (last < room.startDate) return [];
  const out: DateKey[] = [];
  for (let d = weekOf(last)[0]; d >= weekOf(room.startDate)[0]; d = addDays(d, -7)) out.push(d);
  return out;
}

/** 旅程中到昨天為止「該做的一項都沒完成」的天數（休息日不算），像讀經計畫的「錯過 n 天」；跟連續天數同一套標準 */
export function missedDays(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId, today: DateKey = todayKey()): DateKey[] {
  return memo(s, `md:${roomId}:${userId}:${today}`, () => {
  const room = getRoom(s, roomId);
  if (!room) return [];
  const last = room.endDate !== null && room.endDate < today ? room.endDate : addDays(today, -1);
  const out: DateKey[] = [];
  for (let d = room.startDate, i = 0; d <= last && i < 400; d = addDays(d, 1), i++) {
    const st = dayStatus(s, roomId, userId, d);
    if (st.total > 0 && st.doneCount === 0 && !st.resting) out.push(d);
  }
  return out;
  });
}

/* ───────── 封鎖與檢舉（v14）：只影響「看得到的照片與文字」，不影響進度計算 ───────── */

/** 雙向封鎖的人（我封鎖的＋封鎖我的） */
export function hiddenUsers(s: PrototypeState): Set<ID> {
  return memo(s, "hidden-users", () => {
    const set = new Set<ID>(s.hiddenUserIds ?? []);
    for (const b of s.blocks ?? []) if (b.blockerId === s.currentUserId) set.add(b.blockedId);
    set.delete(s.currentUserId);
    return set;
  });
}

/** 我封鎖了這個人嗎（「已封鎖的人」、個人頁的按鈕用） */
export function iBlocked(s: PrototypeState, userId: ID): boolean {
  return (s.blocks ?? []).some((b) => b.blockerId === s.currentUserId && b.blockedId === userId);
}

/** 我檢舉過的貼文／留言 id（送出後馬上對自己隱藏） */
export function reportedIds(s: PrototypeState): Set<ID> {
  return memo(s, "reported", () => {
    const set = new Set((s.reports ?? []).filter((r) => r.targetType === "post" || r.targetType === "comment").map((r) => r.targetId));
    // 房主隱藏的照片／留言／訊息（被多人檢舉時伺服器也會自動隱藏）
    for (const x of s.records) if (x.hiddenAt) set.add(x.id);
    for (const x of s.journalEntries) if (x.hiddenAt) set.add(x.id);
    for (const x of s.postComments ?? []) if (x.hiddenAt) set.add(x.id);
    for (const x of s.messages) if (x.hiddenAt) set.add(x.id);
    return set;
  });
}

/** 我封鎖的人（新到舊，附個人資料） */
export function myBlockedPeople(s: PrototypeState) {
  return (s.blocks ?? [])
    .filter((b) => b.blockerId === s.currentUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => ({ ...b, profile: getProfile(s, b.blockedId) }));
}

/* ───────── 快門動態（v8）：像 Locket 的照片串 ───────── */

export interface FeedPost {
  kind: PostKind;
  id: ID;
  roomId: ID;
  userId: ID;
  createdAt: ISOTime;
  date: DateKey;
  /** 主照片（計時紀錄是抵達照）；沒有照片的貼文不會出現在動態 */
  photo: string;
  caption: string;
  /** 計時紀錄：出發照與出發那句話 */
  startPhoto: string | null;
  startCaption: string;
  task: Task | null;
  /** 計時紀錄的分鐘數 */
  minutes: number | null;
}

/** 照片動態：我所有房間（或指定房間）裡大家分享的照片，新到舊 */
export function snapFeed(s: PrototypeState, roomId?: ID): FeedPost[] {
  return memo(s, `sf:${roomId ?? ""}`, () => {
  const myRooms = new Set(s.members.filter((m) => m.userId === s.currentUserId).map((m) => m.roomId));
  const hidden = hiddenUsers(s);
  const reported = reportedIds(s);
  const inScope = (rid: ID) => (roomId ? rid === roomId : myRooms.has(rid));
  const posts: FeedPost[] = [];
  const taskById = new Map(s.tasks.map((t) => [t.id, t]));
  for (const r of s.records) {
    if (!inScope(r.roomId) || !(r.photo || r.startPhoto) || hidden.has(r.userId) || reported.has(r.id)) continue;
    const task = taskById.get(r.taskId) ?? null;
    if (task?.isPrivate && task.ownerId !== s.currentUserId) continue;
    posts.push({
      kind: "record",
      id: r.id,
      roomId: r.roomId,
      userId: r.userId,
      createdAt: r.createdAt,
      date: r.recordDate,
      photo: (r.photo || r.startPhoto)!,
      caption: r.photo ? r.note : r.startNote ?? "",
      startPhoto: r.photo ? (r.startPhoto ?? null) : null,
      startCaption: r.photo ? (r.startNote ?? "") : "",
      task,
      minutes: r.recordSource === "timer" ? r.value : null,
    });
  }
  for (const j of s.journalEntries) {
    if (!inScope(j.roomId) || !j.photo || hidden.has(j.userId) || reported.has(j.id)) continue;
    if (j.visibility !== "room" && j.userId !== s.currentUserId) continue;
    posts.push({
      kind: "journal",
      id: j.id,
      roomId: j.roomId,
      userId: j.userId,
      createdAt: j.createdAt,
      date: j.entryDate,
      photo: j.photo,
      caption: j.content === "📷" ? "" : j.content,
      startPhoto: null,
      startCaption: "",
      task: j.taskId ? (s.tasks.find((t) => t.id === j.taskId) ?? null) : null,
      minutes: null,
    });
  }
  return posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

/** 表情回應彙總：[{ emoji, count, mine }]，多的在前 */
export function reactionsOf(s: PrototypeState, kind: PostKind, targetId: ID) {
  const map = new Map<string, { emoji: string; count: number; mine: boolean; userIds: ID[] }>();
  for (const l of likesIndex(s).get(`${kind}|${targetId}`) ?? NONE) {
    const e = l.emoji || "❤️";
    const cur = map.get(e) ?? { emoji: e, count: 0, mine: false, userIds: [] };
    cur.count++;
    cur.userIds.push(l.userId);
    if (l.userId === s.currentUserId) cur.mine = true;
    map.set(e, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

/** 我現在進行中的計時（拍照開始的那段） */
export function mySession(s: PrototypeState) {
  return s.sessions.find((x) => x.userId === s.currentUserId) ?? null;
}
