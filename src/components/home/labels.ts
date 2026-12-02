import {
  CircleCheck,
  CircleCheckBig,
  Compass,
  Flag,
  Flame,
  Gift,
  Heart,
  Moon,
  NotebookPen,
  PenLine,
  Play,
  Rocket,
  Sparkles,
  Sprout,
  Target,
  Trophy,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/components/ui/App";
import { formatAmount, formatNumber } from "@/lib/format";
import type { ActivityLog, ActivityType, GoalType, MissionField, ReactionType } from "@/lib/types";

/** 鼓勵反應（PRD §9.2）。順序即顯示順序 */
export const REACTIONS: { type: ReactionType; label: string; Icon: LucideIcon }[] = [
  { type: "cheer", label: "加油！", Icon: Flame },
  { type: "great", label: "很棒！", Icon: Sparkles },
  { type: "keep_going", label: "繼續努力！", Icon: Rocket },
  { type: "heart", label: "愛心", Icon: Heart },
];

/** 共同使命四個欄位的問句 */
export const MISSION_FIELDS: { field: MissionField; label: string; short: string; Icon: LucideIcon; tone: Tone }[] = [
  { field: "mission", label: "我們想一起完成什麼？", short: "共同目標", Icon: Target, tone: "sea" },
  { field: "motivation", label: "為什麼我們想做這件事？", short: "出發初衷", Icon: Compass, tone: "sea" },
  { field: "hopedChange", label: "旅程結束時，我們希望自己有什麼改變？", short: "希望的改變", Icon: Sprout, tone: "leaf" },
  { field: "expectedOutcome", label: "我們希望最後留下什麼成果？", short: "希望留下的成果", Icon: Gift, tone: "sun" },
];

export const MISSION_FIELD_LABEL: Record<MissionField, string> = Object.fromEntries(
  MISSION_FIELDS.map((f) => [f.field, f.short]),
) as Record<MissionField, string>;

export const GOAL_TYPE_LABEL: Record<GoalType, string> = {
  time: "時間",
  count: "次數",
  quantity: "數量",
  pages: "頁數／章節",
  distance: "距離",
  checklist: "Checklist／里程碑",
};

/** 房間層級的動態（不是某個人的努力），不提供鼓勵 */
export const SYSTEM_ACTIVITIES: ActivityType[] = ["milestone", "mission_updated", "journey_ended"];

/** 多行文字 → 清單（預期成果一行一項） */
export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^[-•・\s]+/, "").trim())
    .filter(Boolean);
}

/** 動態的一句描述（不含名字） */
export function activityText(a: ActivityLog): string {
  const m = a.metadata;
  const title = m.taskTitle ? `「${m.taskTitle}」` : "任務";
  switch (a.activityType) {
    case "joined":
      return "加入了這段旅程";
    case "task_started":
      return `開始${title}`;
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
      return `共同進度達到 ${m.percent}%`;
    case "mission_updated":
      return "更新了共同使命";
    case "rest_day":
      return "今天休息一天";
    case "daily_done":
      return `完成了今天的${title}`;
    case "journey_ended":
      return m.reason === "goal" ? "達成目標，旅程完成" : "結束了這段旅程";
  }
}

/** 動態類型對應的圖示與色調（Design v2） */
export const ACTIVITY_ICON: Record<ActivityType, { Icon: LucideIcon; tone: Tone }> = {
  joined: { Icon: UserPlus, tone: "sea" },
  task_started: { Icon: Play, tone: "sea" },
  task_completed: { Icon: CircleCheck, tone: "leaf" },
  record_added: { Icon: PenLine, tone: "sea" },
  journal_shared: { Icon: NotebookPen, tone: "coral" },
  milestone: { Icon: Flag, tone: "leaf" },
  mission_updated: { Icon: Compass, tone: "sun" },
  rest_day: { Icon: Moon, tone: "sand" },
  daily_done: { Icon: CircleCheckBig, tone: "leaf" },
  journey_ended: { Icon: Trophy, tone: "leaf" },
};

/** 動態的精簡一句（不含名字），例如「完成每日讀經」 */
export function activityShort(a: ActivityLog): string {
  const m = a.metadata;
  const title = m.taskTitle ? String(m.taskTitle) : "任務";
  switch (a.activityType) {
    case "joined":
      return "加入旅程";
    case "task_started":
      return `開始${title}`;
    case "task_completed":
      return `完成${title}`;
    case "record_added": {
      const value = Number(m.value);
      return value > 0 && m.unit ? `${title} +${shortAmount(value, String(m.unit))}` : `記錄${title}`;
    }
    case "journal_shared":
      return "分享心得";
    case "milestone":
      return `共同進度 ${m.percent}%`;
    case "mission_updated":
      return "更新共同使命";
    case "rest_day":
      return "休息一天";
    case "daily_done":
      return `完成了今天的${title}`;
    case "journey_ended":
      return m.reason === "goal" ? "達成目標，旅程完成" : "旅程抵達終點";
  }
}

/** 短單位：「25 分」「3 章」 */
export function shortAmount(value: number, unit: string): string {
  return `${formatNumber(value)} ${unit === "分鐘" ? "分" : unit}`;
}

/** 「8/20 分」「2/6 項」 */
export function shortRatio(value: number, target: number, unit: string): string {
  return `${formatNumber(value)}/${shortAmount(target, unit)}`;
}
