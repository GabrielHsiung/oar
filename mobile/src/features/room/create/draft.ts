/**
 * 建房精靈的草稿（RN-UX §6.6：4 步，合併網頁的「期間」與「目標」；初衷四問不放在建房裡）。
 * 草稿存 MMKV `room:draft`，關掉精靈也留著。
 */
import { MINUTES_UNIT } from "@paipai/core/format";
import { addDays, todayKey } from "@paipai/core/dates";
import type { CreateRoomInput, NewTaskInput } from "@paipai/core/store/actions";
import type { CoverKey, DateKey, GoalMode } from "@paipai/core/types";
import { readJSON, storage, writeJSON } from "@/lib/storage";
import { APP_LOCALES, localized, tr, trIn } from "@/i18n";

export type MainKind = "time" | "quantity" | "check" | "checklist";
export type PeriodKind = 7 | 21 | 30 | "custom" | "open";

export interface RoomDraft {
  name: string;
  /** 公開房（Plus，建立前要看過守則） */
  isPublic: boolean;
  cover: CoverKey;
  /** 相簿選的封面（本機檔；建好房間後才存成照片參照） */
  coverUri: string | null;
  template: string | null;
  mainTitle: string;
  mainKind: MainKind;
  /** 數量型單位 */
  unit: string;
  /** 每天目標（時間＝分鐘、數量＝單位） */
  daily: string;
  milestones: string[];
  goalMode: GoalMode;
  /** 共同目標（時間＝小時） */
  goalTarget: string;
  period: PeriodKind;
  endDate: DateKey;
}

export const DRAFT_KEY = "room:draft";
/** 建房時先放的初衷（後端要求非空）；房間首頁看到這句就顯示「寫下你們的初衷 ›」 */
/** 預設的出發初衷（依語言；建房時存進資料庫） */
export const defaultMotivation = () => tr("roomCreate.withAFewFriendsAlong");

/** 這段初衷是不是還沒改過的預設句（任何語言建的房間都認得） */
export function isDefaultMotivation(m: string): boolean {
  return APP_LOCALES.some((l) => trIn(l, "roomCreate.withAFewFriendsAlong") === m);
}
export const NAME_MAX = 20;

export const TEMPLATES: { id: string; label: string; emoji: string; line: string; apply: Partial<RoomDraft> }[] = localized(() => [
  {
    id: "bible",
    label: tr("roomCreate.bibleReading"),
    emoji: "📖",
    line: tr("roomCreate.readALittleEachDay"),
    apply: { cover: "book", mainTitle: tr("roomCreate.dailyBibleReading"), mainKind: "time", daily: "20", goalMode: "total", goalTarget: "50", period: 30 },
  },
  {
    id: "run",
    label: tr("roomCreate.fitness"),
    emoji: "🏃",
    line: tr("roomCreate.moveALittleEveryDay"),
    apply: { cover: "run", mainTitle: tr("roomCreate.todaysWorkout"), mainKind: "check", daily: "1", goalMode: "per_member", goalTarget: "21", period: 21 },
  },
  {
    id: "study",
    label: tr("roomCreate.reading"),
    emoji: "📚",
    line: tr("roomCreate.itsEasierToKeepReading"),
    apply: { cover: "pen", mainTitle: tr("roomCreate.dailyReading"), mainKind: "time", daily: "60", goalMode: "individual", goalTarget: "", period: 30 },
  },
  {
    id: "early",
    label: tr("roomCreate.earlyRising"),
    emoji: "🌅",
    line: tr("roomCreate.getUpEarlyTogetherAnd"),
    apply: { cover: "mountain", mainTitle: tr("roomCreate.earlyCheckIn"), mainKind: "check", daily: "1", goalMode: "per_member", goalTarget: "21", period: 21 },
  },
  {
    id: "custom",
    label: tr("common.custom"),
    emoji: "✨",
    line: tr("roomCreate.decideForYourselvesWhatTo"),
    apply: { cover: "boat", mainTitle: "", mainKind: "check", daily: "1", goalMode: "per_member", goalTarget: "", period: 30 },
  },
]);

export const MAIN_KINDS: { kind: MainKind; label: string; hint: string; emoji: string }[] = localized(() => [
  { kind: "check", label: tr("roomCreate.checkOff"), hint: tr("common.checkItOffWhenDone"), emoji: "✅" },
  { kind: "time", label: tr("roomCreate.time"), hint: tr("roomCreate.minutesAddUp"), emoji: "⏱️" },
  { kind: "quantity", label: tr("common.amount"), hint: tr("roomCreate.pagesChaptersKm"), emoji: "🔢" },
  { kind: "checklist", label: tr("roomCreate.checklist"), hint: tr("roomCreate.finishMilestonesTogether"), emoji: "🚩" },
]);

export function emptyDraft(): RoomDraft {
  return {
    isPublic: false,
    name: "",
    cover: "boat",
    coverUri: null,
    template: null,
    mainTitle: "",
    mainKind: "check",
    unit: tr("roomCreate.chapters"),
    daily: "1",
    milestones: ["", "", ""],
    // 預設：每個人各自打卡、30 天（船會依大家的打卡往前）
    goalMode: "per_member",
    goalTarget: "",
    period: 30,
    endDate: addDays(todayKey(), 29),
  };
}

export function loadDraft(): RoomDraft | null {
  const d = readJSON<RoomDraft>(DRAFT_KEY);
  return d && typeof d.name === "string" ? { ...emptyDraft(), ...d } : null;
}
export const saveDraft = (d: RoomDraft) => writeJSON(DRAFT_KEY, d);
export const clearDraft = () => storage.remove(DRAFT_KEY);

export function hasInput(d: RoomDraft) {
  return !!(d.name.trim() || d.template || d.coverUri);
}

export const cleanMilestones = (d: RoomDraft) => d.milestones.map((m) => m.trim()).filter(Boolean);

/** 有沒有共同總量要填 */
export const needsGoalTarget = (d: RoomDraft) => (d.goalMode === "total" || d.goalMode === "per_member") && d.mainKind !== "checklist";
export const needsDaily = (d: RoomDraft) => d.mainKind === "time" || d.mainKind === "quantity";

export function draftEnd(d: RoomDraft, start: DateKey = todayKey()): DateKey | null {
  if (d.period === "open") return null;
  if (d.period === "custom") return d.endDate >= start ? d.endDate : start;
  return addDays(start, d.period - 1);
}

export function unitOf(d: RoomDraft): string {
  if (d.mainKind === "time") return MINUTES_UNIT;
  if (d.mainKind === "check") return "次" /* i18n-exempt: stored value */;
  if (d.mainKind === "checklist") return "個里程碑" /* i18n-exempt: stored value */;
  return d.unit.trim() || "個" /* i18n-exempt: stored value */;
}

const positive = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) > 0;

/** 每一步能不能往下（回傳要提示的一句話；null＝可以） */
/** 能不能建立（回傳要提示的一句話；null＝可以）。單頁建房：只有名稱一定要填，每天做什麼沒填就用名稱 */
export function stepProblem(_step: number, d: RoomDraft): string | null {
  if (!d.name.trim()) return tr("roomCreate.giveYourJourneyAName");
  if (d.mainKind === "quantity" && !d.unit.trim()) return tr("roomCreate.amountsNeedAUnitLike");
  if (d.mainKind === "checklist" && cleanMilestones(d).length === 0) return tr("roomCreate.writeAtLeastOneMilestone");
  if (needsDaily(d) && !positive(d.daily)) return tr("roomCreate.theDailyGoalNeedsTo");
  if (needsGoalTarget(d) && d.goalTarget.trim() !== "" && !positive(d.goalTarget)) return tr("roomCreate.theSharedGoalNeedsTo");
  if (d.mainKind === "checklist" && d.goalMode !== "total" && d.goalMode !== "none") return tr("roomCreate.milestoneChecklistsWorkBestWith");
  return null;
}

/** 目標沒填時自動算：每人目標＝天數×每天；共同目標＝再乘 4 人（沒結束日期以 30 天算） */
function autoGoal(d: RoomDraft, days: number | null): number {
  const n = days ?? 30;
  const daily = needsDaily(d) ? Number(d.daily) || 1 : 1;
  const per = d.mainKind === "time" ? (n * daily) / 60 : n * daily;
  const v = d.goalMode === "total" ? per * 4 : per;
  return Math.max(1, Math.round(v));
}

export function toCreateInput(d: RoomDraft): CreateRoomInput {
  const start = todayKey();
  const end = draftEnd(d, start);
  const unit = unitOf(d);
  const counts = d.goalMode !== "none";
  const title = d.mainTitle.trim() || d.name.trim();
  const milestones = cleanMilestones(d);
  const main: NewTaskInput =
    d.mainKind === "checklist"
      ? { title, description: tr("roomCreate.milestonesWellPushForwardTogether"), trackingType: "checklist", targetValue: milestones.length, targetPeriod: "total", unit: "項" /* i18n-exempt: stored value */, countsTowardRoom: true, checklist: milestones }
      : d.mainKind === "check"
        ? { title, trackingType: "quantity", targetValue: 1, targetPeriod: "daily", unit: "次" /* i18n-exempt: stored value */, countsTowardRoom: counts, simpleCheck: true }
        : { title, trackingType: d.mainKind, targetValue: Number(d.daily), targetPeriod: "daily", unit, countsTowardRoom: counts };
  const days = end ? Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1 : null;
  const target = d.goalTarget.trim() ? Number(d.goalTarget) : autoGoal(d, days);
  const goalType = d.mainKind === "time" ? "time" : d.mainKind === "check" ? "count" : d.mainKind === "checklist" ? "checklist" : "quantity";
  const goalTarget =
    d.mainKind === "checklist"
      ? milestones.length
      : needsGoalTarget(d)
        ? d.mainKind === "time"
          ? Math.round(target * 60)
          : target
        : 1;

  return {
    name: d.name.trim().slice(0, NAME_MAX),
    description: "",
    cover: d.cover,
    // 初衷改在房間首頁寫（RN-UX §6.6）；後端要求非空，先放一句預設，房主隨時可以改
    mission: days ? tr("roomCreate.daysOfTogether", { days, title }) : tr("roomCreate.together", { title }),
    motivation: defaultMotivation(),
    hopedChange: "",
    expectedOutcome: "",
    startDate: start,
    endDate: end,
    endsOnGoal: false,
    goalMode: d.goalMode,
    goalType,
    goalUnit: unit,
    goalTarget,
    memberLimit: 8,
    theme: null,
    coverPhoto: null,
    tasks: [main],
  };
}
