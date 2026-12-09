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
  fromBlock,
  fromReport,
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

/**
 * 錯誤的種類（決定待送佇列要不要重試）：
 * - network：連不上（沒網路、換網路、睡眠中）→ 留著重試；伺服器可能其實收到了
 * - auth：token 過期（剛連上網、還沒換新 token）→ 留著重試
 * - server：伺服器 5xx／429 → 留著重試幾次
 * - permanent：RLS、constraint、RPC 自己 raise 的驗證錯誤 → 丟掉，不然後面的寫入會永遠卡住
 */
export type SyncErrorKind = "network" | "auth" | "server" | "permanent";

/** Supabase 回來的錯誤（PostgREST／RPC）。message 是可以直接給使用者看的文字 */
export class SyncError extends Error {
  constructor(
    message: string,
    /** RPC 內 raise exception 的訊息（中文，直接顯示） */
    readonly userFacing = false,
    readonly kind: SyncErrorKind = "permanent",
    /** Postgres／PostgREST 的錯誤碼（23505 之類） */
    readonly code = "",
  ) {
    super(message);
    this.name = "SyncError";
  }
}

type PgError = { message: string; code?: string } | null;

/** 連不上伺服器（沒網路、換網路、睡眠中）：postgrest-js 回 code ""、message 以 TypeError／FetchError 開頭 */
export function isNetworkError(error: PgError): boolean {
  return !!error && !error.code && /fetch|network|load failed|TypeError|abort/i.test(error.message);
}

export const NETWORK_MESSAGE = "網路好像斷了，這個動作沒有存到，等連上再試一次。";

/** 常見的資料庫錯誤翻成看得懂的話（原本只會顯示英文原文） */
const FRIENDLY: Record<string, string> = {
  "23505": "這件事已經做過了（可能是在另一台裝置），已重新讀取。",
  "23514": "內容太長或格式不對，沒有存到。",
  "23503": "相關的資料已經被刪掉了，已重新讀取。",
  "42501": "沒有權限做這件事（可能已經不是成員，或旅程已經結束），已重新讀取。",
  "23502": "有欄位沒填到，沒有存到。",
};

/** JWT 過期／無效（PostgREST）：重新連上網路時 token 還沒換新，稍後重試就會好 */
const AUTH_CODES = new Set(["PGRST301", "PGRST302", "PGRST303"]);

export function toSyncError(error: NonNullable<PgError>, status?: number): SyncError {
  const code = error.code ?? "";
  // P0001 = plpgsql raise exception：訊息是我們自己寫的中文
  if (code === "P0001") return new SyncError(error.message, true, "permanent", code);
  if (code && FRIENDLY[code]) return new SyncError(FRIENDLY[code], true, "permanent", code);
  if (isNetworkError(error)) return new SyncError(NETWORK_MESSAGE, true, "network", code);
  if (AUTH_CODES.has(code) || (status === 401 && /jwt/i.test(error.message))) return new SyncError(error.message, false, "auth", code);
  if (status !== undefined && (status >= 500 || status === 429 || status === 408)) return new SyncError(error.message, false, "server", code);
  return new SyncError(error.message, false, "permanent", code);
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
    blocks: [],
    reports: [],
    hiddenUserIds: [],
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

type StateKey = Exclude<keyof PrototypeState, "version" | "currentUserId">;

/** 每張表怎麼讀、讀進 state 的哪個欄位 */
const LOADERS: {
  table: string;
  key: StateKey;
  order: string[];
  since?: { col: string; days: number };
  map: (r: Row) => unknown;
  /** 讀不到（例如 migration 還沒套用）就當作空的，不要讓整個 App 打不開 */
  optional?: boolean;
}[] = [
  { table: "profiles", key: "profiles", order: ["id"], map: fromProfile },
  { table: "rooms", key: "rooms", order: ["created_at", "id"], map: fromRoom },
  { table: "room_members", key: "members", order: ["joined_at", "id"], map: fromMember },
  { table: "mission_revisions", key: "missionRevisions", order: ["edited_at", "id"], map: fromMissionRevision },
  { table: "tasks", key: "tasks", order: ["created_at", "id"], map: fromTask },
  { table: "personal_goals", key: "personalGoals", order: ["id"], map: fromPersonalGoal },
  { table: "task_sessions", key: "sessions", order: ["id"], map: fromSession },
  { table: "task_records", key: "records", order: ["created_at", "id"], map: fromRecord },
  { table: "checklist_items", key: "checklistItems", order: ["sort_order", "id"], map: fromChecklistItem },
  { table: "journal_entries", key: "journalEntries", order: ["created_at", "id"], map: fromJournal },
  { table: "activity_logs", key: "activities", order: ["created_at", "id"], since: { col: "created_at", days: 60 }, map: fromActivity },
  { table: "reactions", key: "reactions", order: ["created_at", "id"], since: { col: "created_at", days: 60 }, map: fromReaction },
  { table: "messages", key: "messages", order: ["created_at", "id"], since: { col: "created_at", days: 120 }, map: fromMessage },
  { table: "notifications", key: "notifications", order: ["created_at", "id"], since: { col: "created_at", days: 60 }, map: fromNotification },
  { table: "checklist_checks", key: "checklistChecks", order: ["check_date", "id"], map: fromChecklistCheck },
  { table: "post_likes", key: "postLikes", order: ["created_at", "id"], map: fromPostLike },
  { table: "post_comments", key: "postComments", order: ["created_at", "id"], map: fromPostComment },
  { table: "join_requests", key: "joinRequests", order: ["created_at", "id"], map: fromJoinRequest },
  { table: "quizzes", key: "quizzes", order: ["created_at", "id"], map: fromQuiz },
  { table: "quiz_answers", key: "quizAnswers", order: ["created_at", "id"], map: fromQuizAnswer },
  { table: "blocks", key: "blocks", order: ["created_at", "id"], map: fromBlock, optional: true },
  { table: "reports", key: "reports", order: ["created_at", "id"], map: fromReport, optional: true },
];

/** 雙向封鎖名單（hidden_user_ids）；還沒有這個函式就當作沒有 */
async function loadHiddenUserIds(client: SupabaseClient): Promise<ID[]> {
  try {
    const { data, error } = await client.rpc("hidden_user_ids");
    if (error || !Array.isArray(data)) return [];
    return (data as unknown[]).map(String);
  } catch {
    return [];
  }
}

/**
 * 這些表一變，「我看得到什麼」就可能跟著變（加入／退出房間、私人任務、加入申請帶出的個人資料），
 * 只能整份重讀；其他表可以只重讀自己。
 */
const NEEDS_FULL_RELOAD = new Set(["rooms", "room_members", "tasks", "join_requests"]);

export function needsFullReload(tables: Iterable<string>): boolean {
  for (const t of tables) if (NEEDS_FULL_RELOAD.has(t)) return true;
  return false;
}

async function loadQuizQuestions(client: SupabaseClient) {
  const [questions, keys] = await Promise.all([fetchAll(client, "quiz_questions", ["sort_order", "id"]), fetchAll(client, "quiz_keys", ["question_id"])]);
  const keyMap = new Map(keys.map((k) => [String(k.question_id), Number(k.correct_index)]));
  return questions.map((q) => fromQuizQuestion(q, keyMap));
}

/** 平行讀取所有我看得到的資料（RLS 會過濾），組成 PrototypeState */
export async function loadSnapshot(client: SupabaseClient, userId: ID): Promise<PrototypeState> {
  const part = await loadTables(client, null);
  return { ...emptyState(userId), ...part, version: SEED_VERSION, currentUserId: userId };
}

/**
 * 只重讀某幾張表（Realtime 告訴我們哪張表變了）。tables = null：全部。
 * 回傳只含那幾個欄位的部分 state，由呼叫端合併。
 */
export async function loadTables(client: SupabaseClient, tables: Iterable<string> | null): Promise<Partial<PrototypeState>> {
  const want = tables ? new Set(tables) : null;
  const pick = LOADERS.filter((l) => !want || want.has(l.table));
  const withQuiz = !want || want.has("quiz_questions") || want.has("quiz_keys");
  const withHidden = !want || want.has("blocks");
  const [rows, questions, hidden] = await Promise.all([
    Promise.all(pick.map((l) => (l.optional ? fetchAll(client, l.table, l.order, l.since).catch(() => []) : fetchAll(client, l.table, l.order, l.since)))),
    withQuiz ? loadQuizQuestions(client) : Promise.resolve(null),
    withHidden ? loadHiddenUserIds(client) : Promise.resolve(null),
  ]);
  const out: Partial<Record<StateKey, unknown>> = {};
  pick.forEach((l, i) => {
    out[l.key] = rows[i].map(l.map);
  });
  if (questions) out.quizQuestions = questions;
  if (hidden) out.hiddenUserIds = hidden;
  return out as Partial<PrototypeState>;
}

/* ───────── 寫入 ───────── */

/** update 被 RLS 擋下時 PostgREST 不會報錯、只是改到 0 筆：要自己檢查，不然畫面以為存好了 */
export const NOT_SAVED = "這個變更沒有存到（可能沒有權限，或資料已經被別人改掉／刪掉），已重新讀取。";

/**
 * 把同一張表、同樣 patch 的 update 合成一次（例如一次標記 30 則通知已讀：30 個請求 → 1 個）。
 * 只合併「相鄰」的 update，保持原本的執行順序。
 */
export function batchOps(ops: SyncOp[]): (SyncOp | { kind: "updateMany"; table: SyncOp["table"]; ids: ID[]; patch: Row })[] {
  const out: (SyncOp | { kind: "updateMany"; table: SyncOp["table"]; ids: ID[]; patch: Row })[] = [];
  for (const op of ops) {
    const last = out[out.length - 1];
    if (op.kind === "update" && last && (last.kind === "update" || last.kind === "updateMany") && last.table === op.table && JSON.stringify(last.patch) === JSON.stringify(op.patch)) {
      out[out.length - 1] = { kind: "updateMany", table: op.table, patch: op.patch, ids: last.kind === "update" ? [last.id, op.id] : [...last.ids, op.id] };
      continue;
    }
    out.push(op);
  }
  return out;
}

/** id 清單放在網址上（?id=in.(…)），一次最多 100 個，避免網址太長被擋 */
const ID_CHUNK = 100;
const chunks = <T,>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / ID_CHUNK) }, (_, i) => xs.slice(i * ID_CHUNK, (i + 1) * ID_CHUNK));

export interface ApplyOptions {
  /**
   * 重送（之前失敗過，伺服器可能已經收到一部分）：insert 改成「id 已經有了就略過」，
   * 其他唯一鍵衝突（23505）也當作已經做過了。
   */
  retry?: boolean;
  /** 從第幾步（batchOps 之後的索引）接著做 */
  from?: number;
  /** 每完成一步回報（待送佇列存進度，重送時不用從頭來） */
  onProgress?: (done: number) => void;
}

/**
 * 依序執行差異（diffStates 已排好外鍵順序）；任何一步失敗就丟出 SyncError（kind 決定要不要重試）。
 * 連不上不在這裡重試：交給待送佇列（outbox.ts）留著、連上再送。
 */
export async function applyOps(client: SupabaseClient, ops: SyncOp[], opts: ApplyOptions = {}): Promise<void> {
  const steps = batchOps(ops);
  for (let i = opts.from ?? 0; i < steps.length; i++) {
    const op = steps[i];
    if (op.kind === "insert") {
      const { error, status } = opts.retry
        ? await client.from(op.table).upsert(op.rows, { onConflict: "id", ignoreDuplicates: true })
        : await client.from(op.table).insert(op.rows);
      if (error && !(opts.retry && error.code === "23505")) throw toSyncError(error, status);
    } else {
      for (const ids of chunks(op.kind === "update" ? [op.id] : op.ids)) {
        if (op.kind === "delete") {
          const { error, status } = await client.from(op.table).delete().in("id", ids);
          if (error) throw toSyncError(error, status);
          continue;
        }
        const { data, error, status } = await client.from(op.table).update(op.patch).in("id", ids).select("id");
        if (error) throw toSyncError(error, status);
        if ((data?.length ?? 0) < ids.length) throw new SyncError(NOT_SAVED, true);
      }
    }
    opts.onProgress?.(i + 1);
  }
}

export async function callRpc<T = unknown>(client: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error, status } = await client.rpc(fn, args);
  if (error) throw toSyncError(error, status);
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
    theme: room.theme ?? null,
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

/** 任何一張表有變更就呼叫 onChange(表名)；回傳取消訂閱函式 */
export function subscribeChanges(client: SupabaseClient, userId: ID, onChange: (table: string) => void): () => void {
  let channel = client.channel(`oar-sync-${userId}-${Math.random().toString(36).slice(2, 8)}`);
  for (const table of REALTIME_TABLES) {
    channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange(table));
  }
  // 斷線（手機睡眠、換網路）期間的變更不會補送：重新連上時整份重讀一次
  let dropped = false;
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      if (dropped) onChange("*");
      dropped = false;
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") dropped = true;
  });
  return () => {
    void client.removeChannel(channel);
  };
}
