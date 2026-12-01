/**
 * 領域型別。欄位對應 PRD §15 的資料表（camelCase），Phase 2 接 Supabase 時直接對照。
 */

export type ID = string;
/** 本地日期字串 YYYY-MM-DD（依使用者時區） */
export type DateKey = string;
/** ISO 時間戳記 */
export type ISOTime = string;

export interface Profile {
  id: ID;
  displayName: string;
  /** 頭像底色（token 名稱：sea / leaf / sun / coral / sand） */
  avatarTone: AvatarTone;
}

export type AvatarTone = "sea" | "leaf" | "sun" | "coral" | "sand";

/** 共同進度的主要計量方式（PRD §5.1 D） */
export type GoalType = "time" | "count" | "quantity" | "pages" | "distance" | "checklist";

export type RoomStatus = "active" | "ended";
export type Visibility = "private" | "public";

/** 房間封面：預設簡單插圖 */
export type CoverKey = "boat" | "book" | "run" | "code" | "pen" | "mountain";

export interface Room {
  id: ID;
  name: string;
  description: string;
  cover: CoverKey;
  /** 我們想一起完成什麼？ */
  mission: string;
  /** 為什麼我們想做這件事？（出發初衷） */
  motivation: string;
  /** 旅程結束時，自己有什麼改變？ */
  hopedChange: string;
  /** 最後留下什麼成果？（一行一項） */
  expectedOutcome: string;
  startDate: DateKey;
  endDate: DateKey;
  goalType: GoalType;
  /** 顯示用單位，例如「分鐘」「章」「公里」 */
  goalUnit: string;
  /** 共同目標總量。checklist 型為里程碑數量 */
  goalTarget: number;
  inviteCode: string;
  visibility: Visibility;
  memberLimit: number;
  status: RoomStatus;
  createdBy: ID;
  createdAt: ISOTime;
}

export type MissionField = "mission" | "motivation" | "hopedChange" | "expectedOutcome";

/** 共同使命的修改紀錄（PRD §5.2：不可無聲改變原本的約定） */
export interface MissionRevision {
  id: ID;
  roomId: ID;
  field: MissionField;
  before: string;
  after: string;
  editedBy: ID;
  editedAt: ISOTime;
}

export type MemberRole = "admin" | "member";

export interface RoomMember {
  id: ID;
  roomId: ID;
  userId: ID;
  role: MemberRole;
  joinedAt: ISOTime;
  /** 設定為休息日的日期 */
  restDates: DateKey[];
}

/** 任務四種紀錄模式（PRD §6） */
export type TrackingType = "time" | "quantity" | "checklist" | "free";
export type TargetPeriod = "daily" | "weekly" | "total";

export interface Task {
  id: ID;
  roomId: ID;
  title: string;
  description: string;
  trackingType: TrackingType;
  /** 預設目標值（每個人可用 PersonalGoal 覆寫）。time 型單位是分鐘 */
  targetValue: number;
  targetPeriod: TargetPeriod;
  /** time 型固定為「分鐘」 */
  unit: string;
  /** 是否計入房間的共同船隻進度（單位必須與房間 goalUnit 相同） */
  countsTowardRoom: boolean;
  createdBy: ID;
  createdAt: ISOTime;
}

export interface PersonalGoal {
  id: ID;
  roomId: ID;
  taskId: ID;
  userId: ID;
  targetValue: number;
  active: boolean;
}

export type SessionStatus = "running" | "paused";

/**
 * 進行中的計時。結束時轉成一筆 TaskRecord（recordSource = "timer"）並刪除 session。
 * 時長一律由時間戳記計算：elapsed = accumulatedSeconds + (now - resumedAt)。
 */
export interface TaskSession {
  id: ID;
  roomId: ID;
  taskId: ID;
  userId: ID;
  startTime: ISOTime;
  /** 目前這一段開始的時間；暫停中為 null */
  resumedAt: ISOTime | null;
  /** 先前各段已累積的秒數 */
  accumulatedSeconds: number;
  status: SessionStatus;
}

export type RecordSource = "timer" | "manual" | "input";

/** 一筆實際行動紀錄。進度只從這裡計算（PRD §2.3）。time 型的 value 單位是分鐘 */
export interface TaskRecord {
  id: ID;
  roomId: ID;
  taskId: ID;
  userId: ID;
  value: number;
  recordDate: DateKey;
  note: string;
  recordSource: RecordSource;
  createdAt: ISOTime;
}

export interface ChecklistItem {
  id: ID;
  taskId: ID;
  /** null = 房間共同里程碑；有值 = 個人 Checklist */
  userId: ID | null;
  title: string;
  isCompleted: boolean;
  completedAt: ISOTime | null;
  completedBy: ID | null;
  sortOrder: number;
}

export type JournalVisibility = "private" | "room";

export interface JournalEntry {
  id: ID;
  roomId: ID;
  userId: ID;
  entryDate: DateKey;
  content: string;
  visibility: JournalVisibility;
  createdAt: ISOTime;
  updatedAt: ISOTime;
}

export type ReactionType = "cheer" | "great" | "keep_going" | "heart";

export interface Reaction {
  id: ID;
  roomId: ID;
  senderId: ID;
  targetUserId: ID;
  relatedActivityId: ID | null;
  reactionType: ReactionType;
  createdAt: ISOTime;
}

export type ActivityType =
  | "joined"
  | "task_started"
  | "task_completed"
  | "record_added"
  | "journal_shared"
  | "milestone"
  | "mission_updated"
  | "rest_day"
  | "journey_ended";

export interface ActivityLog {
  id: ID;
  roomId: ID;
  userId: ID;
  activityType: ActivityType;
  /** 例：{ taskTitle, value, unit, percent } */
  metadata: Record<string, string | number>;
  createdAt: ISOTime;
}

/** 成員今日狀態（PRD §9.1） */
export type MemberDayStatus = "active" | "done" | "not_started" | "resting" | "in_progress";

/** Prototype 的完整資料快照 */
export interface PrototypeState {
  version: number;
  currentUserId: ID;
  profiles: Profile[];
  rooms: Room[];
  missionRevisions: MissionRevision[];
  members: RoomMember[];
  tasks: Task[];
  personalGoals: PersonalGoal[];
  sessions: TaskSession[];
  records: TaskRecord[];
  checklistItems: ChecklistItem[];
  journalEntries: JournalEntry[];
  reactions: Reaction[];
  activities: ActivityLog[];
}
