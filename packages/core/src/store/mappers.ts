/**
 * 資料表 row（snake_case）⇄ 領域型別（camelCase）。純函式，不碰 Supabase client。
 * - numeric 欄位 PostgREST 可能回傳 string，一律轉 number。
 * - timestamptz 一律正規化成 toISOString()，和示範模式的格式一致（selectors 用字串排序）。
 * - date 欄位本來就是 YYYY-MM-DD。
 */
import type {
  ActivityLog,
  Block,
  Report,
  AppNotification,
  ChatMessage,
  ChecklistCheck,
  ChecklistItem,
  JoinRequest,
  PublicRoom,
  Quiz,
  QuizAnswer,
  QuizQuestion,
  JournalEntry,
  PostComment,
  PostLike,
  MissionRevision,
  PersonalGoal,
  Profile,
  Reaction,
  Room,
  RoomMember,
  Task,
  TaskRecord,
  TaskSession,
} from "../types";

export type Row = Record<string, unknown>;

/* ───────── 小工具 ───────── */

export const num = (v: unknown): number => {
  if (typeof v === "number") return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown): string => (v == null ? "" : String(v));
const strOrNull = (v: unknown): string | null => (v == null ? null : String(v));
const bool = (v: unknown): boolean => v === true || v === "true";
/** timestamptz → ISO（Z 結尾）；解析失敗就原樣保留 */
export const iso = (v: unknown): string => {
  if (v == null) return "";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString();
};
const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));
const dateKey = (v: unknown): string => str(v).slice(0, 10);
const dateList = (v: unknown): string[] => (Array.isArray(v) ? v.map(dateKey) : []);
const intList = (v: unknown): number[] => (Array.isArray(v) ? v.map(num).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6) : []);
/** time "HH:MM:SS" → "HH:MM" */
const hhmm = (v: unknown): string | null => (v == null || v === "" ? null : String(v).slice(0, 5));
const metadataOf = (v: unknown): ActivityLog["metadata"] => {
  let obj: unknown = v;
  if (typeof v === "string") {
    try {
      obj = JSON.parse(v);
    } catch {
      obj = {};
    }
  }
  const out: ActivityLog["metadata"] = {};
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    for (const [k, val] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof val === "number" || typeof val === "string") out[k] = val;
      else if (val != null) out[k] = String(val);
    }
  }
  return out;
};

const prefsOf = (v: unknown): RoomMember["notifyPrefs"] => {
  let o: Record<string, unknown> = {};
  if (typeof v === "string") {
    try {
      o = JSON.parse(v);
    } catch {
      o = {};
    }
  } else if (v && typeof v === "object") o = v as Record<string, unknown>;
  return { started: o.started !== false, done: o.done !== false, chat: o.chat !== false, posted: o.posted !== false };
};

/* ───────── row → 型別 ───────── */

export const fromProfile = (r: Row): Profile => ({
  id: str(r.id),
  displayName: str(r.display_name),
  avatarTone: (str(r.avatar_tone) || "sea") as Profile["avatarTone"],
  avatarPhoto: strOrNull(r.avatar_photo),
  bio: str(r.bio),
  nudgeGapSeconds: r.nudge_gap_seconds == null ? 0 : num(r.nudge_gap_seconds),
  nudgePush: r.nudge_push == null ? true : bool(r.nudge_push),
  plan: str(r.plan) === "plus" ? "plus" : "free",
  planUntil: isoOrNull(r.plan_until),
  timezone: strOrNull(r.timezone),
  frame: strOrNull(r.frame),
});

export const toProfile = (x: Profile): Row => ({
  id: x.id,
  display_name: x.displayName,
  avatar_tone: x.avatarTone,
  avatar_photo: x.avatarPhoto,
  bio: x.bio,
  nudge_gap_seconds: x.nudgeGapSeconds ?? 0,
  nudge_push: x.nudgePush ?? true,
  timezone: x.timezone ?? null,
  frame: x.frame ?? null,
});

export const fromRoom = (r: Row): Room => ({
  id: str(r.id),
  name: str(r.name),
  description: str(r.description),
  cover: str(r.cover) as Room["cover"],
  coverPhoto: strOrNull(r.cover_photo),
  theme: strOrNull(r.theme),
  mission: str(r.mission),
  motivation: str(r.motivation),
  hopedChange: str(r.hoped_change),
  expectedOutcome: str(r.expected_outcome),
  startDate: dateKey(r.start_date),
  endDate: r.end_date == null ? null : dateKey(r.end_date),
  endsOnGoal: bool(r.ends_on_goal),
  goalMode: (str(r.goal_mode) || "total") as Room["goalMode"],
  goalType: str(r.goal_type) as Room["goalType"],
  goalUnit: str(r.goal_unit),
  goalTarget: num(r.goal_target),
  inviteCode: str(r.invite_code),
  visibility: str(r.visibility) as Room["visibility"],
  memberLimit: num(r.member_limit),
  status: str(r.status) as Room["status"],
  createdBy: str(r.created_by),
  createdAt: iso(r.created_at),
});

export const fromMissionRevision = (r: Row): MissionRevision => ({
  id: str(r.id),
  roomId: str(r.room_id),
  field: str(r.field) as MissionRevision["field"],
  before: str(r.before),
  after: str(r.after),
  editedBy: str(r.edited_by),
  editedAt: iso(r.edited_at),
});

export const fromMember = (r: Row): RoomMember => ({
  id: str(r.id),
  roomId: str(r.room_id),
  userId: str(r.user_id),
  role: str(r.role) as RoomMember["role"],
  joinedAt: iso(r.joined_at),
  restDates: dateList(r.rest_dates),
  notifyPrefs: prefsOf(r.notify_prefs),
  reminderTime: hhmm(r.reminder_time),
  reminderTz: str(r.reminder_tz) || "Asia/Taipei",
  archivedAt: isoOrNull(r.archived_at),
});

export const fromTask = (r: Row): Task => ({
  id: str(r.id),
  roomId: str(r.room_id),
  title: str(r.title),
  description: str(r.description),
  trackingType: str(r.tracking_type) as Task["trackingType"],
  targetValue: num(r.target_value),
  targetPeriod: str(r.target_period) as Task["targetPeriod"],
  unit: str(r.unit),
  countsTowardRoom: bool(r.counts_toward_room),
  ownerId: strOrNull(r.owner_id),
  inputMode: (str(r.input_mode) || "amount") as Task["inputMode"],
  onlyDate: r.only_date == null ? null : dateKey(r.only_date),
  isPrivate: bool(r.is_private),
  scheduleDays: intList(r.schedule_days),
  timesPerWeek: r.times_per_week == null ? null : num(r.times_per_week),
  simpleCheck: bool(r.simple_check),
  createdBy: str(r.created_by),
  createdAt: iso(r.created_at),
});

export const fromPersonalGoal = (r: Row): PersonalGoal => ({
  id: str(r.id),
  roomId: str(r.room_id),
  taskId: str(r.task_id),
  userId: str(r.user_id),
  targetValue: num(r.target_value),
  active: bool(r.active),
});

export const fromSession = (r: Row): TaskSession => ({
  id: str(r.id),
  roomId: str(r.room_id),
  taskId: str(r.task_id),
  userId: str(r.user_id),
  startTime: iso(r.start_time),
  resumedAt: isoOrNull(r.resumed_at),
  accumulatedSeconds: num(r.accumulated_seconds),
  status: str(r.status) as TaskSession["status"],
  startPhoto: strOrNull(r.start_photo),
  startNote: str(r.start_note),
});

export const fromRecord = (r: Row): TaskRecord => ({
  id: str(r.id),
  hiddenAt: r.hidden_at ? str(r.hidden_at) : null,
  roomId: str(r.room_id),
  taskId: str(r.task_id),
  userId: str(r.user_id),
  value: num(r.value),
  recordDate: dateKey(r.record_date),
  note: str(r.note),
  photo: strOrNull(r.photo),
  recordSource: str(r.record_source) as TaskRecord["recordSource"],
  startPhoto: strOrNull(r.start_photo),
  startNote: str(r.start_note),
  createdAt: iso(r.created_at),
});

/** checklist_items 的 room_id 不進型別（型別從 task 推得） */
export const fromChecklistItem = (r: Row): ChecklistItem => ({
  id: str(r.id),
  taskId: str(r.task_id),
  userId: strOrNull(r.user_id),
  title: str(r.title),
  isCompleted: bool(r.is_completed),
  completedAt: isoOrNull(r.completed_at),
  completedBy: strOrNull(r.completed_by),
  sortOrder: num(r.sort_order),
  isDaily: bool(r.is_daily),
  planDate: r.plan_date == null ? null : dateKey(r.plan_date),
});

export const fromChecklistCheck = (r: Row): ChecklistCheck => ({
  id: str(r.id),
  roomId: str(r.room_id),
  itemId: str(r.item_id),
  userId: str(r.user_id),
  checkDate: dateKey(r.check_date),
});

export const toChecklistCheck = (x: ChecklistCheck): Row => ({
  id: x.id,
  room_id: x.roomId,
  item_id: x.itemId,
  user_id: x.userId,
  check_date: x.checkDate,
});

export const fromPostLike = (r: Row): PostLike => ({
  id: str(r.id),
  roomId: str(r.room_id),
  userId: str(r.user_id),
  targetKind: str(r.target_kind) as PostLike["targetKind"],
  targetId: str(r.target_id),
  emoji: normalizeEmoji(str(r.emoji)) || "❤️",
  createdAt: iso(r.created_at),
});

export const toPostLike = (x: PostLike): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  target_kind: x.targetKind,
  target_id: x.targetId,
  emoji: x.emoji,
  created_at: x.createdAt,
});

export const fromPostComment = (r: Row): PostComment => ({
  id: str(r.id),
  hiddenAt: r.hidden_at ? str(r.hidden_at) : null,
  roomId: str(r.room_id),
  userId: str(r.user_id),
  targetKind: str(r.target_kind) as PostComment["targetKind"],
  targetId: str(r.target_id),
  content: str(r.content),
  createdAt: iso(r.created_at),
});

export const toPostComment = (x: PostComment): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  target_kind: x.targetKind,
  target_id: x.targetId,
  content: x.content,
  created_at: x.createdAt,
});

export const fromJournal = (r: Row): JournalEntry => ({
  id: str(r.id),
  hiddenAt: r.hidden_at ? str(r.hidden_at) : null,
  roomId: str(r.room_id),
  userId: str(r.user_id),
  entryDate: dateKey(r.entry_date),
  content: str(r.content),
  visibility: str(r.visibility) as JournalEntry["visibility"],
  photo: strOrNull(r.photo),
  taskId: strOrNull(r.task_id),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
});

/** 資料庫把「今日達標」存成 task_completed + metadata.daily = 1 */
export const fromActivity = (r: Row): ActivityLog => {
  const metadata = metadataOf(r.metadata);
  const type = str(r.activity_type);
  const daily = type === "task_completed" && (metadata.daily === 1 || metadata.daily === "1" || metadata.daily === "true");
  return {
    id: str(r.id),
    roomId: str(r.room_id),
    userId: str(r.user_id),
    activityType: (daily ? "daily_done" : type) as ActivityLog["activityType"],
    metadata,
    createdAt: iso(r.created_at),
  };
};

export const fromReaction = (r: Row): Reaction => ({
  id: str(r.id),
  roomId: str(r.room_id),
  senderId: str(r.sender_id),
  targetUserId: str(r.target_user_id),
  relatedActivityId: strOrNull(r.related_activity_id),
  reactionType: str(r.reaction_type) as Reaction["reactionType"],
  createdAt: iso(r.created_at),
});

export const fromMessage = (r: Row): ChatMessage => ({
  id: str(r.id),
  hiddenAt: r.hidden_at ? str(r.hidden_at) : null,
  roomId: str(r.room_id),
  userId: str(r.user_id),
  content: str(r.content),
  photo: strOrNull(r.photo),
  createdAt: iso(r.created_at),
});

export const fromNotification = (r: Row): AppNotification => ({
  id: str(r.id),
  roomId: str(r.room_id),
  senderId: strOrNull(r.sender_id),
  targetUserId: str(r.target_user_id),
  kind: str(r.kind) as AppNotification["kind"],
  body: str(r.body),
  topic: (strOrNull(r.topic) as AppNotification["topic"]) ?? null,
  createdAt: iso(r.created_at),
  readAt: isoOrNull(r.read_at),
});

/* ───────── 型別 → row（insert 用的完整欄位） ───────── */

export const toRoom = (x: Room): Row => ({
  id: x.id,
  name: x.name,
  description: x.description,
  cover: x.cover,
  cover_photo: x.coverPhoto,
  theme: x.theme ?? null,
  mission: x.mission,
  motivation: x.motivation,
  hoped_change: x.hopedChange,
  expected_outcome: x.expectedOutcome,
  start_date: x.startDate,
  end_date: x.endDate,
  ends_on_goal: x.endsOnGoal,
  goal_mode: x.goalMode,
  goal_type: x.goalType,
  goal_unit: x.goalUnit,
  goal_target: x.goalTarget,
  invite_code: x.inviteCode,
  visibility: x.visibility,
  member_limit: x.memberLimit,
  status: x.status,
  created_by: x.createdBy,
  created_at: x.createdAt,
});

export const toMember = (x: RoomMember): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  role: x.role,
  joined_at: x.joinedAt,
  rest_dates: x.restDates,
  notify_prefs: x.notifyPrefs,
  reminder_time: x.reminderTime,
  reminder_tz: x.reminderTz,
  archived_at: x.archivedAt,
});

export const toTask = (x: Task): Row => ({
  id: x.id,
  room_id: x.roomId,
  title: x.title,
  description: x.description,
  tracking_type: x.trackingType,
  target_value: x.targetValue,
  target_period: x.targetPeriod,
  unit: x.unit,
  counts_toward_room: x.countsTowardRoom,
  owner_id: x.ownerId,
  input_mode: x.inputMode,
  only_date: x.onlyDate ?? null,
  is_private: x.isPrivate ?? false,
  schedule_days: x.scheduleDays,
  times_per_week: x.timesPerWeek,
  simple_check: x.simpleCheck,
  created_by: x.createdBy,
  created_at: x.createdAt,
});

export const toPersonalGoal = (x: PersonalGoal): Row => ({
  id: x.id,
  room_id: x.roomId,
  task_id: x.taskId,
  user_id: x.userId,
  target_value: x.targetValue,
  active: x.active,
});

export const toRecord = (x: TaskRecord): Row => ({
  id: x.id,
  room_id: x.roomId,
  task_id: x.taskId,
  user_id: x.userId,
  value: x.value,
  record_date: x.recordDate,
  note: x.note,
  photo: x.photo,
  record_source: x.recordSource,
  start_photo: x.startPhoto ?? null,
  start_note: x.startNote ?? "",
  created_at: x.createdAt,
});

/** roomId 由呼叫端從 task 查出（checklist_items 多一個 room_id 給 RLS 用） */
export const toChecklistItem = (x: ChecklistItem, roomId: string): Row => ({
  id: x.id,
  room_id: roomId,
  task_id: x.taskId,
  user_id: x.userId,
  title: x.title,
  is_completed: x.isCompleted,
  completed_at: x.completedAt,
  completed_by: x.completedBy,
  sort_order: x.sortOrder,
  is_daily: x.isDaily,
  plan_date: x.planDate,
});

export const toJournal = (x: JournalEntry): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  entry_date: x.entryDate,
  content: x.content,
  visibility: x.visibility,
  photo: x.photo,
  task_id: x.taskId,
  created_at: x.createdAt,
  updated_at: x.updatedAt,
});

export const toActivity = (x: ActivityLog): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  activity_type: x.activityType === "daily_done" ? "task_completed" : x.activityType,
  metadata: x.activityType === "daily_done" ? { ...x.metadata, daily: 1 } : x.metadata,
  created_at: x.createdAt,
});

export const toReaction = (x: Reaction): Row => ({
  id: x.id,
  room_id: x.roomId,
  sender_id: x.senderId,
  target_user_id: x.targetUserId,
  related_activity_id: x.relatedActivityId,
  reaction_type: x.reactionType,
  created_at: x.createdAt,
});

export const toMessage = (x: ChatMessage): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  content: x.content,
  photo: x.photo,
  created_at: x.createdAt,
});

export const toNotification = (x: AppNotification): Row => ({
  id: x.id,
  room_id: x.roomId,
  sender_id: x.senderId,
  target_user_id: x.targetUserId,
  kind: x.kind,
  body: x.body,
  topic: x.topic,
  created_at: x.createdAt,
  read_at: x.readAt,
});

/* ───────── v6：加入申請、公開房間、小測驗 ───────── */

export const fromJoinRequest = (r: Row): JoinRequest => ({
  id: str(r.id),
  roomId: str(r.room_id),
  userId: str(r.user_id),
  message: str(r.message),
  status: (str(r.status) || "pending") as JoinRequest["status"],
  createdAt: iso(r.created_at),
  decidedAt: isoOrNull(r.decided_at),
});

export const toJoinRequest = (x: JoinRequest): Row => ({
  id: x.id,
  room_id: x.roomId,
  user_id: x.userId,
  message: x.message,
  status: x.status,
  created_at: x.createdAt,
  decided_at: x.decidedAt,
});

export const fromPublicRoom = (r: Row): PublicRoom => ({
  id: str(r.id),
  name: str(r.name),
  description: str(r.description),
  cover: (str(r.cover) || "boat") as PublicRoom["cover"],
  mission: str(r.mission),
  motivation: str(r.motivation),
  startDate: dateKey(r.start_date),
  endDate: r.end_date == null ? null : dateKey(r.end_date),
  goalMode: (str(r.goal_mode) || "total") as PublicRoom["goalMode"],
  goalType: str(r.goal_type) as PublicRoom["goalType"],
  goalUnit: str(r.goal_unit),
  goalTarget: num(r.goal_target),
  memberCount: num(r.member_count),
  memberLimit: num(r.member_limit),
  ownerName: str(r.owner_name),
  createdAt: iso(r.created_at),
  myStatus: (strOrNull(r.my_status) as PublicRoom["myStatus"]) ?? null,
});

export const fromQuiz = (r: Row): Quiz => ({
  id: str(r.id),
  roomId: str(r.room_id),
  title: str(r.title),
  description: str(r.description),
  closesOn: r.closes_on == null ? null : dateKey(r.closes_on),
  createdBy: str(r.created_by),
  createdAt: iso(r.created_at),
});

export const toQuiz = (x: Quiz): Row => ({
  id: x.id,
  room_id: x.roomId,
  title: x.title,
  description: x.description,
  closes_on: x.closesOn,
  created_by: x.createdBy,
  created_at: x.createdAt,
});

const optionsOf = (v: unknown): string[] => {
  let o: unknown = v;
  if (typeof v === "string") {
    try {
      o = JSON.parse(v);
    } catch {
      o = [];
    }
  }
  return Array.isArray(o) ? o.map((x) => String(x)) : [];
};

/** keys：question_id → correct_index（quiz_keys 表，RLS 決定看不看得到） */
export const fromQuizQuestion = (r: Row, keys: Map<string, number>): QuizQuestion => ({
  id: str(r.id),
  quizId: str(r.quiz_id),
  roomId: str(r.room_id),
  kind: (str(r.kind) || "choice") as QuizQuestion["kind"],
  prompt: str(r.prompt),
  options: optionsOf(r.options),
  sortOrder: num(r.sort_order),
  correctIndex: keys.has(str(r.id)) ? keys.get(str(r.id))! : null,
});

export const toQuizQuestion = (x: QuizQuestion): Row => ({
  id: x.id,
  quiz_id: x.quizId,
  room_id: x.roomId,
  kind: x.kind,
  prompt: x.prompt,
  options: x.options,
  sort_order: x.sortOrder,
});

export const fromQuizAnswer = (r: Row): QuizAnswer => ({
  id: str(r.id),
  quizId: str(r.quiz_id),
  questionId: str(r.question_id),
  roomId: str(r.room_id),
  userId: str(r.user_id),
  choice: r.choice == null ? null : num(r.choice),
  text: str(r.text_answer),
  createdAt: iso(r.created_at),
});

export const toQuizAnswer = (x: QuizAnswer): Row => ({
  id: x.id,
  quiz_id: x.quizId,
  question_id: x.questionId,
  room_id: x.roomId,
  user_id: x.userId,
  choice: x.choice,
  text_answer: x.text,
  created_at: x.createdAt,
});

/* ───────── v14：封鎖、檢舉 ───────── */

export const fromBlock = (r: Row): Block => ({
  id: str(r.id),
  blockerId: str(r.blocker_id),
  blockedId: str(r.blocked_id),
  createdAt: iso(r.created_at),
});

export const toBlock = (x: Block): Row => ({
  id: x.id,
  blocker_id: x.blockerId,
  blocked_id: x.blockedId,
  created_at: x.createdAt,
});

export const fromReport = (r: Row): Report => ({
  id: str(r.id),
  reporterId: str(r.reporter_id),
  targetType: str(r.target_type) as Report["targetType"],
  targetId: str(r.target_id),
  targetUserId: strOrNull(r.target_user_id),
  roomId: strOrNull(r.room_id),
  reason: str(r.reason) as Report["reason"],
  note: str(r.note),
  createdAt: iso(r.created_at),
});

export const toReport = (x: Report): Row => ({
  id: x.id,
  reporter_id: x.reporterId,
  target_type: x.targetType,
  target_id: x.targetId,
  target_user_id: x.targetUserId,
  room_id: x.roomId,
  reason: x.reason,
  note: x.note,
  created_at: x.createdAt,
});

/** 舊資料（網頁版早期）存的「❤」少了 U+FE0F，和 App 的「❤️」比對不起來：愛心按了卻顯示在旁邊。統一補上。 */
export function normalizeEmoji(e: string): string {
  if (!e) return e;
  return /^[\u2764\u2665]$/.test(e) ? "❤️" : e === "\u2665\uFE0F" ? "❤️" : e;
}
