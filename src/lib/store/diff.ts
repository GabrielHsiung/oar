/**
 * 正式模式的差異同步：比對 action 前後的 PrototypeState（依 id），
 * 算出要寫回資料庫的 insert／update／delete。純函式，方便單元檢查。
 *
 * - 順序：先刪除（children → parents），再新增／修改（parents → children）。
 * - update 只送「有變、而且 migration 有 grant 的欄位」；沒有可送的欄位就略過。
 * - mission_revisions（trigger 寫）、task_sessions（只走 RPC）、profiles 不走差異同步。
 */
import type { ChecklistItem, ID, PrototypeState } from "../types";
import {
  toActivity,
  toBlock,
  toReport,
  toChecklistCheck,
  toJoinRequest,
  toQuiz,
  toQuizAnswer,
  toQuizQuestion,
  toPostComment,
  toPostLike,
  toChecklistItem,
  toJournal,
  toMember,
  toMessage,
  toNotification,
  toProfile,
  toPersonalGoal,
  toReaction,
  toRecord,
  toRoom,
  toTask,
  type Row,
} from "./mappers";

export type SyncedKey =
  | "rooms"
  | "members"
  | "tasks"
  | "personalGoals"
  | "checklistItems"
  | "checklistChecks"
  | "postLikes"
  | "postComments"
  | "joinRequests"
  | "quizzes"
  | "quizQuestions"
  | "quizAnswers"
  | "records"
  | "journalEntries"
  | "activities"
  | "reactions"
  | "messages"
  | "notifications"
  | "profiles"
  | "blocks"
  | "reports";

export type TableName =
  | "rooms"
  | "room_members"
  | "tasks"
  | "personal_goals"
  | "checklist_items"
  | "checklist_checks"
  | "post_likes"
  | "post_comments"
  | "join_requests"
  | "quizzes"
  | "quiz_questions"
  | "quiz_answers"
  | "task_records"
  | "journal_entries"
  | "activity_logs"
  | "reactions"
  | "messages"
  | "notifications"
  | "profiles"
  | "blocks"
  | "reports";

export type SyncOp =
  | { kind: "insert"; table: TableName; rows: Row[] }
  | { kind: "update"; table: TableName; id: ID; patch: Row }
  | { kind: "delete"; table: TableName; ids: ID[] };

interface TableSpec {
  key: SyncedKey;
  table: TableName;
  /** 需要 state 時（checklist 要查 task 的 room） */
  toRow: (item: { id: ID }, ctx: { prev: PrototypeState; next: PrototypeState }) => Row | null;
  /** 允許 update 的欄位（對應 migration 的 grant／RLS）。空 = 不送 update */
  updatable: string[];
  /** RLS 有 delete policy 才送 */
  canDelete: boolean;
  /** 不送 insert（例如 profiles 由 trigger 建立） */
  noInsert?: boolean;
}

const checklistRoomId = (item: ChecklistItem, prev: PrototypeState, next: PrototypeState): ID | null =>
  (next.tasks.find((t) => t.id === item.taskId) ?? prev.tasks.find((t) => t.id === item.taskId))?.roomId ?? null;

/** parents → children（外鍵順序） */
export const TABLE_SPECS: TableSpec[] = [
  {
    // profiles 由註冊 trigger 建立；前端只會更新自己的（RLS：只能改自己）
    key: "profiles",
    table: "profiles",
    toRow: (x) => toProfile(x as PrototypeState["profiles"][number]),
    updatable: ["display_name", "avatar_tone", "avatar_photo", "bio", "nudge_gap_seconds", "nudge_push", "timezone", "frame"],
    canDelete: false,
    noInsert: true,
  },
  {
    key: "rooms",
    table: "rooms",
    toRow: (x) => toRoom(x as PrototypeState["rooms"][number]),
    updatable: [
      "name",
      "description",
      "cover",
      "theme",
      "mission",
      "motivation",
      "hoped_change",
      "expected_outcome",
      "start_date",
      "end_date",
      "goal_unit",
      "goal_target",
      "member_limit",
      "visibility",
      "goal_mode",
      "goal_type",
      "ends_on_goal",
      "cover_photo",
    ],
    canDelete: false,
  },
  {
    key: "members",
    table: "room_members",
    toRow: (x) => toMember(x as PrototypeState["members"][number]),
    updatable: ["rest_dates", "notify_prefs", "reminder_time", "reminder_tz", "archived_at"],
    canDelete: true,
  },
  {
    key: "tasks",
    table: "tasks",
    toRow: (x) => toTask(x as PrototypeState["tasks"][number]),
    updatable: ["title", "description", "target_value", "target_period", "unit", "counts_toward_room", "input_mode", "schedule_days", "times_per_week", "simple_check", "only_date", "is_private"],
    canDelete: true,
  },
  {
    key: "personalGoals",
    table: "personal_goals",
    toRow: (x) => toPersonalGoal(x as PrototypeState["personalGoals"][number]),
    updatable: ["target_value", "active"],
    canDelete: true,
  },
  {
    key: "checklistItems",
    table: "checklist_items",
    toRow: (x, { prev, next }) => {
      const item = x as ChecklistItem;
      const roomId = checklistRoomId(item, prev, next);
      return roomId ? toChecklistItem(item, roomId) : null;
    },
    updatable: ["title", "is_completed", "completed_at", "completed_by", "sort_order", "plan_date"],
    canDelete: true,
  },
  {
    key: "checklistChecks",
    table: "checklist_checks",
    toRow: (x) => toChecklistCheck(x as PrototypeState["checklistChecks"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    key: "records",
    table: "task_records",
    toRow: (x) => toRecord(x as PrototypeState["records"][number]),
    updatable: ["value", "note", "photo"],
    canDelete: true,
  },
  {
    key: "journalEntries",
    table: "journal_entries",
    toRow: (x) => toJournal(x as PrototypeState["journalEntries"][number]),
    updatable: ["content", "visibility", "updated_at", "photo"],
    canDelete: true,
  },
  {
    key: "activities",
    table: "activity_logs",
    toRow: (x) => toActivity(x as PrototypeState["activities"][number]),
    updatable: [],
    canDelete: false,
  },
  {
    key: "reactions",
    table: "reactions",
    toRow: (x) => toReaction(x as PrototypeState["reactions"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    key: "messages",
    table: "messages",
    toRow: (x) => toMessage(x as PrototypeState["messages"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    key: "postLikes",
    table: "post_likes",
    toRow: (x) => toPostLike(x as PrototypeState["postLikes"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    key: "postComments",
    table: "post_comments",
    toRow: (x) => toPostComment(x as PrototypeState["postComments"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    // 申請與審核走 RPC；前端只會取消（刪除）自己還在等的申請
    key: "joinRequests",
    table: "join_requests",
    toRow: (x) => toJoinRequest(x as PrototypeState["joinRequests"][number]),
    updatable: [],
    canDelete: true,
    noInsert: true,
  },
  {
    // 出題走 RPC create_quiz；房主可改標題／說明／截止日、刪除
    key: "quizzes",
    table: "quizzes",
    toRow: (x) => toQuiz(x as PrototypeState["quizzes"][number]),
    updatable: ["title", "description", "closes_on"],
    canDelete: true,
    noInsert: true,
  },
  {
    key: "quizQuestions",
    table: "quiz_questions",
    toRow: (x) => toQuizQuestion(x as PrototypeState["quizQuestions"][number]),
    updatable: [],
    canDelete: false,
    noInsert: true,
  },
  {
    key: "quizAnswers",
    table: "quiz_answers",
    toRow: (x) => toQuizAnswer(x as PrototypeState["quizAnswers"][number]),
    updatable: [],
    canDelete: false,
  },
  {
    // 前端只會新增「敲一下」與標記已讀；其他通知由資料庫 trigger 產生
    key: "notifications",
    table: "notifications",
    toRow: (x) => toNotification(x as PrototypeState["notifications"][number]),
    updatable: ["read_at"],
    canDelete: true,
  },
  {
    // 封鎖：新增＝封鎖、刪除＝解除（RLS：只有自己的）
    key: "blocks",
    table: "blocks",
    toRow: (x) => toBlock(x as PrototypeState["blocks"][number]),
    updatable: [],
    canDelete: true,
  },
  {
    // 檢舉：只會新增（沒有 update／delete 政策）
    key: "reports",
    table: "reports",
    toRow: (x) => toReport(x as PrototypeState["reports"][number]),
    updatable: [],
    canDelete: false,
  },
];

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function diffStates(prev: PrototypeState, next: PrototypeState): SyncOp[] {
  const ctx = { prev, next };
  const deletes: SyncOp[] = [];
  const upserts: SyncOp[] = [];

  for (const spec of TABLE_SPECS) {
    const before = prev[spec.key] as { id: ID }[];
    const after = next[spec.key] as { id: ID }[];
    if (before === after) continue;

    const beforeById = new Map(before.map((x) => [x.id, x]));
    const afterIds = new Set(after.map((x) => x.id));

    const removed = before.filter((x) => !afterIds.has(x.id)).map((x) => x.id);
    if (removed.length && spec.canDelete) deletes.unshift({ kind: "delete", table: spec.table, ids: removed });

    const inserted: Row[] = [];
    const updates: SyncOp[] = [];
    for (const item of after) {
      const old = beforeById.get(item.id);
      if (!old) {
        if (spec.noInsert) continue;
        const row = spec.toRow(item, ctx);
        if (row) inserted.push(row);
        continue;
      }
      if (old === item || !spec.updatable.length) continue;
      const oldRow = spec.toRow(old, ctx);
      const newRow = spec.toRow(item, ctx);
      if (!oldRow || !newRow) continue;
      const patch: Row = {};
      for (const col of spec.updatable) if (!same(oldRow[col], newRow[col])) patch[col] = newRow[col];
      if (Object.keys(patch).length) updates.push({ kind: "update", table: spec.table, id: item.id, patch });
    }
    if (inserted.length) upserts.push({ kind: "insert", table: spec.table, rows: inserted });
    upserts.push(...updates);
  }

  return [...deletes, ...upserts];
}
