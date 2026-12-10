/**
 * 房間畫面的文字（和網頁 components/home/labels.ts 同一套說法；不用「船」的比喻、不寫「錯過」）。
 */
import { formatAmount, formatNumber, MINUTES_UNIT, unitLabel } from "@paipai/core/format";
import type { ActivityLog, ActivityType, GoalMode, MemberDayStatus, MissionField, ReactionType } from "@paipai/core/types";
import { localized, tr } from "@/i18n";

export const MISSION_FIELDS: { field: MissionField; label: string; short: string; emoji: string; placeholder: string }[] = localized(() => [
  { field: "mission", label: tr("room.whatDoWeWantTo"), short: tr("room.sharedGoal"), emoji: "🎯", placeholder: tr("room.eGReadThroughMatthew") },
  { field: "motivation", label: tr("room.whyDoWeWantTo"), short: tr("room.whyWereSettingOff"), emoji: "🧭", placeholder: tr("room.theLineYoullWantTo") },
  { field: "hopedChange", label: tr("room.byTheEndHowDo"), short: tr("room.hopedForChange"), emoji: "🌱", placeholder: tr("room.eGStartTheMorning") },
  { field: "expectedOutcome", label: tr("room.whatDoYouWantTo"), short: tr("room.whatWellLeaveBehind"), emoji: "🎁", placeholder: tr("room.onePerLine") },
]);

export const GOAL_MODE_INFO: Record<GoalMode, { label: string; hint: string; emoji: string }> = localized(() => ({
  total: { label: tr("room.addItUpTogether"), hint: tr("room.everyonesTotalAddsUpTo"), emoji: "🤝" },
  per_member: { label: tr("room.goalPerPersonMembers"), hint: tr("room.oneShareEachSoThe"), emoji: "👥" },
  individual: { label: tr("room.everyoneSetsTheirOwn"), hint: tr("room.everyoneDoesTheirOwnAmount"), emoji: "🙋" },
  none: { label: tr("room.noSharedGoal"), hint: tr("room.justEveryonesOwnProgress"), emoji: "🌿" },
}));

export const STATUS_WORD: Record<MemberDayStatus, string> = localized(() => ({
  done: tr("room.done"),
  active: tr("common.onTheMove"),
  in_progress: tr("room.didSome"),
  resting: tr("room.rest"),
  not_started: tr("room.notYet"),
}));

/** 鼓勵（動態上的回應） */
export const CHEERS: { type: ReactionType; emoji: string; label: string }[] = localized(() => [
  { type: "cheer", emoji: "🔥", label: tr("room.youGotThis") },
  { type: "great", emoji: "✨", label: tr("room.awesome") },
  { type: "keep_going", emoji: "🚀", label: tr("common.continue") },
  { type: "heart", emoji: "❤️", label: tr("room.heart") },
]);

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
  const title = m.taskTitle ? tr("room.quotedTaskTitle", { taskTitle: m.taskTitle }) : tr("common.tasks");
  switch (a.activityType) {
    case "joined":
      return tr("room.joinedTheJourney");
    case "task_started":
      return tr("room.setOffOn", { title });
    case "task_completed":
      return tr("room.finished", { title });
    case "record_added": {
      const value = Number(m.value);
      const amount = value > 0 && m.unit ? ` ${formatAmount(value, String(m.unit))}` : "";
      return tr("room.logged", { title, amount });
    }
    case "journal_shared":
      return tr("room.leftAReflection");
    case "milestone":
      return tr("room.sharedProgressHit", { percent: m.percent });
    case "mission_updated":
      return tr("room.updatedWhyWeStarted");
    case "rest_day":
      return tr("room.isTakingARestDay");
    case "daily_done":
      return tr("room.finishedTodays", { title });
    case "journey_ended":
      return m.reason === "goal" ? tr("room.reachedTheGoalJourneyComplete") : tr("room.reachedTheFinishLine");
  }
}

export function shortAmount(value: number, unit: string): string {
  return `${formatNumber(value)} ${unitLabel(unit === MINUTES_UNIT ? "分" : unit, value)}`; // i18n-exempt: unit key
}

/** 多行文字 → 清單 */
export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^[-•・\s]+/, "").trim()) // i18n-exempt: bullet characters
    .filter(Boolean);
}
