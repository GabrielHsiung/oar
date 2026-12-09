/**
 * 建房精靈的草稿（RN-UX §6.6：4 步，合併網頁的「期間」與「目標」；初衷四問不放在建房裡）。
 * 草稿存 MMKV `room:draft`，關掉精靈也留著。
 */
import { addDays, todayKey } from "@paipai/core/dates";
import type { CreateRoomInput, NewTaskInput } from "@paipai/core/store/actions";
import type { CoverKey, DateKey, GoalMode } from "@paipai/core/types";
import { readJSON, storage, writeJSON } from "@/lib/storage";

export type MainKind = "time" | "quantity" | "check" | "checklist";
export type PeriodKind = 7 | 21 | 30 | "custom" | "open";

export interface RoomDraft {
  name: string;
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
export const DEFAULT_MOTIVATION = "找幾個朋友一起，比一個人走得更遠。";
export const NAME_MAX = 20;

export const TEMPLATES: { id: string; label: string; emoji: string; line: string; apply: Partial<RoomDraft> }[] = [
  {
    id: "bible",
    label: "讀經",
    emoji: "📖",
    line: "每天讀一點，彼此提醒",
    apply: { cover: "book", mainTitle: "每日讀經", mainKind: "time", daily: "20", goalMode: "total", goalTarget: "50", period: 30 },
  },
  {
    id: "run",
    label: "運動",
    emoji: "🏃",
    line: "每天動一動，不求快只求不斷",
    apply: { cover: "run", mainTitle: "今天運動", mainKind: "check", daily: "1", goalMode: "per_member", goalTarget: "21", period: 21 },
  },
  {
    id: "study",
    label: "讀書",
    emoji: "📚",
    line: "有人也在讀，比較讀得下去",
    apply: { cover: "pen", mainTitle: "每日讀書", mainKind: "time", daily: "60", goalMode: "individual", goalTarget: "", period: 30 },
  },
  {
    id: "early",
    label: "早起",
    emoji: "🌅",
    line: "一起早起，拍下今天的第一道光",
    apply: { cover: "mountain", mainTitle: "早起打卡", mainKind: "check", daily: "1", goalMode: "per_member", goalTarget: "21", period: 21 },
  },
  {
    id: "custom",
    label: "自訂",
    emoji: "✨",
    line: "自己決定要一起做什麼",
    apply: { cover: "boat", mainTitle: "", mainKind: "check", daily: "1", goalMode: "none", goalTarget: "", period: 30 },
  },
];

export const MAIN_KINDS: { kind: MainKind; label: string; hint: string; emoji: string }[] = [
  { kind: "check", label: "打勾", hint: "做了就打勾", emoji: "✅" },
  { kind: "time", label: "時間", hint: "累積分鐘", emoji: "⏱️" },
  { kind: "quantity", label: "數量", hint: "頁、章、公里", emoji: "🔢" },
  { kind: "checklist", label: "清單", hint: "一起完成幾個里程碑", emoji: "🚩" },
];

export function emptyDraft(): RoomDraft {
  return {
    name: "",
    cover: "boat",
    coverUri: null,
    template: null,
    mainTitle: "",
    mainKind: "check",
    unit: "章",
    daily: "1",
    milestones: ["", "", ""],
    goalMode: "none",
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
  if (d.mainKind === "time") return "分鐘";
  if (d.mainKind === "check") return "次";
  if (d.mainKind === "checklist") return "個里程碑";
  return d.unit.trim() || "個";
}

const positive = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) > 0;

/** 每一步能不能往下（回傳要提示的一句話；null＝可以） */
export function stepProblem(step: number, d: RoomDraft): string | null {
  if (step === 0) {
    if (!d.name.trim()) return "幫旅程取個名字吧";
  }
  if (step === 1) {
    if (!d.mainTitle.trim()) return "寫下主要任務的名字";
    if (d.mainKind === "quantity" && !d.unit.trim()) return "數量要有單位，例如「章」";
    if (d.mainKind === "checklist" && cleanMilestones(d).length === 0) return "至少寫一個里程碑";
  }
  if (step === 2) {
    if (needsDaily(d) && !positive(d.daily)) return "每天的目標要大於 0";
    if (needsGoalTarget(d) && !positive(d.goalTarget)) return "共同目標要大於 0";
    if (d.mainKind === "checklist" && d.goalMode !== "total" && d.goalMode !== "none") return "里程碑清單適合「大家一起累積」";
  }
  return null;
}

export function toCreateInput(d: RoomDraft): CreateRoomInput {
  const start = todayKey();
  const end = draftEnd(d, start);
  const unit = unitOf(d);
  const counts = d.goalMode !== "none";
  const title = d.mainTitle.trim();
  const milestones = cleanMilestones(d);
  const main: NewTaskInput =
    d.mainKind === "checklist"
      ? { title, description: "大家一起推進的里程碑。", trackingType: "checklist", targetValue: milestones.length, targetPeriod: "total", unit: "項", countsTowardRoom: true, checklist: milestones }
      : d.mainKind === "check"
        ? { title, trackingType: "quantity", targetValue: 1, targetPeriod: "daily", unit: "次", countsTowardRoom: counts, simpleCheck: true }
        : { title, trackingType: d.mainKind, targetValue: Number(d.daily), targetPeriod: "daily", unit, countsTowardRoom: counts };
  const goalType = d.mainKind === "time" ? "time" : d.mainKind === "check" ? "count" : d.mainKind === "checklist" ? "checklist" : "quantity";
  const goalTarget =
    d.mainKind === "checklist"
      ? milestones.length
      : needsGoalTarget(d)
        ? d.mainKind === "time"
          ? Math.round(Number(d.goalTarget) * 60)
          : Number(d.goalTarget)
        : 1;
  const days = end ? Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1 : null;
  return {
    name: d.name.trim().slice(0, NAME_MAX),
    description: "",
    cover: d.cover,
    // 初衷改在房間首頁寫（RN-UX §6.6）；後端要求非空，先放一句預設，房主隨時可以改
    mission: days ? `${days} 天一起「${title}」` : `一起「${title}」`,
    motivation: DEFAULT_MOTIVATION,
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
