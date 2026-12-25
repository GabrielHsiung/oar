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
  /** 頭像照片（照片參照，見 lib/photos.ts uploadAvatar）；null 用名字首字 */
  avatarPhoto: string | null;
  /** 一句話自我介紹 */
  bio: string;
  /** 被敲一下的間隔：0＝隨時都能敲；>0＝同一個人每 N 秒只能敲我一次；-1＝不接受敲 */
  nudgeGapSeconds?: number;
  /** 被敲一下時要不要推播（關掉的話通知只留在 App 裡） */
  nudgePush?: boolean;
  /** 方案：free／plus（只能由後台或付款回呼修改；見 lib/plans.ts） */
  plan?: "free" | "plus";
  /** Plus 到期時間；null＝不到期 */
  planUntil?: ISOTime | null;
  /** 時區（IANA，例如 Asia/Taipei）；null／不給＝跟著裝置自動 */
  timezone?: string | null;
  /** 我的相框（拍拍 Plus；id 見 components/frames/frames.ts）；null＝不用 */
  frame?: string | null;
}

export type AvatarTone = "sea" | "leaf" | "sun" | "coral" | "sand";

/**
 * 目標模式：
 * - total：大家一起累積到共同總量
 * - per_member：每人目標 × 人數（goalTarget 是「每人」的量，人數變動時總量跟著變）
 * - individual：各自設定每天要做多少，船＝大家完成率的平均
 * - none：沒有共同目標，只看個人進度（不顯示船）
 */
export type GoalMode = "total" | "per_member" | "individual" | "none";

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
  /** 使用者上傳的封面照片（照片參照，見 lib/photos.ts）；null 用插畫 */
  coverPhoto: string | null;
  /** 特別房間主題（拍拍 Plus）；null／不給＝一般 */
  theme?: string | null;
  /** 我們想一起完成什麼？ */
  mission: string;
  /** 為什麼我們想做這件事？（出發初衷） */
  motivation: string;
  /** 旅程結束時，自己有什麼改變？ */
  hopedChange: string;
  /** 最後留下什麼成果？（一行一項） */
  expectedOutcome: string;
  startDate: DateKey;
  /** null = 不設期限 */
  endDate: DateKey | null;
  /** 達成共同目標時自動結束旅程 */
  endsOnGoal: boolean;
  goalMode: GoalMode;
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
  /** 通知設定 */
  notifyPrefs: NotifyPrefs;
  /** 每日提醒時間 "HH:MM"；null＝不提醒（伺服器每 5 分鐘檢查，今天還沒有紀錄才推播） */
  reminderTime: string | null;
  /** 提醒用的時區（IANA） */
  reminderTz: string;
  /** 我把這個房間封存了（只影響自己的列表）；null＝沒有 */
  archivedAt: ISOTime | null;
}

export interface NotifyPrefs {
  /** 夥伴開始任務 */
  started: boolean;
  /** 夥伴完成今天的目標 */
  done: boolean;
  /** 聊天室新訊息 */
  chat: boolean;
  /** 朋友剛拍了（只推播；M3）。沒有這個欄位＝開 */
  posted?: boolean;
}

/** 任務四種紀錄模式（PRD §6） */
export type TrackingType = "time" | "quantity" | "checklist" | "free";
export type InputMode = "amount" | "cumulative";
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
  /** null = 房間共同任務；有值 = 只屬於那個成員的個人任務 */
  ownerId: ID | null;
  /**
   * 數量型的輸入方式：
   * - amount：輸入這次做了多少（預設）
   * - cumulative：輸入「做到第幾」（例如讀到第 56 頁），系統用 cumulativeDelta() 算出這次的量再存成紀錄
   */
  inputMode: InputMode;
  /**
   * 排程：空陣列＝每天；有值＝只有這些星期（0＝週日 … 6＝週六）。
   * 不在排程的那天任務會收起來，也不影響連續天數。
   */
  scheduleDays: number[];
  /** 一週 N 天（哪天做都可以）；null＝不用。設定時 scheduleDays 不使用 */
  timesPerWeek: number | null;
  /** 打勾型：數量型、目標 1，畫面顯示成一個大勾勾 */
  simpleCheck: boolean;
  /** 只在這一天出現（像課表：每天不一樣的任務）；null／不給＝照排程 */
  onlyDate?: DateKey | null;
  /** 私人小任務：只有自己看得到（任務、紀錄、清單都不給別人看，也不寫進動態） */
  isPrivate?: boolean;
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
  /** 出發時拍的照片與一句話（拍照開始計時）；沒有為 null／空字串 */
  startPhoto?: string | null;
  startNote?: string;
}

export type RecordSource = "timer" | "manual" | "input";

/** 一筆實際行動紀錄。進度只從這裡計算（PRD §2.3）。time 型的 value 單位是分鐘 */
export interface TaskRecord {
  /** 房主隱藏（或被多人檢舉自動隱藏）的時間；有值＝大家都看不到 */
  hiddenAt?: ISOTime | null;
  id: ID;
  roomId: ID;
  taskId: ID;
  userId: ID;
  value: number;
  recordDate: DateKey;
  note: string;
  /** 照片參照（見 lib/photos.ts）；null = 沒有照片 */
  photo: string | null;
  recordSource: RecordSource;
  /** 計時紀錄：出發時的照片與一句話（抵達照在 photo／note） */
  startPhoto?: string | null;
  startNote?: string;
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
  /** 每日清單：每天重新打勾（勾選存在 ChecklistCheck），isCompleted 不使用 */
  isDaily: boolean;
  /** 每日計畫：只出現在這一天（像讀經計畫每天讀的不一樣）；null＝每天都有 */
  planDate: DateKey | null;
}

/** 每日清單某一天的打勾 */
export interface ChecklistCheck {
  id: ID;
  roomId: ID;
  itemId: ID;
  userId: ID;
  checkDate: DateKey;
}

export type JournalVisibility = "private" | "room";

export interface JournalEntry {
  /** 房主隱藏（或被多人檢舉自動隱藏）的時間；有值＝大家都看不到 */
  hiddenAt?: ISOTime | null;
  id: ID;
  roomId: ID;
  userId: ID;
  entryDate: DateKey;
  content: string;
  visibility: JournalVisibility;
  /** 照片參照；null＝沒有 */
  photo: string | null;
  /** 從計時備註來的心得會連到任務 */
  taskId: ID | null;
  createdAt: ISOTime;
  updatedAt: ISOTime;
}

/** 貼文（日誌心得／行動紀錄）的愛心與留言 */
export type PostKind = "journal" | "record";

export interface PostLike {
  id: ID;
  roomId: ID;
  userId: ID;
  targetKind: PostKind;
  targetId: ID;
  /** 表情回應，預設 ❤️；一人對一則貼文一個 */
  emoji: string;
  createdAt: ISOTime;
}

export interface PostComment {
  /** 房主隱藏（或被多人檢舉自動隱藏）的時間；有值＝大家都看不到 */
  hiddenAt?: ISOTime | null;
  id: ID;
  roomId: ID;
  userId: ID;
  targetKind: PostKind;
  targetId: ID;
  content: string;
  createdAt: ISOTime;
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
  | "daily_done"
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

/** 聊天室訊息 */
export interface ChatMessage {
  /** 房主隱藏（或被多人檢舉自動隱藏）的時間；有值＝大家都看不到 */
  hiddenAt?: ISOTime | null;
  id: ID;
  roomId: ID;
  userId: ID;
  content: string;
  photo: string | null;
  createdAt: ISOTime;
}

export type NotificationKind = "nudge" | "started" | "done" | "chat";
/** 系統通知的主題（kind 為 nudge、senderId 為 null） */
export type NotificationTopic = "join_request" | "join_approved" | "join_rejected" | "quiz";

/** 通知：敲提醒、夥伴開始／達標、聊天 */
export interface AppNotification {
  id: ID;
  roomId: ID;
  senderId: ID | null;
  targetUserId: ID;
  kind: NotificationKind;
  body: string;
  /** 申請加入、核可結果、房主出題等系統通知；一般通知為 null */
  topic: NotificationTopic | null;
  createdAt: ISOTime;
  readAt: ISOTime | null;
}

/* ───────── 探索公開房間與加入申請（v6） ───────── */

export type JoinStatus = "pending" | "approved" | "rejected";

/** 加入申請：申請人看得到自己的；房主看得到自己房間的 */
export interface JoinRequest {
  id: ID;
  roomId: ID;
  userId: ID;
  message: string;
  status: JoinStatus;
  createdAt: ISOTime;
  decidedAt: ISOTime | null;
}

/** 探索頁的公開房間（不是成員也看得到的欄位） */
export interface PublicRoom {
  id: ID;
  name: string;
  description: string;
  cover: CoverKey;
  mission: string;
  motivation: string;
  startDate: DateKey;
  endDate: DateKey | null;
  goalMode: GoalMode;
  goalType: GoalType;
  goalUnit: string;
  goalTarget: number;
  memberCount: number;
  memberLimit: number;
  ownerName: string;
  createdAt: ISOTime;
  /** 我跟這個房間的關係 */
  myStatus: "member" | JoinStatus | null;
}

/* ───────── 階段回顧：房主出的小測驗／反思題（v6） ───────── */

export interface Quiz {
  id: ID;
  roomId: ID;
  title: string;
  description: string;
  /** 截止日（含）；null＝不截止 */
  closesOn: DateKey | null;
  createdBy: ID;
  createdAt: ISOTime;
}

export type QuizQuestionKind = "choice" | "text";

export interface QuizQuestion {
  id: ID;
  quizId: ID;
  roomId: ID;
  /** choice：選擇題；text：反思題（寫一段話，沒有對錯） */
  kind: QuizQuestionKind;
  prompt: string;
  options: string[];
  sortOrder: number;
  /** 正確答案；房主一直有，成員作答後才有（正式模式由 RLS 控制），反思題為 null */
  correctIndex: number | null;
}

export interface QuizAnswer {
  id: ID;
  quizId: ID;
  questionId: ID;
  roomId: ID;
  userId: ID;
  choice: number | null;
  text: string;
  createdAt: ISOTime;
}

/** 封鎖（只有自己看得到自己的清單） */
export interface Block {
  id: ID;
  blockerId: ID;
  blockedId: ID;
  createdAt: ISOTime;
}

export type ReportTargetType = "post" | "comment" | "user" | "room";
export type ReportReason = "nudity" | "harassment" | "spam" | "violence" | "other";

/** 檢舉（只看得到自己送出的；送出後被檢舉的內容馬上對自己隱藏） */
export interface Report {
  id: ID;
  reporterId: ID;
  targetType: ReportTargetType;
  targetId: ID;
  /** 被檢舉內容的作者 */
  targetUserId: ID | null;
  roomId: ID | null;
  reason: ReportReason;
  note: string;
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
  checklistChecks: ChecklistCheck[];
  journalEntries: JournalEntry[];
  reactions: Reaction[];
  activities: ActivityLog[];
  messages: ChatMessage[];
  notifications: AppNotification[];
  postLikes: PostLike[];
  postComments: PostComment[];
  joinRequests: JoinRequest[];
  quizzes: Quiz[];
  quizQuestions: QuizQuestion[];
  quizAnswers: QuizAnswer[];
  /** 我封鎖的人 */
  blocks: Block[];
  /** 我送出的檢舉 */
  reports: Report[];
  /** 雙向封鎖的人（正式模式由 hidden_user_ids() 算出，含封鎖我的人、不分誰封鎖誰；只用來隱藏內容） */
  hiddenUserIds: ID[];
}
