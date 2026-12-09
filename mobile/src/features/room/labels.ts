/**
 * 房間畫面的文字（和網頁 components/home/labels.ts 同一套說法；不用「船」的比喻、不寫「錯過」）。
 */
import { formatAmount, formatNumber } from "@paipai/core/format";
import type { ActivityLog, ActivityType, GoalMode, MemberDayStatus, MissionField, ReactionType } from "@paipai/core/types";

export const MISSION_FIELDS: { field: MissionField; label: string; short: string; emoji: string; placeholder: string }[] = [
  { field: "mission", label: "我們想一起完成什麼？", short: "共同目標", emoji: "🎯", placeholder: "例如：30 天一起讀完馬太福音" },
  { field: "motivation", label: "為什麼我們想做這件事？", short: "出發初衷", emoji: "🧭", placeholder: "累的時候會想回來看的那句話" },
  { field: "hopedChange", label: "旅程結束時，希望自己有什麼改變？", short: "希望的改變", emoji: "🌱", placeholder: "例如：早上先安靜讀經，而不是先滑手機" },
  { field: "expectedOutcome", label: "最後想留下什麼成果？", short: "想留下的成果", emoji: "🎁", placeholder: "一行一項" },
];

export const GOAL_MODE_INFO: Record<GoalMode, { label: string; hint: string; emoji: string }> = {
  total: { label: "大家一起累積", hint: "全體加起來達到一個總量", emoji: "🤝" },
  per_member: { label: "每人目標 × 人數", hint: "每人一份，有人加入總量自動變多", emoji: "👥" },
  individual: { label: "各自設定", hint: "每個人每天做自己的量", emoji: "🙋" },
  none: { label: "不設共同目標", hint: "只看每個人自己的進度", emoji: "🌿" },
};

export const STATUS_WORD: Record<MemberDayStatus, string> = {
  done: "完成",
  active: "前進中",
  in_progress: "做了一些",
  resting: "休息",
  not_started: "還沒",
};

/** 鼓勵（動態上的回應） */
export const CHEERS: { type: ReactionType; emoji: string; label: string }[] = [
  { type: "cheer", emoji: "🔥", label: "加油" },
  { type: "great", emoji: "✨", label: "很棒" },
  { type: "keep_going", emoji: "🚀", label: "繼續" },
  { type: "heart", emoji: "❤️", label: "愛心" },
];

export const SYSTEM_ACTIVITIES: ActivityType[] = ["milestone", "mission_updated", "journey_ended"];

export const ACTIVITY_EMOJI: Record<ActivityType, string> = {
  joined: "👋",
  task_started: "⏱️",
  task_completed: "✅",
  record_added: "✏️",
  journal_shared: "📝",
  milestone: "🚩",
  mission_updated: "🧭",
  rest_day: "🌙",
  daily_done: "🎉",
  journey_ended: "🏆",
};

export function activityText(a: ActivityLog): string {
  const m = a.metadata;
  const title = m.taskTitle ? `「${m.taskTitle}」` : "任務";
  switch (a.activityType) {
    case "joined":
      return "加入了這段旅程";
    case "task_started":
      return `出發去做${title}`;
    case "task_completed":
      return `完成了${title}`;
    case "record_added": {
      const value = Number(m.value);
      const amount = value > 0 && m.unit ? ` ${formatAmount(value, String(m.unit))}` : "";
      return `記錄了${title}${amount}`;
    }
    case "journal_shared":
      return "留下了一則心得";
    case "milestone":
      return `共同進度到 ${m.percent}% 了`;
    case "mission_updated":
      return "更新了初衷";
    case "rest_day":
      return "今天休息一下 🌙";
    case "daily_done":
      return `完成了今天的${title}`;
    case "journey_ended":
      return m.reason === "goal" ? "達成目標，旅程完成" : "旅程抵達終點";
  }
}

export function shortAmount(value: number, unit: string): string {
  return `${formatNumber(value)} ${unit === "分鐘" ? "分" : unit}`;
}

/** 多行文字 → 清單 */
export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^[-•・\s]+/, "").trim())
    .filter(Boolean);
}
