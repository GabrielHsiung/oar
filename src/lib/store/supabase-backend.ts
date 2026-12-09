/**
 * 正式模式（Supabase）的讀寫：讀快照、寫回差異、呼叫 RPC、訂閱 Realtime。
 * 只被 prototype-store.tsx 使用；頁面不直接碰這裡。
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SEED_VERSION } from "../mock/seed";
import type { ChecklistItem, ID, PrototypeState, Room, Task } from "../types";
import type { SyncOp } from "./diff";
import {
  fromActivity,
  fromChecklistCheck,
  fromChecklistItem,
  fromJoinRequest,
  fromQuiz,
  fromQuizAnswer,
  fromQuizQuestion,
  fromPostComment,
  fromPostLike,
  fromJournal,
  fromMember,
  fromMessage,
  fromMissionRevision,
  fromNotification,
  fromPersonalGoal,
  fromProfile,
  fromReaction,
  fromRecord,
  fromRoom,
  fromSession,
  fromTask,
  type Row,
} from "./mappers";

/** Supabase 回來的錯誤（PostgREST／RPC）。message 是可以直接給使用者看的文字 */
export class SyncError extends Error {
  constructor(
    message: string,
    /** RPC 內 raise exception 的訊息（中文，直接顯示） */
    readonly userFacing = false,
  ) {
    super(message);
    this.name = "SyncError";
  }
}

type PgError = { message: string; code?: string } | null;

function toSyncError(error: NonNullable<PgError>): SyncError {
  // P0001 = plpgsql raise exception：訊息是我們自己寫的中文
  return new SyncError(error.message, error.code === "P0001");
}

/** 沒登入時給頁面的空資料 */
export function emptyState(currentUserId: ID = ""): PrototypeState {
  return {
    version: SEED_VERSION,
    currentUserId,
    profiles: [],
    rooms: [],
    missionRevisions: [],
    members: [],
    tasks: [],
    personalGoals: [],
    sessions: [],
    records: [],
    checklistItems: [],
    checklistChecks: [],
    journalEntries: [],
    reactions: [],
    activities: [],
    messages: [],
    notifications: [],
    postLikes: [],
    postComments: [],
    joinRequests: [],
    quizzes: [],
    quizQuestions: [],
    quizAnswers: [],
  };
}

/* ───────── 讀取 ───────── */

/** PostgREST 預設每次最多 1000 筆（max-rows 可能更小），所以依實際拿到的筆數往後翻頁 */
const PAGE_SIZE = 1000;

/** since：只讀這個時間之後的（動態、通知、聊天這類越用越多、但舊的很少回頭看的資料） */
async function fetchAll(client: SupabaseClient, table: string, order: string[], since?: { col: string; days: number }): Promise<Row[]> {
  const out: Row[] = [];
  let total: number | null = null;
  const sinceIso = since ? new Date(Date.now() - since.days * 86_400_000).toISOString() : null;
  for (;;) {
    let q = client.from(table).select("*", out.length === 0 ? { count: "exact" } : undefined);
    if (since && sinceIso) q = q.gte(since.col, sinceIso);
    for (const col of order) q = q.order(col, { ascending: true });
    const { data, error, count } = await q.range(out.length, out.length + PAGE_SIZE - 1);
    if (error) throw toSyncError(error);
    if (total === null) total = count ?? null;
    const rows = (data ?? []) as Row[];
    out.push(...rows);
    if (rows.length === 0) break;
    if (total !== null ? out.length >= total : rows.length < PAGE_SIZE) break;
  }
  return out;
}

/** 平行讀取所有我看得到的資料（RLS 會過濾），組成 PrototypeState */
export async function loadSnapshot(client: SupabaseClient, userId: ID): Promise<PrototypeState> {
  const [profiles, rooms, members, revisions, tasks, goals, sessions, records, checklist, journal, activities, reactions, messages, notifications, checks, likes, comments, joins, quizzes, questions, keys, answers] =
    await Promise.all([
      fetchAll(client, "profiles", ["id"]),
      fetchAll(client, "rooms", ["created_at", "id"]),
      fetchAll(client, "room_members", ["joined_at", "id"]),
      fetchAll(client, "mission_revisions", ["edited_at", "id"]),
      fetchAll(client, "tasks", ["created_at", "id"]),
      fetchAll(client, "personal_goals", ["id"]),
      fetchAll(client, "task_sessions", ["id"]),
      fetchAll(client, "task_records", ["created_at", "id"]),
      fetchAll(client, "checklist_items", ["sort_order", "id"]),
      fetchAll(client, "journal_entries", ["created_at", "id"]),
      fetchAll(client, "activity_logs", ["created_at", "id"], { col: "created_at", days: 60 }),
      fetchAll(client, "reactions", ["created_at", "id"], { col: "created_at", days: 60 }),
      fetchAll(client, "messages", ["created_at", "id"], { col: "created_at", days: 120 }),
      fetchAll(client, "notifications", ["created_at", "id"], { col: "created_at", days: 60 }),
      fetchAll(client, "checklist_checks", ["check_date", "id"]),
      fetchAll(client, "post_likes", ["created_at", "id"]),
      fetchAll(client, "post_comments", ["created_at", "id"]),
      fetchAll(client, "join_requests", ["created_at", "id"]),
      fetchAll(client, "quizzes", ["created_at", "id"]),
      fetchAll(client, "quiz_questions", ["sort_order", "id"]),
      fetchAll(client, "quiz_keys", ["question_id"]),
      fetchAll(client, "quiz_answers", ["created_at", "id"]),
    ]);
  const keyMap = new Map(keys.map((k) => [String(k.question_id), Number(k.correct_index)]));
  return {
    version: SEED_VERSION,
    currentUserId: userId,
    profiles: profiles.map(fromProfile),
    rooms: rooms.map(fromRoom),
    missionRevisions: revisions.map(fromMissionRevision),
    members: members.map(fromMember),
    tasks: tasks.map(fromTask),
    personalGoals: goals.map(fromPersonalGoal),
    sessions: sessions.map(fromSession),
    records: records.map(fromRecord),
    checklistItems: checklist.map(fromChecklistItem),
    journalEntries: journal.map(fromJournal),
    reactions: reactions.map(fromReaction),
    activities: activities.map(fromActivity),
    messages: messages.map(fromMessage),
    notifications: notifications.map(fromNotification),
    checklistChecks: checks.map(fromChecklistCheck),
    postLikes: likes.map(fromPostLike),
    postComments: comments.map(fromPostComment),
    joinRequests: joins.map(fromJoinRequest),
    quizzes: quizzes.map(fromQuiz),
    quizQuestions: questions.map((q) => fromQuizQuestion(q, keyMap)),
    quizAnswers: answers.map(fromQuizAnswer),
  };
}

/* ───────── 寫入 ───────── */

/** 依序執行差異（diffStates 已排好外鍵順序）；任何一步失敗就丟出 */
export async function applyOps(client: SupabaseClient, ops: SyncOp[]): Promise<void> {
  for (const op of ops) {
    let error: PgError = null;
    if (op.kind === "insert") ({ error } = await client.from(op.table).insert(op.rows));
    else if (op.kind === "update") ({ error } = await client.from(op.table).update(op.patch).eq("id", op.id));
    else ({ error } = await client.from(op.table).delete().in("id", op.ids));
    if (error) throw toSyncError(error);
  }
}

export async function callRpc<T = unknown>(client: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw toSyncError(error);
  return data as T;
}

/**
 * create_room 的參數（camelCase 的 CreateRoomInput＋id、tasks[].id）。
 * 由本地樂觀建立的房間／任務組成，確保 id 與本地一致，精靈可以直接導頁。
 */
export function createRoomPayload(room: Room, tasks: Task[], items: ChecklistItem[]): Record<string, unknown> {
  return {
    id: room.id,
    name: room.name,
    description: room.description,
    cover: room.cover,
    coverPhoto: room.coverPhoto,
    mission: room.mission,
    motivation: room.motivation,
    hopedChange: room.hopedChange,
    expectedOutcome: room.expectedOutcome,
    startDate: room.startDate,
    endDate: room.endDate,
    endsOnGoal: room.endsOnGoal,
    goalMode: room.goalMode,
    goalType: room.goalType,
    goalUnit: room.goalUnit,
    goalTarget: room.goalTarget,
    memberLimit: room.memberLimit,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      trackingType: t.trackingType,
      targetValue: t.targetValue,
      targetPeriod: t.targetPeriod,
      unit: t.unit,
      countsTowardRoom: t.countsTowardRoom,
      inputMode: t.inputMode,
      scheduleDays: t.scheduleDays,
      timesPerWeek: t.timesPerWeek,
      simpleCheck: t.simpleCheck,
      checklistDaily: items.some((c) => c.taskId === t.id && c.isDaily),
      checklist: items
        .filter((c) => c.taskId === t.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => c.title),
    })),
  };
}

/* ───────── Realtime ───────── */

/** migration 裡加入 supabase_realtime publication 的表 */
export const REALTIME_TABLES = [
  "rooms",
  "room_members",
  "tasks",
  "task_sessions",
  "task_records",
  "checklist_items",
  "journal_entries",
  "activity_logs",
  "reactions",
  "mission_revisions",
  "messages",
  "notifications",
  "personal_goals",
  "profiles",
  "checklist_checks",
  "post_likes",
  "post_comments",
  "join_requests",
  "quizzes",
  "quiz_questions",
  "quiz_keys",
  "quiz_answers",
] as const;

/** 任何一張表有變更就呼叫 onChange；回傳取消訂閱函式 */
export function subscribeChanges(client: SupabaseClient, userId: ID, onChange: () => void): () => void {
  let channel = client.channel(`oar-sync-${userId}-${Math.random().toString(36).slice(2, 8)}`);
  for (const table of REALTIME_TABLES) {
    channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange());
  }
  channel.subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
