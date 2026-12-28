/**
 * 所有寫入動作的「本地邏輯」（驗證＋算出下一個 state）。示範模式與正式模式共用：
 * - 示範模式：commit 直接存 localStorage（Phase 1 行為不變）。
 * - 正式模式：commit 先樂觀更新，再由 live-sync 把差異寫回 Supabase；RPC 動作另外包裝（見 live-sync.ts）。
 */
import { deviceTimeZone, effectiveTimeZone, isValidTimeZone, todayKey } from "../dates";
import { isFrameId } from "../frames";
import { activeRoomCount, canJoinAnotherRoom, limitsOf, myLimits, ROOM_LIMIT_MESSAGE } from "../plans";
import { checklistFor, getRoom, getTask, isAdmin, itemDoneOn, personalTarget, recordsFor, roomProgress, sessionElapsedSeconds } from "../selectors";
import { getPlatform } from "../platform";
import { DEFAULT_NUDGE } from "./nudge-text";
import { normalizeEmoji } from "./mappers";
import type {
  ActivityLog,
  AppNotification,
  ChatMessage,
  ChecklistItem,
  CoverKey,
  DateKey,
  GoalMode,
  GoalType,
  InputMode,
  ID,
  JournalEntry,
  JournalVisibility,
  PublicRoom,
  Quiz,
  QuizAnswer,
  QuizQuestion,
  QuizQuestionKind,
  Visibility,
  MissionField,
  NotifyPrefs,
  PostComment,
  PostKind,
  Profile,
  PrototypeState,
  Report,
  ReportReason,
  ReportTargetType,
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

/**
 * 和資料庫 check constraint 一致的長度上限（supabase/migrations）。
 * 前端先擋／先截，不然正式模式送出才被資料庫拒絕，使用者只看到「同步失敗」。
 */
export const LIMITS = {
  taskTitle: 60,
  itemTitle: 100,
  recordNote: 500,
  recordValue: 100_000,
  journal: 5000,
  quizPrompt: 300,
} as const;

/** 表情回應：只留第一個「字」（含膚色、ZWJ 組合的表情），資料庫上限 16 個字元 */


export function firstGrapheme(text: string): string {
  const t = text.trim();
  if (!t) return "";
  try {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const first = seg.segment(t)[Symbol.iterator]().next().value?.segment ?? "";
    return normalizeEmoji([...first].length <= 16 ? first : [...first].slice(0, 1).join(""));
  } catch {
    // 沒有 Intl.Segmenter（Android 的 Hermes）：自己把後面接著的變體選擇符、膚色、ZWJ 組合、國旗、keycap 一起算進同一個字。
    // 以前只取第一個字元，「❤️」會變成「❤」→ 按愛心卻跑到第三格、再點才回到第一格。
    const cps = [...t];
    let out = cps[0];
    let i = 1;
    const isRI = (c: string) => /[\u{1F1E6}-\u{1F1FF}]/u.test(c);
    if (isRI(out) && cps[1] && isRI(cps[1])) return normalizeEmoji(out + cps[1]);
    while (i < cps.length) {
      const c = cps[i];
      if (/[\uFE0E\uFE0F\u20E3\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]/u.test(c)) {
        out += c;
        i++;
      } else if (c === "\u200D" && cps[i + 1]) {
        out += c + cps[i + 1];
        i += 2;
      } else break;
    }
    return normalizeEmoji(out);
  }
}

/** 示範模式的 id（Phase 1 原樣） */
export const demoUid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const nowIso = () => new Date().toISOString();

/** 暫停／繼續的時間：沒給＝現在；夾在 [這段開始, 現在]（不讓累積變負、不跑到未來）。回傳 ms */
export function clampAt(at: string | null | undefined, notBefore: string | null | undefined): number {
  const now = Date.now();
  const t = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t)) return now;
  const lo = notBefore ? Date.parse(notBefore) : -Infinity;
  return Math.min(now, Math.max(t, Number.isFinite(lo) ? lo : -Infinity));
}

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
  /** 數量型：amount（這次做了多少）或 cumulative（做到第幾） */
  inputMode?: InputMode;
  /** 只有這些星期（0＝週日）；空＝每天 */
  scheduleDays?: number[];
  /** 一週 N 天 */
  timesPerWeek?: number | null;
  /** 打勾型（數量型、目標 1） */
  simpleCheck?: boolean;
  /** checklist 型：項目每天重新打勾（每日清單） */
  checklistDaily?: boolean;
  /** 只在這一天（像課表） */
  onlyDate?: DateKey | null;
  /** 私人小任務：只有自己看得到（只能用在個人任務） */
  isPrivate?: boolean;
}

/** 結束計時時一起留下的東西 */
export interface FinishTimerOptions {
  note?: string;
  photo?: string | null;
  /** true：備註／照片存成私人心得（只有自己看得到），紀錄本身不帶備註 */
  privateNote?: boolean;
  /** 這段時間也算進這些時間型任務（例如讀書同時算「專注」） */
  alsoTaskIds?: ID[];
}

/** 房主可修改的房間設定 */
export interface RoomSettingsPatch {
  name?: string;
  description?: string;
  cover?: CoverKey;
  coverPhoto?: string | null;
  startDate?: DateKey;
  endDate?: DateKey | null;
  endsOnGoal?: boolean;
  goalMode?: GoalMode;
  goalUnit?: string;
  goalTarget?: number;
  memberLimit?: number;
  /** 特別房間主題（拍拍 Plus）；null＝一般 */
  theme?: string | null;
  /** public：會出現在「探索」，別人可以申請加入（房主核可） */
  visibility?: Visibility;
}

export interface NewQuizInput {
  roomId: ID;
  title: string;
  description?: string;
  /** 截止日（含）；null／不給＝不截止 */
  closesOn?: DateKey | null;
  questions: { kind: QuizQuestionKind; prompt: string; options?: string[]; correctIndex?: number | null }[];
}

export interface TaskPatch {
  title?: string;
  description?: string;
  targetValue?: number;
  targetPeriod?: TargetPeriod;
  unit?: string;
  countsTowardRoom?: boolean;
  inputMode?: InputMode;
  scheduleDays?: number[];
  timesPerWeek?: number | null;
  simpleCheck?: boolean;
  onlyDate?: DateKey | null;
  isPrivate?: boolean;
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
  /** null = 不設期限 */
  endDate: DateKey | null;
  endsOnGoal: boolean;
  goalMode: GoalMode;
  coverPhoto?: string | null;
  goalType: GoalType;
  /** total：共同總量；per_member：每人的量；individual／none：不使用（填 1） */
  goalUnit: string;
  goalTarget: number;
  memberLimit: number;
  /** 特別房間主題（拍拍 Plus）；null／不給＝一般 */
  theme?: string | null;
  tasks: NewTaskInput[];
}

/** 可以被房主隱藏的內容 */
export type ModerationKind = "record" | "journal" | "comment" | "message";

export interface PrototypeActions {
  /* 計時（PRD §6.1） */
  /** opts：出發照與一句話（拍照開始計時） */
  startTimer(roomId: ID, taskId: ID, opts?: { photo?: string | null; note?: string }): Result;
  /**
   * at（選填）：暫停／繼續「發生的時間」（ISO，和 state.sessions 同一個時鐘）。給番茄鐘補算用：
   * App 在背景時專注時間到了，回前景才補暫停，時間要算在那一刻（不能早於這段開始、不能晚於現在）。
   */
  pauseTimer(at?: string): Result;
  resumeTimer(at?: string): Result;
  /** 結束並存成一筆紀錄；回傳存下的分鐘數 */
  finishTimer(opts?: FinishTimerOptions): Result & { minutes?: number; recordId?: ID };
  cancelTimer(): Result;
  /* 紀錄 */
  /** photo：照片參照（先用 lib/photos.ts 的 uploadPhoto 上傳取得） */
  addRecord(input: { roomId: ID; taskId: ID; value: number; date?: DateKey; note?: string; photo?: string | null; source: TaskRecord["recordSource"] }): Result;
  /**
   * 一次補登多天。cumulative = true 時 value 是「做到第幾」（例如讀到第 56 頁），
   * 依日期排序後逐筆換算成當天的量；換算後 ≤ 0 的那筆會被略過並回報。
   */
  addRecords(input: {
    roomId: ID;
    taskId: ID;
    entries: { date: DateKey; value: number; note?: string }[];
    cumulative?: boolean;
    source?: TaskRecord["recordSource"];
  }): Result & { added?: number; skipped?: DateKey[] };
  /** 修改自己的個人資料 */
  updateProfile(patch: {
    displayName?: string;
    avatarTone?: Profile["avatarTone"];
    avatarPhoto?: string | null;
    bio?: string;
    nudgeGapSeconds?: number;
    nudgePush?: boolean;
    /** IANA 時區；null＝跟著裝置 */
    timezone?: string | null;
    /** 我的相框（Plus）；null＝不用 */
    frame?: string | null;
  }): Result;
  updateRecord(recordId: ID, patch: { value?: number; note?: string; photo?: string | null }): Result;
  deleteRecord(recordId: ID): Result;
  /* Checklist（PRD §6.3） */
  toggleChecklistItem(itemId: ID): Result;
  /** 每日清單：勾／取消某天（預設今天） */
  toggleDailyCheck(itemId: ID, date?: DateKey): Result;
  /** 打勾型任務：今天（或某天）完成／取消 */
  toggleSimpleCheck(taskId: ID, date?: DateKey): Result;
  /** daily 不給時跟同任務其他項目一樣；planDate 給了就只出現在那天（每日計畫，自動是每日勾選） */
  addChecklistItem(taskId: ID, title: string, shared: boolean, daily?: boolean, planDate?: DateKey | null): Result;
  /** 一次加入多天的計畫項目（例如貼上整份讀經進度） */
  addPlanItems(taskId: ID, items: { date: DateKey; title: string }[], shared: boolean): Result & { added?: number };
  /** 改計畫項目的日期（null＝改成每天都有） */
  setChecklistItemDate(itemId: ID, planDate: DateKey | null): Result;
  renameChecklistItem(itemId: ID, title: string): Result;
  deleteChecklistItem(itemId: ID): Result;
  /* 日誌（PRD §10） */
  saveJournal(input: { id?: ID; roomId: ID; entryDate: DateKey; content: string; visibility: JournalVisibility; photo?: string | null; taskId?: ID | null }): Result;
  /* 貼文互動（日誌心得、行動紀錄） */
  toggleLike(roomId: ID, kind: PostKind, targetId: ID): Result;
  /** 表情回應：同一個表情再按一次取消；換表情就替換 */
  react(roomId: ID, kind: PostKind, targetId: ID, emoji: string): Result;
  addComment(roomId: ID, kind: PostKind, targetId: ID, content: string): Result;
  deleteComment(commentId: ID): Result;
  deleteJournal(id: ID): Result;
  /* 互動 */
  sendReaction(input: { roomId: ID; targetUserId: ID; activityId: ID | null; type: ReactionType }): Result;
  setRestToday(roomId: ID, resting: boolean): Result;
  /* 房間 */
  createRoom(input: CreateRoomInput): Result & { roomId?: ID };
  /** 正式模式要問伺服器，所以回傳 Promise（示範模式也包成 Promise） */
  joinRoom(code: string): Promise<JoinResult>;
  updateMission(roomId: ID, patch: Partial<Record<MissionField, string>>): Result;
  /** personal = true：成員自己的個人任務（任何成員都可以加）；false：共同任務（只有房主） */
  addTask(roomId: ID, input: NewTaskInput, personal?: boolean): Result;
  updateTask(taskId: ID, patch: TaskPatch): Result;
  deleteTask(taskId: ID): Result;
  /** 設定自己在某任務的個人目標（各自目標模式用） */
  setPersonalGoal(taskId: ID, targetValue: number): Result;
  updateRoomSettings(roomId: ID, patch: RoomSettingsPatch): Result;
  endJourney(roomId: ID): Result;
  /* 聊天室 */
  sendMessage(roomId: ID, content: string, photo?: string | null): Result;
  deleteMessage(messageId: ID): Result;
  /* 提醒與通知 */
  /** 敲一下夥伴（同一人 10 分鐘內只能敲一次） */
  nudge(roomId: ID, targetUserId: ID, body?: string): Result;
  markNotificationsRead(ids?: ID[]): Result;
  setNotifyPrefs(roomId: ID, prefs: Partial<NotifyPrefs>): Result;
  /** 每日提醒時間 "HH:MM"；null＝關閉 */
  setReminder(roomId: ID, time: string | null): Result;
  /* 探索公開房間與加入申請 */
  /** 公開、進行中的房間（含我跟它的關係） */
  fetchPublicRooms(): Promise<PublicRoom[]>;
  requestJoin(roomId: ID, message?: string): Promise<Result>;
  cancelJoinRequest(requestId: ID): Result;
  /** 房主核可／婉拒 */
  decideJoinRequest(requestId: ID, approve: boolean): Result;
  /* 階段回顧：小測驗／反思題 */
  createQuiz(input: NewQuizInput): Result & { quizId?: ID };
  /** 一次交出整份；每題只能答一次 */
  submitQuiz(quizId: ID, answers: { questionId: ID; choice?: number | null; text?: string }[]): Result;
  deleteQuiz(quizId: ID): Result;
  /* 房間收納 */
  /** 封存／取消封存（只影響我的列表） */
  archiveRoom(roomId: ID, archived: boolean): Result;
  /** 退出房間（房主不能退出，要刪除房間） */
  leaveRoom(roomId: ID): Result;
  /** 房主刪除整個房間（所有人的紀錄都會刪掉） */
  deleteRoom(roomId: ID): Result;
  /* 房主管理 */
  /** 房主把人移出房間；ban＝之後不能再用邀請碼或申請加入 */
  removeMember(roomId: ID, userId: ID, ban: boolean): Result;
  /** 房主隱藏／取消隱藏一張照片、留言或聊天訊息（大家都看不到） */
  hideContent(kind: ModerationKind, id: ID, hidden: boolean): Result;
  /* 安全（v14） */
  /** 封鎖：看不到對方的照片、留言、限時動態，對方也不能敲我 */
  blockUser(userId: ID): Result;
  unblockUser(userId: ID): Result;
  /** 檢舉；被檢舉的內容馬上對自己隱藏。alsoBlock：順便封鎖作者 */
  report(input: ReportInput): Result;
  /** 評分／意見回饋／回報問題 */
  submitFeedback(input: FeedbackInput): Promise<Result>;
  /** 刪除帳號與所有資料（正式模式完成後會登出）；示範模式＝重設示範資料 */
  deleteAccount(): Promise<Result>;
  /* Prototype 工具 */
  resetPrototype(): void;
}

export interface ReportInput {
  targetType: ReportTargetType;
  targetId: ID;
  targetUserId: ID | null;
  roomId: ID | null;
  reason: ReportReason;
  note?: string;
  alsoBlock?: boolean;
}

export interface FeedbackInput {
  kind: "rating" | "feedback" | "bug";
  stars?: number | null;
  message?: string;
  /** 截圖（照片參照） */
  photo?: string | null;
}

/** 意見回饋附帶的版本與平台（不收集其他裝置資訊） */
// 版本與平台由各端注入（見 ../platform.ts）；網頁的 APP_VERSION／appPlatform 定義在 src/lib/store/actions.ts

/** 檢查回饋內容（兩種模式共用） */
export function checkFeedback(input: FeedbackInput): string | null {
  const msg = (input.message ?? "").trim();
  if (input.kind === "rating" && !(input.stars && input.stars >= 1 && input.stars <= 5)) return "選幾顆星吧。";
  if (input.kind !== "rating" && !msg) return "寫一點內容再送出。";
  if (msg.length > 2000) return "最多 2000 個字。";
  return null;
}

/** 本地邏輯版本：joinRoom 同步回傳（示範模式直接用；正式模式改走 RPC） */
export type BaseActions = Omit<PrototypeActions, "joinRoom" | "resetPrototype" | "fetchPublicRooms" | "requestJoin"> & {
  joinRoom(code: string): Result & { roomId?: ID };
  /** 本地版（示範模式）：從快照算公開房間 */
  fetchPublicRooms(): Promise<PublicRoom[]>;
  requestJoin(roomId: ID, message?: string): Promise<Result>;
};

export interface BuildOptions {
  /** 示範模式：demoUid；正式模式：crypto.randomUUID() */
  newId(prefix: string): string;
  /** 建立房間時的邀請碼（正式模式由伺服器產生，本地先放 "------"） */
  inviteCode(): string;
  /** 是否在本地寫入共同使命修改紀錄（正式模式由 trigger 寫，本地不寫以免重複） */
  localRevisions: boolean;
  /** 達標自動結束旅程是否在本地處理（正式模式由資料庫 trigger 處理） */
  localAutoEnd: boolean;
  /** 示範模式：送出加入申請幾秒後模擬房主核可 */
  demoAutoApproveMs?: number;
}

export const DEFAULT_PREFS: NotifyPrefs = { started: true, done: true, chat: true };

/** 新成員資格、每日提醒用的時區：我在設定裡選的，沒選就用裝置的 */
export const localTz = () => effectiveTimeZone();

/** 排程欄位正規化：一週 N 天時不用 scheduleDays；星期去重排序 */
export function scheduleOf(x: { scheduleDays?: number[]; timesPerWeek?: number | null; simpleCheck?: boolean; onlyDate?: DateKey | null }) {
  if (x.onlyDate) return { scheduleDays: [], timesPerWeek: null, simpleCheck: !!x.simpleCheck, onlyDate: x.onlyDate };
  const timesPerWeek = x.timesPerWeek && x.timesPerWeek >= 1 && x.timesPerWeek <= 7 ? Math.round(x.timesPerWeek) : null;
  const days = timesPerWeek ? [] : [...new Set((x.scheduleDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  return { scheduleDays: days.length === 7 ? [] : days, timesPerWeek, simpleCheck: !!x.simpleCheck, onlyDate: null };
}

export const demoBuildOptions: BuildOptions = {
  newId: demoUid,
  inviteCode: () => Math.random().toString(36).slice(2, 8).toUpperCase(),
  localRevisions: true,
  localAutoEnd: true,
  demoAutoApproveMs: 4000,
};

export function buildBaseActions(
  get: () => PrototypeState,
  commit: (next: PrototypeState) => void,
  opts: BuildOptions,
): BaseActions {
  const uid = opts.newId;
  const me = () => get().currentUserId;

  // 私人小任務：不產生大家看得到的動態（新增的動態若是在講我的私人任務就拿掉）
  const rawCommit = commit;
  commit = (next: PrototypeState) => {
    const prev = get();
    if (next.activities === prev.activities || next.activities.length <= prev.activities.length) return rawCommit(next);
    const privateTitles = new Map<string, Set<string>>();
    for (const t of next.tasks) {
      if (!t.isPrivate) continue;
      if (!privateTitles.has(t.roomId)) privateTitles.set(t.roomId, new Set());
      privateTitles.get(t.roomId)!.add(t.title);
    }
    if (!privateTitles.size) return rawCommit(next);
    const known = new Set(prev.activities.map((a) => a.id));
    const activities = next.activities.filter((a) => {
      if (known.has(a.id)) return true;
      const title = typeof a.metadata?.taskTitle === "string" ? a.metadata.taskTitle : null;
      return !(title && privateTitles.get(a.roomId)?.has(title));
    });
    rawCommit(activities.length === next.activities.length ? next : { ...next, activities });
  };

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
    let out: PrototypeState = { ...next, activities: [...next.activities, ...logs] };
    const room = getRoom(next, roomId);
    if (opts.localAutoEnd && crossed.includes(1) && room?.endsOnGoal && room.status === "active") {
      out = {
        ...out,
        rooms: out.rooms.map((r) => (r.id === roomId ? { ...r, status: "ended" } : r)),
        sessions: out.sessions.filter((x) => x.roomId !== roomId),
        activities: [...out.activities, { id: uid("a"), roomId, userId, activityType: "journey_ended", metadata: { reason: "goal" }, createdAt: nowIso() }],
      };
    }
    return out;
  };

  /** 這筆紀錄讓今天剛好達標 → 寫一筆「今日達標」動態（會通知夥伴） */
  const withDailyDone = (prev: PrototypeState, next: PrototypeState, taskId: ID, userId: ID, date: DateKey): PrototypeState => {
    const task = getTask(next, taskId);
    if (!task || task.trackingType === "free" || task.trackingType === "checklist") return next;
    const target = personalTarget(next, task, userId);
    if (!(target > 0) || date !== todayKey()) return next;
    const before = recordsFor(prev, { taskId, userId, date }).reduce((a, r) => a + r.value, 0);
    const after = recordsFor(next, { taskId, userId, date }).reduce((a, r) => a + r.value, 0);
    if (before >= target || after < target) return next;
    return { ...next, activities: [...next.activities, activity(task.roomId, userId, "daily_done", { taskTitle: task.title })] };
  };

  const activity = (roomId: ID, userId: ID, activityType: ActivityLog["activityType"], metadata: ActivityLog["metadata"] = {}): ActivityLog => {
    return { id: uid("a"), roomId, userId, activityType, metadata, createdAt: nowIso() };
  };

  const taskOf = (s: PrototypeState, taskId: ID) => s.tasks.find((t) => t.id === taskId);
  const isAdminOf = (s: PrototypeState, roomId: ID) => s.members.some((m) => m.roomId === roomId && m.userId === me() && m.role === "admin");
  /** 共同任務：房主；個人任務：本人 */
  const canEditTask = (s: PrototypeState, t: Task) => (t.ownerId === null ? isAdminOf(s, t.roomId) : t.ownerId === me());

  /** 清單項目：共同的只有房主能改；個人的只有自己 */
  const canEditItem = (s: PrototypeState, itemId: ID) => {
    const item = s.checklistItems.find((c) => c.id === itemId);
    if (!item) return false;
    const t = taskOf(s, item.taskId);
    if (!t) return false;
    return item.userId ? item.userId === me() : isAdminOf(s, t.roomId);
  };

  /** 把一個房間的所有資料從快照拿掉（刪房） */
  const withoutRoom = (s: PrototypeState, roomId: ID): PrototypeState => {
    const taskIds = new Set(s.tasks.filter((t) => t.roomId === roomId).map((t) => t.id));
    return {
      ...s,
      rooms: s.rooms.filter((r) => r.id !== roomId),
      members: s.members.filter((m) => m.roomId !== roomId),
      tasks: s.tasks.filter((t) => t.roomId !== roomId),
      personalGoals: s.personalGoals.filter((g) => !taskIds.has(g.taskId)),
      sessions: s.sessions.filter((x) => x.roomId !== roomId),
      records: s.records.filter((r) => r.roomId !== roomId),
      checklistItems: s.checklistItems.filter((c) => !taskIds.has(c.taskId)),
      checklistChecks: s.checklistChecks.filter((c) => c.roomId !== roomId),
      journalEntries: s.journalEntries.filter((j) => j.roomId !== roomId),
      activities: s.activities.filter((a) => a.roomId !== roomId),
      reactions: s.reactions.filter((r) => r.roomId !== roomId),
      missionRevisions: s.missionRevisions.filter((m) => m.roomId !== roomId),
      messages: s.messages.filter((m) => m.roomId !== roomId),
      notifications: s.notifications.filter((n) => n.roomId !== roomId),
      postLikes: s.postLikes.filter((l) => l.roomId !== roomId),
      postComments: s.postComments.filter((c) => c.roomId !== roomId),
      joinRequests: s.joinRequests.filter((j) => j.roomId !== roomId),
      quizzes: s.quizzes.filter((q) => q.roomId !== roomId),
      quizQuestions: s.quizQuestions.filter((q) => q.roomId !== roomId),
      quizAnswers: s.quizAnswers.filter((a) => a.roomId !== roomId),
    };
  };

  /** 審核加入申請（本地）：通過就加成員＋動態＋通知申請人 */
  const approveLocally = (s: PrototypeState, requestId: ID, approve: boolean): PrototypeState => {
    const j = s.joinRequests.find((x) => x.id === requestId)!;
    const room = getRoom(s, j.roomId)!;
    const time = nowIso();
    let next: PrototypeState = {
      ...s,
      joinRequests: s.joinRequests.map((x) => (x.id === requestId ? { ...x, status: approve ? "approved" : "rejected", decidedAt: time } : x)),
      notifications: [
        ...s.notifications,
        {
          id: uid("n"),
          roomId: j.roomId,
          senderId: null,
          targetUserId: j.userId,
          kind: "nudge",
          topic: approve ? "join_approved" : "join_rejected",
          body: approve ? `你已經加入「${room.name}」，一起出發吧！` : `「${room.name}」這次沒有通過你的加入申請。`,
          createdAt: time,
          readAt: null,
        },
      ],
    };
    if (approve && !next.members.some((m) => m.roomId === j.roomId && m.userId === j.userId)) {
      next = {
        ...next,
        members: [
          ...next.members,
          { id: uid("m"), roomId: j.roomId, userId: j.userId, role: "member", joinedAt: time, restDates: [], notifyPrefs: { ...DEFAULT_PREFS }, reminderTime: null, reminderTz: localTz(), archivedAt: null },
        ],
        activities: [...next.activities, { id: uid("a"), roomId: j.roomId, userId: j.userId, activityType: "joined", metadata: {}, createdAt: time }],
      };
    }
    return next;
  };

  return {
    startTimer(roomId, taskId, opts = {}) {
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
          {
            id: uid("session"),
            roomId,
            taskId,
            userId: me(),
            startTime: start,
            resumedAt: start,
            accumulatedSeconds: 0,
            status: "running",
            startPhoto: opts.photo ?? null,
            startNote: (opts.note ?? "").trim().slice(0, 80),
          },
        ],
        activities: [
          ...s.activities,
          activity(roomId, me(), "task_started", opts.note?.trim() ? { taskTitle: t.title, note: opts.note.trim().slice(0, 80) } : { taskTitle: t.title }),
        ],
      });
      return ok;
    },
    pauseTimer(at) {
      const s = get();
      const cur = s.sessions.find((x) => x.userId === me());
      if (!cur || cur.status !== "running") return fail("沒有進行中的計時。");
      const when = clampAt(at, cur.resumedAt);
      const paused = { ...cur, accumulatedSeconds: sessionElapsedSeconds(cur, new Date(when)), resumedAt: null, status: "paused" as const };
      commit({ ...s, sessions: s.sessions.map((x) => (x.id === cur.id ? paused : x)) });
      return ok;
    },
    resumeTimer(at) {
      const s = get();
      const cur = s.sessions.find((x) => x.userId === me());
      if (!cur || cur.status !== "paused") return fail("沒有暫停中的計時。");
      const when = new Date(clampAt(at, null)).toISOString();
      commit({ ...s, sessions: s.sessions.map((x) => (x.id === cur.id ? { ...x, status: "running", resumedAt: when } : x)) });
      return ok;
    },
    finishTimer(opts = {}) {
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
      const isPrivate = !!opts.privateNote;
      // 公開的備註存在紀錄上（資料庫上限 500 字）；私人心得存成日誌（上限 5000）
      const note = (opts.note ?? "").trim().slice(0, isPrivate ? LIMITS.journal : LIMITS.recordNote);
      const photo = opts.photo ?? null;
      const date = todayKey(new Date(cur.startTime));
      const time = nowIso();
      const record: TaskRecord = {
        id: uid("r"),
        roomId: cur.roomId,
        taskId: cur.taskId,
        userId: me(),
        value: minutes,
        recordDate: date,
        note: isPrivate ? "" : note,
        photo: isPrivate ? null : photo,
        recordSource: "timer",
        startPhoto: cur.startPhoto ?? null,
        startNote: cur.startNote ?? "",
        createdAt: time,
      };
      const also = (opts.alsoTaskIds ?? [])
        .map((id) => taskOf(s, id))
        .filter((x): x is Task => !!x && x.id !== cur.taskId && x.roomId === cur.roomId && x.trackingType === "time");
      const extra: TaskRecord[] = also.map((x) => ({ ...record, id: uid("r"), taskId: x.id, note: "", photo: null, startPhoto: null, startNote: "" }));
      const journal: JournalEntry[] =
        isPrivate && (note || photo)
          ? [{ id: uid("j"), roomId: cur.roomId, userId: me(), entryDate: date, content: note || "📷", visibility: "private", photo, taskId: cur.taskId, createdAt: time, updatedAt: time }]
          : [];
      let next: PrototypeState = {
        ...s,
        sessions: rest,
        records: [...s.records, record, ...extra],
        journalEntries: [...s.journalEntries, ...journal],
        activities: [
          ...s.activities,
          activity(cur.roomId, me(), "record_added", { taskTitle: also.length ? `${t.title}＋${also.map((x) => x.title).join("、")}` : t.title, value: Math.round(minutes), unit: "分鐘" }),
        ],
      };
      for (const x of [t, ...also]) next = withDailyDone(s, next, x.id, me(), date);
      commit(withMilestone(s, next, cur.roomId, me()));
      return { ok: true, minutes, recordId: record.id };
    },
    cancelTimer() {
      const s = get();
      commit({ ...s, sessions: s.sessions.filter((x) => x.userId !== me()) });
      return ok;
    },

    addRecord({ roomId, taskId, value, date, note = "", photo = null, source }) {
      const s = get();
      const t = taskOf(s, taskId);
      if (!t) return fail("找不到任務。");
      if (getRoom(s, roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (t.trackingType !== "free" && (!Number.isFinite(value) || value <= 0)) return fail("請輸入大於 0 的數字。");
      if (t.trackingType === "time" && value > 24 * 60) return fail("一次最多記 24 小時。");
      if (value > LIMITS.recordValue) return fail("數字太大了。");
      if (t.trackingType === "free" && !note.trim() && !photo) return fail("寫一句或拍張照吧。");
      const record: TaskRecord = {
        id: uid("r"),
        roomId,
        taskId,
        userId: me(),
        value: t.trackingType === "free" ? 0 : value,
        recordDate: date ?? todayKey(),
        note: note.trim().slice(0, LIMITS.recordNote),
        photo,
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
      commit(withMilestone(s, withDailyDone(s, next, taskId, me(), record.recordDate), roomId, me()));
      return ok;
    },
    updateRecord(recordId, patch) {
      const s = get();
      const r = s.records.find((x) => x.id === recordId);
      if (!r) return fail("找不到紀錄。");
      if (r.userId !== me()) return fail("只能修改自己的紀錄。");
      if (getRoom(s, r.roomId)?.status === "ended") return fail("旅程已經結束，紀錄不能再改了。");
      if (patch.value !== undefined && (!Number.isFinite(patch.value) || patch.value <= 0)) return fail("請輸入大於 0 的數字。");
      if (patch.value !== undefined && patch.value > LIMITS.recordValue) return fail("數字太大了。");
      const clean = patch.note === undefined ? patch : { ...patch, note: patch.note.trim().slice(0, LIMITS.recordNote) };
      commit({ ...s, records: s.records.map((x) => (x.id === recordId ? { ...x, ...clean } : x)) });
      return ok;
    },
    deleteRecord(recordId) {
      const s = get();
      const r = s.records.find((x) => x.id === recordId);
      if (!r) return fail("找不到紀錄。");
      if (r.userId !== me()) return fail("只能刪除自己的紀錄。");
      if (getRoom(s, r.roomId)?.status === "ended") return fail("旅程已經結束，紀錄不能再刪了。");
      commit({ ...s, records: s.records.filter((x) => x.id !== recordId) });
      return ok;
    },

    toggleChecklistItem(itemId) {
      const s = get();
      const item = s.checklistItems.find((c) => c.id === itemId);
      if (!item) return fail("找不到項目。");
      if (item.userId && item.userId !== me()) return fail("這是別人的項目。");
      const t = taskOf(s, item.taskId)!;
      if (getRoom(s, t.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      const done = !item.isCompleted;
      const updated: ChecklistItem = { ...item, isCompleted: done, completedAt: done ? nowIso() : null, completedBy: done ? me() : null };
      let next: PrototypeState = { ...s, checklistItems: s.checklistItems.map((c) => (c.id === itemId ? updated : c)) };
      if (done) next = { ...next, activities: [...next.activities, activity(t.roomId, me(), "task_completed", { taskTitle: item.title })] };
      commit(withMilestone(s, next, t.roomId, me()));
      return ok;
    },
    toggleDailyCheck(itemId, date = todayKey()) {
      const s = get();
      const item = s.checklistItems.find((c) => c.id === itemId);
      if (!item) return fail("找不到項目。");
      if (!item.isDaily) return fail("這不是每日清單的項目。");
      if (item.userId && item.userId !== me()) return fail("這是別人的項目。");
      if (date > todayKey()) return fail("不能勾未來的日期。");
      const t = taskOf(s, item.taskId)!;
      if (getRoom(s, t.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      const existing = s.checklistChecks.find((c) => c.itemId === itemId && c.userId === me() && c.checkDate === date);
      if (existing) {
        commit({ ...s, checklistChecks: s.checklistChecks.filter((c) => c.id !== existing.id) });
        return ok;
      }
      let next: PrototypeState = {
        ...s,
        checklistChecks: [...s.checklistChecks, { id: uid("ck"), roomId: t.roomId, itemId, userId: me(), checkDate: date }],
      };
      const items = checklistFor(next, t, me(), date);
      const allBefore = items.every((i) => itemDoneOn(s, i, me(), date));
      const allAfter = items.every((i) => itemDoneOn(next, i, me(), date));
      if (allAfter && !allBefore && date === todayKey()) {
        next = { ...next, activities: [...next.activities, activity(t.roomId, me(), "daily_done", { taskTitle: t.title })] };
      }
      commit(next);
      return ok;
    },
    toggleSimpleCheck(taskId, date = todayKey()) {
      const s = get();
      const t = taskOf(s, taskId);
      if (!t) return fail("找不到任務。");
      if (getRoom(s, t.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (date > todayKey()) return fail("不能勾未來的日期。");
      const mine = s.records.filter((r) => r.taskId === taskId && r.userId === me() && r.recordDate === date);
      if (mine.length) {
        const ids = new Set(mine.map((r) => r.id));
        commit({ ...s, records: s.records.filter((r) => !ids.has(r.id)) });
        return ok;
      }
      const record: TaskRecord = {
        id: uid("r"),
        roomId: t.roomId,
        taskId,
        userId: me(),
        value: t.trackingType === "time" ? Math.max(1, personalTarget(s, t, me())) : Math.max(1, personalTarget(s, t, me())),
        recordDate: date,
        note: "",
        photo: null,
        recordSource: "input",
        createdAt: nowIso(),
      };
      const next: PrototypeState = {
        ...s,
        records: [...s.records, record],
        activities: [...s.activities, activity(t.roomId, me(), "task_completed", { taskTitle: t.title })],
      };
      commit(withMilestone(s, withDailyDone(s, next, taskId, me(), date), t.roomId, me()));
      return ok;
    },
    addChecklistItem(taskId, title, shared, daily, planDate) {
      const s = get();
      if (!title.trim()) return fail("請輸入項目名稱。");
      if (title.trim().length > LIMITS.itemTitle) return fail(`項目名稱最多 ${LIMITS.itemTitle} 個字。`);
      const t0 = taskOf(s, taskId);
      if (!t0) return fail("找不到任務。");
      if (getRoom(s, t0.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (shared && !isAdminOf(s, t0.roomId)) return fail("只有房主可以加共同項目。");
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
        isDaily: planDate ? true : (daily ?? siblings.some((c) => c.isDaily || c.planDate !== null)),
        planDate: planDate ?? null,
      };
      commit({ ...s, checklistItems: [...s.checklistItems, item] });
      return ok;
    },
    addPlanItems(taskId, items, shared) {
      const s = get();
      const t = taskOf(s, taskId);
      if (!t || t.trackingType !== "checklist") return fail("只有清單型任務可以排每日計畫。");
      if (shared && !isAdminOf(s, t.roomId)) return fail("只有房主可以排共同計畫。");
      if (getRoom(s, t.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      const clean = items.map((x) => ({ date: x.date, title: x.title.trim().slice(0, LIMITS.itemTitle) })).filter((x) => x.title && /^\d{4}-\d{2}-\d{2}$/.test(x.date));
      if (!clean.length) return fail("沒有讀到任何「日期＋內容」。");
      const base = s.checklistItems.filter((c) => c.taskId === taskId).length;
      const added: ChecklistItem[] = clean.map((x, i) => ({
        id: uid("c"),
        taskId,
        userId: shared ? null : me(),
        title: x.title,
        isCompleted: false,
        completedAt: null,
        completedBy: null,
        sortOrder: base + i,
        isDaily: true,
        planDate: x.date,
      }));
      commit({ ...s, checklistItems: [...s.checklistItems, ...added] });
      return { ok: true, added: added.length };
    },
    setChecklistItemDate(itemId, planDate) {
      const s = get();
      const item = s.checklistItems.find((c) => c.id === itemId);
      if (!item) return fail("找不到項目。");
      const t = taskOf(s, item.taskId)!;
      if (item.userId ? item.userId !== me() : !isAdminOf(s, t.roomId)) return fail("你不能改這個項目。");
      if (getRoom(s, t.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      commit({ ...s, checklistItems: s.checklistItems.map((c) => (c.id === itemId ? { ...c, planDate, isDaily: planDate ? true : c.isDaily } : c)) });
      return ok;
    },
    renameChecklistItem(itemId, title) {
      const s = get();
      if (!title.trim()) return fail("名稱不能空白。");
      if (title.trim().length > LIMITS.itemTitle) return fail(`項目名稱最多 ${LIMITS.itemTitle} 個字。`);
      if (!canEditItem(s, itemId)) return fail("你不能改這個項目。");
      const owner = taskOf(s, s.checklistItems.find((c) => c.id === itemId)!.taskId);
      if (owner && getRoom(s, owner.roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      commit({ ...s, checklistItems: s.checklistItems.map((c) => (c.id === itemId ? { ...c, title: title.trim() } : c)) });
      return ok;
    },
    deleteChecklistItem(itemId) {
      const s = get();
      if (!canEditItem(s, itemId)) return fail("你不能刪這個項目。");
      commit({ ...s, checklistItems: s.checklistItems.filter((c) => c.id !== itemId) });
      return ok;
    },

    saveJournal({ id, roomId, entryDate, content, visibility, photo, taskId }) {
      const s = get();
      if (!content.trim() && !photo) return fail("寫點什麼再儲存吧。");
      if (content.trim().length > LIMITS.journal) return fail(`最多 ${LIMITS.journal} 個字。`);
      const time = nowIso();
      if (id) {
        const existing = s.journalEntries.find((j) => j.id === id);
        if (!existing || existing.userId !== me()) return fail("只能編輯自己的日誌。");
        const nowShared = existing.visibility === "private" && visibility === "room";
        commit({
          ...s,
          journalEntries: s.journalEntries.map((j) =>
            j.id === id ? { ...j, content: content.trim(), visibility, photo: photo === undefined ? j.photo : photo, updatedAt: time } : j,
          ),
          activities: nowShared
            ? [...s.activities, activity(roomId, me(), "journal_shared", { preview: content.trim().slice(0, 40) })]
            : s.activities,
        });
        return ok;
      }
      const entry: JournalEntry = {
        id: uid("j"),
        roomId,
        userId: me(),
        entryDate,
        content: content.trim(),
        visibility,
        photo: photo ?? null,
        taskId: taskId ?? null,
        createdAt: time,
        updatedAt: time,
      };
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

    toggleLike(roomId, kind, targetId) {
      const s = get();
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      const mine = s.postLikes.find((l) => l.targetKind === kind && l.targetId === targetId && l.userId === me());
      if (mine) {
        commit({ ...s, postLikes: s.postLikes.filter((l) => l.id !== mine.id) });
        return ok;
      }
      commit({ ...s, postLikes: [...s.postLikes, { id: uid("lk"), roomId, userId: me(), targetKind: kind, targetId, emoji: "❤️", createdAt: nowIso() }] });
      return ok;
    },
    react(roomId, kind, targetId, emoji) {
      const s = get();
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      const e = firstGrapheme(emoji) || "❤️";
      const mine = s.postLikes.find((l) => l.targetKind === kind && l.targetId === targetId && l.userId === me());
      const rest = s.postLikes.filter((l) => l.id !== mine?.id);
      if (mine && mine.emoji === e) {
        commit({ ...s, postLikes: rest });
        return ok;
      }
      commit({ ...s, postLikes: [...rest, { id: uid("lk"), roomId, userId: me(), targetKind: kind, targetId, emoji: e, createdAt: nowIso() }] });
      return ok;
    },
    addComment(roomId, kind, targetId, content) {
      const s = get();
      const text = content.trim();
      if (!text) return fail("寫點什麼再送出吧。");
      if (text.length > 1000) return fail("留言太長了（最多 1000 字）。");
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      const c: PostComment = { id: uid("cm"), roomId, userId: me(), targetKind: kind, targetId, content: text, createdAt: nowIso() };
      commit({ ...s, postComments: [...s.postComments, c] });
      return ok;
    },
    deleteComment(commentId) {
      const s = get();
      const c = s.postComments.find((x) => x.id === commentId);
      if (!c || c.userId !== me()) return fail("只能刪除自己的留言。");
      commit({ ...s, postComments: s.postComments.filter((x) => x.id !== commentId) });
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
      const mine = s.members.find((m) => m.roomId === roomId && m.userId === me());
      if (!mine) return fail("你不是這個房間的成員。");
      // 已經是這個狀態：不再寫一次（反覆切換不會洗出一排「今天休息」動態）
      if (mine.restDates.includes(today) === resting) return ok;
      const alreadyAnnounced = s.activities.some((a) => a.roomId === roomId && a.userId === me() && a.activityType === "rest_day" && todayKey(new Date(a.createdAt)) === today);
      commit({
        ...s,
        members: s.members.map((m) =>
          m.roomId === roomId && m.userId === me()
            ? { ...m, restDates: resting ? [...new Set([...m.restDates, today])] : m.restDates.filter((d) => d !== today) }
            : m,
        ),
        activities: resting && !alreadyAnnounced ? [...s.activities, activity(roomId, me(), "rest_day")] : s.activities,
      });
      return ok;
    },

    createRoom(input) {
      const s = get();
      if (!input.name.trim()) return fail("請輸入房間名稱。");
      const plan = canJoinAnotherRoom(s);
      if (!plan.ok) return fail(ROOM_LIMIT_MESSAGE(plan.max, "zh-Hant"));
      if (input.theme && !myLimits(s).premiumThemes) return fail("特別房間主題是拍拍 Plus 的功能。");
      if (input.tasks.some((t) => !t.title.trim() || t.title.trim().length > LIMITS.taskTitle)) return fail(`任務名稱要 1–${LIMITS.taskTitle} 個字。`);
      if (!input.mission.trim() || !input.motivation.trim()) return fail("請寫下共同目標與出發初衷。");
      if (input.endDate !== null && input.endDate < input.startDate) return fail("結束日期不能早於開始日期。");
      if ((input.goalMode === "total" || input.goalMode === "per_member") && input.goalType !== "checklist" && !(input.goalTarget > 0))
        return fail("目標量要大於 0。");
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
          title: t.title.trim(),
          description: t.description ?? "",
          trackingType: t.trackingType,
          targetValue: t.targetValue,
          targetPeriod: t.targetPeriod,
          unit: t.trackingType === "time" ? "分鐘" : t.unit,
          countsTowardRoom: t.countsTowardRoom,
          ownerId: null,
          inputMode: t.inputMode ?? "amount",
          ...scheduleOf(t),
          createdBy: me(),
          createdAt: time,
        });
        (t.checklist ?? []).map((x) => x.trim().slice(0, LIMITS.itemTitle)).filter(Boolean).forEach((title, i) =>
          items.push({ id: uid("c"), taskId, userId: null, title, isCompleted: false, completedAt: null, completedBy: null, sortOrder: i, isDaily: !!t.checklistDaily, planDate: null }),
        );
      }
      const goalTarget = input.goalType === "checklist" ? items.filter((c) => !c.isDaily).length || 1 : input.goalTarget > 0 ? input.goalTarget : 1;
      const room: Room = {
        id: roomId,
        name: input.name.trim(),
        description: input.description.trim(),
        cover: input.cover,
        coverPhoto: input.coverPhoto ?? null,
        mission: input.mission.trim(),
        motivation: input.motivation.trim(),
        hopedChange: input.hopedChange.trim(),
        expectedOutcome: input.expectedOutcome.trim(),
        startDate: input.startDate,
        endDate: input.endDate,
        endsOnGoal: input.endsOnGoal,
        goalMode: input.goalMode,
        goalType: input.goalType,
        goalUnit: input.goalType === "time" ? "分鐘" : input.goalUnit,
        goalTarget,
        inviteCode: code,
        visibility: "private",
        memberLimit: Math.min(input.memberLimit, myLimits(s).maxMembers),
        theme: input.theme || null,
        status: "active",
        createdBy: me(),
        createdAt: time,
      };
      commit({
        ...s,
        rooms: [...s.rooms, room],
        members: [...s.members, { id: uid("m"), roomId, userId: me(), role: "admin", joinedAt: time, restDates: [], notifyPrefs: { ...DEFAULT_PREFS }, reminderTime: null, reminderTz: localTz(), archivedAt: null }],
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
      const plan = canJoinAnotherRoom(s);
      if (!plan.ok) return fail(ROOM_LIMIT_MESSAGE(plan.max, "zh-Hant"));
      const time = nowIso();
      commit({
        ...s,
        members: [
          ...s.members,
          { id: uid("m"), roomId: room.id, userId: me(), role: "member", joinedAt: time, restDates: [], notifyPrefs: { ...DEFAULT_PREFS }, reminderTime: null, reminderTz: localTz(), archivedAt: null },
        ],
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
    addTask(roomId, input, personal = false) {
      const s = get();
      if (!input.title.trim()) return fail("請輸入任務名稱。");
      if (input.title.trim().length > LIMITS.taskTitle) return fail(`任務名稱最多 ${LIMITS.taskTitle} 個字。`);
      if (getRoom(s, roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (!personal && !isAdminOf(s, roomId)) return fail("只有房主可以新增共同任務；你可以加自己的個人任務。");
      if (personal && !s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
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
            countsTowardRoom: personal ? false : input.countsTowardRoom,
            ownerId: personal ? me() : null,
            isPrivate: personal ? !!input.isPrivate : false,
            inputMode: input.inputMode ?? "amount",
            ...scheduleOf(input),
            createdBy: me(),
            createdAt: time,
          },
        ],
        checklistItems: [
          ...s.checklistItems,
          ...(input.checklist ?? []).map((x) => x.trim().slice(0, LIMITS.itemTitle)).filter(Boolean).map((title, i) => ({
            id: uid("c"),
            taskId,
            userId: personal ? me() : null,
            title,
            isCompleted: false,
            completedAt: null,
            completedBy: null,
            sortOrder: i,
            isDaily: !!input.checklistDaily,
            planDate: null,
          })),
        ],
      });
      return ok;
    },
    updateTask(taskId, patch) {
      const s = get();
      const t = getTask(s, taskId);
      if (!t) return fail("找不到任務。");
      if (!canEditTask(s, t)) return fail("只有房主可以修改共同任務。");
      if (patch.title !== undefined && !patch.title.trim()) return fail("任務名稱不能空白。");
      if (patch.title !== undefined && patch.title.trim().length > LIMITS.taskTitle) return fail(`任務名稱最多 ${LIMITS.taskTitle} 個字。`);
      if (patch.targetValue !== undefined && (!Number.isFinite(patch.targetValue) || patch.targetValue < 0)) return fail("目標要是 0 以上的數字。");
      const next: Task = {
        ...t,
        ...patch,
        title: patch.title?.trim() ?? t.title,
        unit: t.trackingType === "time" ? "分鐘" : (patch.unit ?? t.unit),
        countsTowardRoom: t.ownerId ? false : (patch.countsTowardRoom ?? t.countsTowardRoom),
        isPrivate: t.ownerId ? (patch.isPrivate ?? t.isPrivate ?? false) : false,
        ...scheduleOf({ ...t, ...patch }),
      };
      commit({ ...s, tasks: s.tasks.map((x) => (x.id === taskId ? next : x)) });
      return ok;
    },
    deleteTask(taskId) {
      const s = get();
      const t = getTask(s, taskId);
      if (!t) return fail("找不到任務。");
      if (!canEditTask(s, t)) return fail("只有房主可以刪除共同任務。");
      if (s.sessions.some((x) => x.taskId === taskId)) return fail("有人正在計時這個任務，等結束後再刪。");
      commit({
        ...s,
        tasks: s.tasks.filter((x) => x.id !== taskId),
        // 資料庫有 on delete cascade；本地一起移除
        records: s.records.filter((r) => r.taskId !== taskId),
        checklistItems: s.checklistItems.filter((c) => c.taskId !== taskId),
        personalGoals: s.personalGoals.filter((g) => g.taskId !== taskId),
      });
      return ok;
    },
    setPersonalGoal(taskId, targetValue) {
      const s = get();
      const t = getTask(s, taskId);
      if (!t) return fail("找不到任務。");
      if (!Number.isFinite(targetValue) || targetValue < 0) return fail("目標要是 0 以上的數字。");
      const existing = s.personalGoals.find((g) => g.taskId === taskId && g.userId === me());
      commit({
        ...s,
        personalGoals: existing
          ? s.personalGoals.map((g) => (g.id === existing.id ? { ...g, targetValue, active: true } : g))
          : [...s.personalGoals, { id: uid("pg"), roomId: t.roomId, taskId, userId: me(), targetValue, active: true }],
      });
      return ok;
    },
    updateRoomSettings(roomId, patch) {
      const s = get();
      const room = getRoom(s, roomId);
      if (!room) return fail("找不到房間。");
      if (!isAdminOf(s, roomId)) return fail("只有房主可以修改房間設定。");
      if (patch.name !== undefined && !patch.name.trim()) return fail("房間名稱不能空白。");
      const startDate = patch.startDate ?? room.startDate;
      const endDate = patch.endDate === undefined ? room.endDate : patch.endDate;
      if (endDate !== null && endDate < startDate) return fail("結束日期不能早於開始日期。");
      if (patch.goalTarget !== undefined && !(patch.goalTarget > 0)) return fail("目標量要大於 0。");
      const members = s.members.filter((m) => m.roomId === roomId).length;
      if (patch.memberLimit !== undefined && patch.memberLimit < members) return fail(`房間已有 ${members} 人，上限不能更少。`);
      // 人數上限與特別主題看房主（建立者）的方案，跟伺服器一致
      const ownerLimits = limitsOf(s.profiles.find((p) => p.id === room.createdBy));
      if (patch.memberLimit !== undefined && patch.memberLimit !== room.memberLimit && patch.memberLimit > ownerLimits.maxMembers)
        return fail(`免費版房間最多 ${ownerLimits.maxMembers} 人，升級拍拍 Plus 可以到 50 人。`);
      if (patch.theme && patch.theme !== room.theme && !ownerLimits.premiumThemes) return fail("特別房間主題是拍拍 Plus 的功能。");
      const updated: Room = { ...room, ...patch, name: patch.name?.trim() ?? room.name, startDate, endDate };
      commit({ ...s, rooms: s.rooms.map((r) => (r.id === roomId ? updated : r)) });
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

    sendMessage(roomId, content, photo = null) {
      const s = get();
      const text = content.trim();
      if (!text && !photo) return fail("寫點什麼再送出吧。");
      if (text.length > 2000) return fail("訊息太長了（最多 2000 字）。");
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      const msg: ChatMessage = { id: uid("msg"), roomId, userId: me(), content: text, photo, createdAt: nowIso() };
      commit({ ...s, messages: [...s.messages, msg] });
      return ok;
    },
    deleteMessage(messageId) {
      const s = get();
      const m = s.messages.find((x) => x.id === messageId);
      if (!m || m.userId !== me()) return fail("只能收回自己的訊息。");
      commit({ ...s, messages: s.messages.filter((x) => x.id !== messageId) });
      return ok;
    },
    nudge(roomId, targetUserId, body) {
      const s = get();
      if (targetUserId === me()) return fail("不能敲自己喔。");
      if (s.blocks.some((b) => b.blockerId === me() && b.blockedId === targetUserId)) return fail("你封鎖了對方，解除封鎖後才能敲他。");
      if (s.hiddenUserIds.includes(targetUserId)) return fail("對方目前不接受敲一下。");
      if (!s.members.some((m) => m.roomId === roomId && m.userId === targetUserId)) return fail("對方不在這個房間。");
      // 收的人自己決定：多久能被同一個人敲一次（0＝隨時；-1＝不接受）
      const gap = s.profiles.find((p) => p.id === targetUserId)?.nudgeGapSeconds ?? 0;
      if (gap === -1) return fail("對方目前不接受敲一下。");
      if (gap > 0) {
        const recent = s.notifications.find(
          (n) => n.kind === "nudge" && n.senderId === me() && n.targetUserId === targetUserId && Date.now() - new Date(n.createdAt).getTime() < gap * 1000,
        );
        if (recent) {
          const label = gap >= 3600 ? `${Math.round(gap / 3600)} 小時` : gap >= 60 ? `${Math.round(gap / 60)} 分鐘` : `${gap} 秒`;
          return fail(`對方設定每 ${label}只能被同一個人敲一次，等一下再敲吧。`);
        }
      }
      const n: AppNotification = {
        id: uid("n"),
        roomId,
        senderId: me(),
        targetUserId,
        kind: "nudge",
        body: (body?.trim() || DEFAULT_NUDGE).slice(0, 200),
        topic: null,
        createdAt: nowIso(),
        readAt: null,
      };
      commit({ ...s, notifications: [...s.notifications, n] });
      return ok;
    },
    markNotificationsRead(ids) {
      const s = get();
      const time = nowIso();
      const set = ids ? new Set(ids) : null;
      let changed = false;
      const notifications = s.notifications.map((n) => {
        if (n.targetUserId !== me() || n.readAt || (set && !set.has(n.id))) return n;
        changed = true;
        return { ...n, readAt: time };
      });
      if (changed) commit({ ...s, notifications });
      return ok;
    },
    setNotifyPrefs(roomId, prefs) {
      const s = get();
      commit({
        ...s,
        members: s.members.map((m) => (m.roomId === roomId && m.userId === me() ? { ...m, notifyPrefs: { ...m.notifyPrefs, ...prefs } } : m)),
      });
      return ok;
    },

    setReminder(roomId, time) {
      const s = get();
      if (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fail("時間格式不對。");
      const tz = localTz();
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      commit({
        ...s,
        members: s.members.map((m) => (m.roomId === roomId && m.userId === me() ? { ...m, reminderTime: time, reminderTz: tz } : m)),
      });
      return ok;
    },
    addRecords({ roomId, taskId, entries, cumulative = false, source = "manual" }) {
      const s = get();
      const t = taskOf(s, taskId);
      if (!t) return fail("找不到任務。");
      if (getRoom(s, roomId)?.status === "ended") return fail("這段旅程已經結束了。");
      if (t.trackingType === "checklist") return fail("清單型任務不能用補登。");
      const sorted = [...entries].filter((e) => Number.isFinite(e.value)).sort((a, b) => a.date.localeCompare(b.date));
      if (!sorted.length) return fail("沒有可以補登的資料。");
      const today = todayKey();
      if (sorted.some((e) => e.date > today)) return fail("不能補登未來的日期。");
      let next: PrototypeState = s;
      const skipped: DateKey[] = [];
      let added = 0;
      for (const e of sorted) {
        let value = e.value;
        if (cumulative) {
          const upTo = next.records.filter((r) => r.taskId === taskId && r.userId === me() && r.recordDate <= e.date).reduce((a, r) => a + r.value, 0);
          value = e.value - upTo;
        }
        if (!(value > 0) || value > LIMITS.recordValue || (t.trackingType === "time" && value > 24 * 60)) {
          skipped.push(e.date);
          continue;
        }
        const record: TaskRecord = {
          id: uid("r"),
          roomId,
          taskId,
          userId: me(),
          value: Math.round(value * 10) / 10,
          recordDate: e.date,
          note: (e.note ?? "").trim().slice(0, LIMITS.recordNote),
          photo: null,
          recordSource: source,
          createdAt: nowIso(),
        };
        const before = next;
        next = { ...next, records: [...next.records, record] };
        next = withDailyDone(before, next, taskId, me(), e.date);
        added++;
      }
      if (!added) return { ok: false, error: cumulative ? "每一筆都沒有比之前多，請確認數字。" : "請輸入大於 0 的數字。", skipped };
      next = {
        ...next,
        activities: [...next.activities, activity(roomId, me(), "record_added", { taskTitle: t.title, value: added, unit: "天補登" })],
      };
      commit(withMilestone(s, next, roomId, me()));
      return { ok: true, added, skipped };
    },
    updateProfile(patch) {
      const s = get();
      const p = s.profiles.find((x) => x.id === me());
      if (!p) return fail("找不到個人資料。");
      if (patch.frame != null && !isFrameId(patch.frame)) return fail("找不到這個相框。");
      if (patch.frame != null && patch.frame !== p.frame && !limitsOf(p).photoFrames) return fail("我的相框是拍拍 Plus 的功能。");
      if (patch.timezone != null && !isValidTimeZone(patch.timezone)) return fail("不認得這個時區。");
      const name = patch.displayName?.trim();
      if (patch.displayName !== undefined && (!name || name.length > 30)) return fail("名字要 1–30 個字。");
      if (patch.bio !== undefined && patch.bio.length > 80) return fail("自我介紹最多 80 個字。");
      if (patch.nudgeGapSeconds !== undefined && !(patch.nudgeGapSeconds === -1 || (patch.nudgeGapSeconds >= 0 && patch.nudgeGapSeconds <= 86400)))
        return fail("間隔設定不對。");
      const updated: Profile = { ...p, ...patch, displayName: name ?? p.displayName, bio: patch.bio?.trim() ?? p.bio };
      // 換時區：我在各房間的每日提醒也跟著換（「晚上 9 點」還是我那裡的晚上 9 點）
      const tzChanged = patch.timezone !== undefined && patch.timezone !== (p.timezone ?? null);
      const tz = patch.timezone ?? deviceTimeZone();
      commit({
        ...s,
        profiles: s.profiles.map((x) => (x.id === me() ? updated : x)),
        members: tzChanged ? s.members.map((m) => (m.userId === me() && m.reminderTz !== tz ? { ...m, reminderTz: tz } : m)) : s.members,
      });
      return ok;
    },

    /* ───────── 安全（v14） ───────── */
    blockUser(userId) {
      const s = get();
      if (userId === me()) return fail("不能封鎖自己。");
      if (s.blocks.some((b) => b.blockerId === me() && b.blockedId === userId)) return ok;
      commit({ ...s, blocks: [...s.blocks, { id: uid("bk"), blockerId: me(), blockedId: userId, createdAt: nowIso() }] });
      return ok;
    },
    unblockUser(userId) {
      const s = get();
      const rest = s.blocks.filter((b) => !(b.blockerId === me() && b.blockedId === userId));
      if (rest.length === s.blocks.length) return ok;
      commit({ ...s, blocks: rest, hiddenUserIds: s.hiddenUserIds.filter((id) => id !== userId) });
      return ok;
    },
    report(input) {
      const s = get();
      const note = (input.note ?? "").trim();
      if (note.length > 500) return fail("補充說明最多 500 個字。");
      if (input.targetUserId === me() && input.targetType !== "room") return fail("這是你自己的喔。");
      const r: Report = {
        id: uid("rp"),
        reporterId: me(),
        targetType: input.targetType,
        targetId: input.targetId,
        targetUserId: input.targetUserId,
        roomId: input.roomId,
        reason: input.reason,
        note,
        createdAt: nowIso(),
      };
      let blocks = s.blocks;
      if (input.alsoBlock && input.targetUserId && input.targetUserId !== me() && !blocks.some((b) => b.blockerId === me() && b.blockedId === input.targetUserId)) {
        blocks = [...blocks, { id: uid("bk"), blockerId: me(), blockedId: input.targetUserId, createdAt: nowIso() }];
      }
      commit({ ...s, reports: [...s.reports, r], blocks });
      return ok;
    },
    async submitFeedback(input) {
      const bad = checkFeedback(input);
      if (bad) return fail(bad);
      // 示範模式：只存在這個瀏覽器（看得到自己送過什麼，方便測試）
      try {
        const key = "oar-feedback";
        const { storage, appVersion, platform } = getPlatform();
        if (storage) {
          const list = JSON.parse(storage.getItem(key) ?? "[]") as unknown[];
          list.push({ ...input, message: (input.message ?? "").trim(), appVersion, platform: platform(), createdAt: nowIso() });
          storage.setItem(key, JSON.stringify(list.slice(-50)));
        }
      } catch {
        /* 存不了也當作送出了 */
      }
      return ok;
    },
    async deleteAccount() {
      return fail("示範模式沒有帳號可以刪除。");
    },

    /* ───────── 房間收納 ───────── */
    archiveRoom(roomId, archived) {
      const s = get();
      if (!s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      const time = nowIso();
      commit({ ...s, members: s.members.map((m) => (m.roomId === roomId && m.userId === me() ? { ...m, archivedAt: archived ? time : null } : m)) });
      return ok;
    },
    leaveRoom(roomId) {
      const s = get();
      const mine = s.members.find((m) => m.roomId === roomId && m.userId === me());
      if (!mine) return fail("你不是這個房間的成員。");
      if (mine.role === "admin") return fail("房主不能退出，可以封存或刪除房間。");
      commit({
        ...s,
        members: s.members.filter((m) => m.id !== mine.id),
        sessions: s.sessions.filter((x) => !(x.roomId === roomId && x.userId === me())),
      });
      return ok;
    },
    removeMember(roomId, userId) {
      const s = get();
      if (!isAdminOf(s, roomId)) return fail("只有房主可以移出成員。");
      const m = s.members.find((x) => x.roomId === roomId && x.userId === userId);
      if (!m) return fail("這個人已經不在房間裡了。");
      if (m.role === "admin") return fail("不能移出房主。");
      commit({
        ...s,
        members: s.members.filter((x) => x.id !== m.id),
        sessions: s.sessions.filter((x) => !(x.roomId === roomId && x.userId === userId)),
      });
      return ok;
    },
    hideContent(kind, id, hidden) {
      const s = get();
      const list = kind === "record" ? s.records : kind === "journal" ? s.journalEntries : kind === "comment" ? (s.postComments ?? []) : s.messages;
      const item = (list as { id: ID; roomId: ID }[]).find((x) => x.id === id);
      if (!item) return fail("找不到這則內容。");
      if (!isAdminOf(s, item.roomId)) return fail("只有房主可以隱藏內容。");
      const at = hidden ? nowIso() : null;
      const patch = <T extends { id: ID }>(xs: T[]): T[] => xs.map((x) => (x.id === id ? { ...x, hiddenAt: at } : x));
      commit(
        kind === "record"
          ? { ...s, records: patch(s.records) }
          : kind === "journal"
            ? { ...s, journalEntries: patch(s.journalEntries) }
            : kind === "comment"
              ? { ...s, postComments: patch(s.postComments ?? []) }
              : { ...s, messages: patch(s.messages) },
      );
      return ok;
    },
    deleteRoom(roomId) {
      const s = get();
      if (!isAdminOf(s, roomId)) return fail("只有房主可以刪除房間。");
      commit(withoutRoom(s, roomId));
      return ok;
    },

    /* ───────── 探索與加入申請 ───────── */
    async fetchPublicRooms() {
      const s = get();
      return s.rooms
        .filter((r) => r.visibility === "public" && r.status === "active")
        .map((r): PublicRoom => {
          const mine = s.members.some((m) => m.roomId === r.id && m.userId === me());
          const req = s.joinRequests.find((j) => j.roomId === r.id && j.userId === me());
          return {
            id: r.id,
            name: r.name,
            description: r.description,
            cover: r.cover,
            mission: r.mission,
            motivation: r.motivation,
            startDate: r.startDate,
            endDate: r.endDate,
            goalMode: r.goalMode,
            goalType: r.goalType,
            goalUnit: r.goalUnit,
            goalTarget: r.goalTarget,
            memberCount: s.members.filter((m) => m.roomId === r.id).length,
            memberLimit: r.memberLimit,
            ownerName: s.profiles.find((p) => p.id === r.createdBy)?.displayName ?? "",
            createdAt: r.createdAt,
            myStatus: mine ? "member" : (req?.status ?? null),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async requestJoin(roomId, message = "") {
      const s = get();
      const room = getRoom(s, roomId);
      if (!room || room.visibility !== "public") return fail("找不到這個公開房間。");
      if (room.status !== "active") return fail("這段旅程已經結束了。");
      if (s.members.some((m) => m.roomId === roomId && m.userId === me())) return fail("你已經在這個房間裡了。");
      if (s.members.filter((m) => m.roomId === roomId).length >= room.memberLimit) return fail("這個房間已經滿員了。");
      const plan = canJoinAnotherRoom(s);
      if (!plan.ok) return fail(ROOM_LIMIT_MESSAGE(plan.max, "zh-Hant"));
      const time = nowIso();
      const existing = s.joinRequests.find((j) => j.roomId === roomId && j.userId === me());
      const req = { id: existing?.id ?? uid("jr"), roomId, userId: me(), message: message.trim().slice(0, 300), status: "pending" as const, createdAt: time, decidedAt: null };
      commit({ ...s, joinRequests: [...s.joinRequests.filter((j) => j.id !== req.id), req] });
      // 示範模式：房主是假資料，幾秒後模擬核可
      if (opts.demoAutoApproveMs) {
        setTimeout(() => {
          const cur = get();
          const j = cur.joinRequests.find((x) => x.id === req.id && x.status === "pending");
          if (!j) return;
          commit(approveLocally(cur, j.id, true));
        }, opts.demoAutoApproveMs);
      }
      return ok;
    },
    cancelJoinRequest(requestId) {
      const s = get();
      const j = s.joinRequests.find((x) => x.id === requestId);
      if (!j || j.userId !== me()) return fail("找不到這個申請。");
      if (j.status !== "pending") return fail("這個申請已經處理過了。");
      commit({ ...s, joinRequests: s.joinRequests.filter((x) => x.id !== requestId) });
      return ok;
    },
    decideJoinRequest(requestId, approve) {
      const s = get();
      const j = s.joinRequests.find((x) => x.id === requestId);
      if (!j) return fail("找不到這個申請。");
      if (!isAdmin(s, j.roomId, me())) return fail("只有房主可以審核。");
      if (j.status !== "pending") return fail("這個申請已經處理過了。");
      const room = getRoom(s, j.roomId)!;
      if (approve) {
        if (room.status !== "active") return fail("這段旅程已經結束了。");
        if (s.members.filter((m) => m.roomId === j.roomId).length >= room.memberLimit) return fail("房間已經滿員，先調高人數上限。");
        // 申請人那邊同時進行中的旅程數（本地只看得到一部分＝下限，不會誤擋；其餘由伺服器檢查）
        const cap = limitsOf(s.profiles.find((p) => p.id === j.userId)).maxActiveRooms;
        if (activeRoomCount(s, j.userId) >= cap) return fail(`對方已經同時參加 ${cap} 個進行中的旅程，要等他結束或退出一個才能加入。`);
      }
      commit(approveLocally(s, requestId, approve));
      return ok;
    },

    /* ───────── 小測驗／反思題 ───────── */
    createQuiz(input) {
      const s = get();
      if (!isAdmin(s, input.roomId, me())) return fail("只有房主可以出題。");
      const title = input.title.trim();
      if (!title || title.length > 80) return fail("標題要 1–80 個字。");
      const qs = input.questions.map((q) => ({ ...q, prompt: q.prompt.trim(), options: (q.options ?? []).map((o) => o.trim()).filter(Boolean) }));
      if (!qs.length) return fail("至少要一題。");
      for (const [i, q] of qs.entries()) {
        if (!q.prompt) return fail(`第 ${i + 1} 題還沒寫題目。`);
        if (q.prompt.length > LIMITS.quizPrompt) return fail(`第 ${i + 1} 題題目最多 ${LIMITS.quizPrompt} 個字。`);
        if (q.kind === "choice") {
          if (q.options.length < 2) return fail(`第 ${i + 1} 題至少要兩個選項。`);
          if (q.correctIndex == null || q.correctIndex < 0 || q.correctIndex >= q.options.length) return fail(`第 ${i + 1} 題請選正確答案。`);
        }
      }
      const quizId = uid("quiz");
      const time = nowIso();
      const quiz: Quiz = {
        id: quizId,
        roomId: input.roomId,
        title,
        description: (input.description ?? "").trim().slice(0, 500),
        closesOn: input.closesOn ?? null,
        createdBy: me(),
        createdAt: time,
      };
      const questions: QuizQuestion[] = qs.map((q, i) => ({
        id: uid("qq"),
        quizId,
        roomId: input.roomId,
        kind: q.kind,
        prompt: q.prompt,
        options: q.kind === "choice" ? q.options : [],
        sortOrder: i,
        correctIndex: q.kind === "choice" ? (q.correctIndex ?? null) : null,
      }));
      commit({ ...s, quizzes: [...s.quizzes, quiz], quizQuestions: [...s.quizQuestions, ...questions] });
      return { ok: true, quizId };
    },
    submitQuiz(quizId, answers) {
      const s = get();
      const quiz = s.quizzes.find((q) => q.id === quizId);
      if (!quiz) return fail("找不到這份題目。");
      if (!s.members.some((m) => m.roomId === quiz.roomId && m.userId === me())) return fail("你不是這個房間的成員。");
      if (quiz.closesOn && quiz.closesOn < todayKey()) return fail("已經截止了。");
      const questions = s.quizQuestions.filter((q) => q.quizId === quizId);
      const done = new Set(s.quizAnswers.filter((a) => a.quizId === quizId && a.userId === me()).map((a) => a.questionId));
      const time = nowIso();
      const rows: QuizAnswer[] = [];
      for (const a of answers) {
        const q = questions.find((x) => x.id === a.questionId);
        if (!q || done.has(q.id)) continue;
        if (q.kind === "choice") {
          if (a.choice == null || a.choice < 0 || a.choice >= q.options.length) continue;
          rows.push({ id: uid("qa"), quizId, questionId: q.id, roomId: quiz.roomId, userId: me(), choice: a.choice, text: "", createdAt: time });
        } else {
          const text = (a.text ?? "").trim().slice(0, 1000);
          if (!text) continue;
          rows.push({ id: uid("qa"), quizId, questionId: q.id, roomId: quiz.roomId, userId: me(), choice: null, text, createdAt: time });
        }
      }
      if (!rows.length) return fail(done.size ? "你已經交過了。" : "至少回答一題再交出。");
      commit({ ...s, quizAnswers: [...s.quizAnswers, ...rows] });
      return ok;
    },
    deleteQuiz(quizId) {
      const s = get();
      const quiz = s.quizzes.find((q) => q.id === quizId);
      if (!quiz) return fail("找不到這份題目。");
      if (!isAdmin(s, quiz.roomId, me())) return fail("只有房主可以刪除。");
      commit({
        ...s,
        quizzes: s.quizzes.filter((q) => q.id !== quizId),
        quizQuestions: s.quizQuestions.filter((q) => q.quizId !== quizId),
        quizAnswers: s.quizAnswers.filter((a) => a.quizId !== quizId),
      });
      return ok;
    },
  };
}
