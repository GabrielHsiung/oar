/**
 * 建立房間流程（PRD §5.1）的草稿資料、範本、驗證與轉換。
 * 純資料與純函式，畫面元件只負責顯示與輸入。
 */
import { addDays, diffDays, todayKey } from "@/lib/dates";
import type { CreateRoomInput, NewTaskInput } from "@/lib/store/prototype-store";
import type { CoverKey, DateKey, GoalMode, GoalType, TrackingType } from "@/lib/types";
import { DEFAULT_SCHEDULE, scheduleToInput, scheduleValid, scheduleWords, type ScheduleValue } from "@/components/tasks/SchedulePicker";

export type ExtraType = TrackingType;

export interface ExtraTaskDraft {
  key: string;
  title: string;
  trackingType: ExtraType;
  /** 每日目標；time 型為分鐘；checklist / free 不用 */
  target: string;
  /** quantity 型的單位 */
  unit: string;
  /** 什麼時候做；沒有＝每天 */
  schedule?: ScheduleValue;
  /** 打勾型（quantity、目標 1 次） */
  simpleCheck?: boolean;
  /** checklist 型：每天重新打勾（每日清單） */
  daily?: boolean;
  /** 每日清單的小項目 */
  items?: string[];
}

/** 結束方式：選結束日期／不設期限／達成目標就結束（可另外設最晚日期） */
export type EndMode = "date" | "open" | "goal";

export interface RoomDraft {
  /* 1 基本資料 */
  name: string;
  description: string;
  cover: CoverKey;
  /** 特別主題（拍拍 Plus）；null／不給＝一般 */
  theme?: string | null;
  memberLimit: string;
  /* 2 共同使命 */
  mission: string;
  motivation: string;
  hopedChange: string;
  expectedOutcome: string;
  /* 3 目標期間 */
  startDate: DateKey;
  endMode: EndMode;
  /** YYYY-MM-DD；"" = 沒選（endMode = goal 時可以不選） */
  endDate: string;
  /* 4 目標 */
  goalMode: GoalMode;
  goalType: GoalType;
  goalUnit: string;
  goalTarget: string;
  /** 時間型的共同目標用小時或分鐘輸入 */
  timeInput: "hour" | "minute";
  milestones: string[];
  mainTitle: string;
  /** 主任務每日目標（時間型為分鐘） */
  mainTarget: string;
  /** 主任務什麼時候做 */
  mainSchedule: ScheduleValue;
  /** 主任務打勾型（只有「次數」計量可用：目標 1 次） */
  mainSimpleCheck: boolean;
  extras: ExtraTaskDraft[];
}

export type DraftErrors = Partial<Record<string, string>>;

export const STEPS = ["基本資料", "共同使命", "期間", "目標", "確認與邀請"] as const;

export const MAX_EXTRAS = 2;

/* ───────── 計量方式 ───────── */

export const GOAL_TYPES: { value: GoalType; label: string; hint: string }[] = [
  { value: "time", label: "時間", hint: "累積分鐘數，例如讀書、讀經、練琴" },
  { value: "count", label: "次數", hint: "完成幾次，例如運動、禱告" },
  { value: "quantity", label: "數量", hint: "例如單字、題目、杯水" },
  { value: "pages", label: "頁數／章節", hint: "例如讀了幾頁、幾章" },
  { value: "distance", label: "距離", hint: "例如跑步、騎車的公里數" },
  { value: "checklist", label: "里程碑", hint: "一起完成一份清單，例如專案階段" },
];

/** 切換計量方式時帶入的預設值 */
export const GOAL_DEFAULTS: Record<GoalType, { unit: string; mainTitle: string; mainTarget: string; unitOptions?: string[] }> = {
  time: { unit: "分鐘", mainTitle: "每日專注時間", mainTarget: "30" },
  count: { unit: "次", mainTitle: "每日完成", mainTarget: "1", unitOptions: ["次", "回", "組"] },
  quantity: { unit: "個", mainTitle: "每日數量", mainTarget: "10", unitOptions: ["個", "題", "字", "杯"] },
  pages: { unit: "章", mainTitle: "每日閱讀", mainTarget: "1", unitOptions: ["章", "頁", "節"] },
  distance: { unit: "公里", mainTitle: "每日距離", mainTarget: "3", unitOptions: ["公里", "公尺"] },
  checklist: { unit: "個里程碑", mainTitle: "共同里程碑", mainTarget: "0" },
};

/** 額外任務的類型選項；check＝打勾型（數量型＋simpleCheck） */
export type ExtraKind = ExtraType | "check";

export const EXTRA_TYPES: { value: ExtraKind; label: string }[] = [
  { value: "time", label: "時間" },
  { value: "quantity", label: "數量" },
  { value: "check", label: "打勾" },
  { value: "checklist", label: "清單" },
  { value: "free", label: "自由" },
];

export const extraKind = (x: ExtraTaskDraft): ExtraKind => (x.simpleCheck && x.trackingType === "quantity" ? "check" : x.trackingType);

/** 主任務能不能設成打勾型：計量是「次數」 */
export const mainCanCheck = (d: RoomDraft) => d.goalType === "count";
export const mainIsCheck = (d: RoomDraft) => mainCanCheck(d) && d.mainSimpleCheck;

/** 一行人話：「一週任選 3 天，做了就打勾」 */
export function extraSummary(x: ExtraTaskDraft): string {
  const sched = x.schedule ?? DEFAULT_SCHEDULE;
  const kind = extraKind(x);
  if (kind === "checklist" && !x.daily) return "清單，一項一項完成";
  const how =
    kind === "check"
      ? "做了就打勾"
      : kind === "checklist"
        ? "勾完所有小項目＝完成"
        : kind === "free"
          ? "寫下做了什麼"
          : kind === "time"
            ? `每次 ${x.target || 0} 分鐘`
            : `每次 ${x.target || 0} ${x.unit}`;
  return `${scheduleWords(sched)}，${how}`;
}

/** 結束日期快選（天數，含開始日） */
export const DAY_QUICK = [7, 21, 30, 90] as const;

export const MAX_DAYS = 365;

/* ───────── 目標模式 ───────── */

export const GOAL_MODES: { value: GoalMode; label: string; hint: string }[] = [
  { value: "total", label: "大家一起累積", hint: "全體加起來達到一個總量" },
  { value: "per_member", label: "每人目標 × 人數", hint: "每人一份，有人加入總量自動變多" },
  { value: "individual", label: "各自設定", hint: "每個人每天做自己的量" },
  { value: "none", label: "不設共同目標", hint: "只看每個人自己的進度" },
];

export const COVER_LABELS: Record<CoverKey, string> = {
  boat: "航行",
  book: "閱讀",
  run: "運動",
  code: "專案",
  pen: "學習",
  mountain: "挑戰",
};

let seq = 0;
export const newKey = () => `x${Date.now().toString(36)}${(seq++).toString(36)}`;

export function emptyExtra(kind: ExtraKind = "free"): ExtraTaskDraft {
  if (kind === "check") return { key: newKey(), title: "", trackingType: "quantity", target: "1", unit: "次", simpleCheck: true };
  const type = kind;
  return {
    key: newKey(),
    title: "",
    trackingType: type,
    target: type === "time" ? "15" : type === "quantity" ? "1" : "",
    unit: type === "quantity" ? "個" : "",
    daily: type === "checklist" ? true : undefined,
    items: type === "checklist" ? ["", ""] : undefined,
  };
}

export function emptyDraft(): RoomDraft {
  return {
    name: "",
    description: "",
    cover: "boat",
    theme: null,
    memberLimit: "8",
    mission: "",
    motivation: "",
    hopedChange: "",
    expectedOutcome: "",
    startDate: todayKey(),
    endMode: "date",
    endDate: addDays(todayKey(), 29),
    goalMode: "total",
    goalType: "time",
    goalUnit: "分鐘",
    goalTarget: "",
    timeInput: "hour",
    milestones: ["", "", ""],
    mainTitle: GOAL_DEFAULTS.time.mainTitle,
    mainTarget: GOAL_DEFAULTS.time.mainTarget,
    mainSchedule: { ...DEFAULT_SCHEDULE },
    mainSimpleCheck: false,
    extras: [],
  };
}

/* ───────── 範本 ───────── */

export interface RoomTemplate {
  id: string;
  label: string;
  /** 旅程天數（含開始日），用來算結束日期 */
  days: number;
  apply: () => Omit<RoomDraft, "startDate" | "endDate" | "endMode">;
}

/** 帶入範本：保留使用者選的開始日，結束日期依範本天數算 */
export function applyTemplate(t: RoomTemplate, startDate: DateKey): RoomDraft {
  return { ...t.apply(), startDate, endMode: "date", endDate: addDays(startDate, t.days - 1) };
}

export const TEMPLATES: RoomTemplate[] = [
  {
    id: "bible",
    label: "30 天讀經同行",
    days: 30,
    apply: () => ({
      name: "30 天讀經同行",
      description: "每天一起讀一點經文，彼此提醒、彼此代禱。",
      cover: "book",
      memberLimit: "8",
      mission: "30 天一起讀完馬太福音，大家合計累積 50 小時讀經。",
      motivation: "希望透過一起讀經，更認識耶穌，也建立穩定親近神的習慣。",
      hopedChange: "每天早上先安靜讀經，而不是先滑手機。",
      expectedOutcome: "完成馬太福音 28 章\n每人留下閱讀心得\n建立持續讀經的習慣",
      goalMode: "total",
      goalType: "time",
      goalUnit: "分鐘",
      goalTarget: "50",
      timeInput: "hour",
      milestones: ["", "", ""],
      mainTitle: "每日讀經",
      mainTarget: "20",
      mainSchedule: { ...DEFAULT_SCHEDULE },
      mainSimpleCheck: false,
      extras: [
        { key: newKey(), title: "讀完的章數", trackingType: "quantity", target: "1", unit: "章" },
        { key: newKey(), title: "今天的領受", trackingType: "free", target: "", unit: "" },
      ],
    }),
  },
  {
    id: "run",
    label: "21 天運動習慣",
    days: 21,
    apply: () => ({
      name: "21 天運動同行",
      description: "每天動一動，不求快，只求不斷。",
      cover: "run",
      memberLimit: "10",
      mission: "21 天每個人每天至少運動一次，每人完成 21 次。",
      motivation: "工作久坐、體力變差，想找夥伴一起把運動變成習慣。",
      hopedChange: "不用靠意志力，也會自然地出門走走或跑步。",
      expectedOutcome: "每人完成 21 天運動紀錄\n找到一個自己喜歡的運動方式",
      goalMode: "per_member",
      goalType: "count",
      goalUnit: "次",
      goalTarget: "21",
      timeInput: "hour",
      milestones: ["", "", ""],
      mainTitle: "今天運動",
      mainTarget: "1",
      mainSchedule: { ...DEFAULT_SCHEDULE },
      mainSimpleCheck: true,
      extras: [{ key: newKey(), title: "運動時間", trackingType: "time", target: "30", unit: "" }],
    }),
  },
  {
    id: "exam",
    label: "90 天備考",
    days: 90,
    apply: () => ({
      name: "90 天備考同行",
      description: "一起準備考試，讓彼此知道「現在有人也在讀」。",
      cover: "pen",
      memberLimit: "6",
      mission: "90 天每個人每天穩穩讀書，各自刷完兩輪考古題。",
      motivation: "一個人在家讀書很容易分心，想要有夥伴互相陪伴。",
      hopedChange: "可以穩定專注三小時以上，考試那天心裡是踏實的。",
      expectedOutcome: "每人完成兩輪考古題\n留下每週的讀書紀錄與錯題心得",
      goalMode: "individual",
      goalType: "time",
      goalUnit: "分鐘",
      goalTarget: "",
      timeInput: "hour",
      milestones: ["", "", ""],
      mainTitle: "每日讀書",
      mainTarget: "180",
      mainSchedule: { ...DEFAULT_SCHEDULE, kind: "weekdays" },
      mainSimpleCheck: false,
      extras: [{ key: newKey(), title: "完成題數", trackingType: "quantity", target: "20", unit: "題" }],
    }),
  },
  {
    id: "web",
    label: "30 天網站專案",
    days: 30,
    apply: () => ({
      name: "30 天完成網站",
      description: "各自做自己的網站，一起趕進度、一起上線。",
      cover: "code",
      memberLimit: "4",
      mission: "30 天內把網站做完並公開上線。",
      motivation: "一直說要做，拖了好久。這次約好一起，月底一定上線。",
      hopedChange: "敢把自己的作品公開給別人看。",
      expectedOutcome: "一個可以公開分享的網站網址\n記錄每個階段卡住的地方",
      goalMode: "total",
      goalType: "checklist",
      goalUnit: "個里程碑",
      goalTarget: "",
      timeInput: "hour",
      milestones: ["決定網站架構與內容", "完成設計稿", "完成首頁", "完成內頁", "部署上線", "分享給朋友"],
      mainTitle: "共同里程碑",
      mainTarget: "0",
      mainSchedule: { ...DEFAULT_SCHEDULE },
      mainSimpleCheck: false,
      extras: [{ key: newKey(), title: "今天寫程式", trackingType: "time", target: "60", unit: "" }],
    }),
  },
];

/* ───────── 計算 ───────── */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDateKey = (v: string) => DATE_RE.test(v);

/** 實際存進房間的結束日期；null = 不設期限 */
export function draftEndDate(d: RoomDraft): DateKey | null {
  if (d.endMode === "open") return null;
  return isDateKey(d.endDate) ? d.endDate : null;
}

/** 旅程天數（含首尾）；不設期限回傳 null */
export function draftDays(d: RoomDraft): number | null {
  const end = draftEndDate(d);
  if (!end || !isDateKey(d.startDate)) return null;
  return diffDays(d.startDate, end) + 1;
}

/** 有沒有共同總量要填（total／per_member；checklist 用里程碑） */
export const needsGoalTarget = (d: RoomDraft) => (d.goalMode === "total" || d.goalMode === "per_member") && d.goalType !== "checklist";

/** 里程碑只適合「大家一起累積」 */
export const allowsChecklist = (mode: GoalMode) => mode === "total";

/** 共同目標換算成實際存的數值（時間型一律分鐘）。individual／none 不使用，填 1 */
export function goalTargetValue(d: RoomDraft): number {
  if (d.goalType === "checklist") return cleanMilestones(d).length;
  if (d.goalMode === "individual" || d.goalMode === "none") return 1;
  const n = Number(d.goalTarget);
  if (d.goalType === "time" && d.timeInput === "hour") return Math.round(n * 60);
  return n;
}

export function cleanMilestones(d: RoomDraft): string[] {
  return d.milestones.map((m) => m.trim()).filter(Boolean);
}

export function goalUnitOf(d: RoomDraft): string {
  if (d.goalType === "time") return "分鐘";
  if (d.goalType === "checklist") return "個里程碑";
  return d.goalUnit.trim();
}

/* ───────── 驗證（每一步） ───────── */

const positive = (v: string) => {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) && n > 0;
};

export function validateStep(step: number, d: RoomDraft): DraftErrors {
  const e: DraftErrors = {};
  if (step === 0) {
    if (!d.name.trim()) e.name = "幫房間取個名字吧。";
    else if (d.name.trim().length > 30) e.name = "名稱最多 30 個字。";
    const limit = Number(d.memberLimit);
    if (!Number.isInteger(limit) || limit < 2 || limit > 50) e.memberLimit = "人數上限請填 2–50 之間的整數。";
  }
  if (step === 1) {
    if (!d.mission.trim()) e.mission = "寫一句你們想一起完成的事。";
    if (!d.motivation.trim()) e.motivation = "寫下出發的原因，累的時候會想回來看。";
  }
  if (step === 2) {
    if (!isDateKey(d.startDate)) e.startDate = "請選擇開始日期。";
    else if (d.endMode === "date" && !isDateKey(d.endDate)) e.endDate = "請選擇結束日期。";
    else if (d.endMode !== "open" && isDateKey(d.endDate)) {
      if (d.endDate < d.startDate) e.endDate = "結束日期不能早於開始日期。";
      else if (diffDays(d.startDate, d.endDate) + 1 > MAX_DAYS) e.endDate = `旅程最長 ${MAX_DAYS} 天。`;
    }
  }
  if (step === 3) {
    if (d.goalType === "checklist") {
      if (!allowsChecklist(d.goalMode)) e.goalType = "里程碑只能用在「大家一起累積」。";
      else if (cleanMilestones(d).length === 0) e.milestones = "至少寫下一個里程碑。";
    } else {
      if (d.goalType !== "time" && !d.goalUnit.trim()) e.goalUnit = "請填寫單位。";
      if (needsGoalTarget(d)) {
        const who = d.goalMode === "per_member" ? "每人目標" : "共同目標";
        if (!positive(d.goalTarget)) e.goalTarget = `${who}要大於 0。`;
        else if (goalTargetValue(d) < 1) e.goalTarget = `${who}至少 1 分鐘。`;
      }
      if (!mainIsCheck(d) && !positive(d.mainTarget)) e.mainTarget = "每日目標要大於 0。";
      if (!scheduleValid(d.mainSchedule ?? DEFAULT_SCHEDULE)) e.mainSchedule = "至少選一天。";
    }
    if (d.endMode === "goal") {
      if (d.goalMode === "none") e.goalMode = "「達成目標就結束」需要共同目標，請換個模式或回上一步改期間。";
      else if (d.goalMode === "individual" && !isDateKey(d.endDate))
        e.goalMode = "各自設定＋達成目標就結束，需要在上一步選一個結束日期。";
    }
    if (!d.mainTitle.trim()) e.mainTitle = "請填寫任務名稱。";
    d.extras.forEach((x) => {
      if (!x.title.trim()) e[`extra-${x.key}-title`] = "請填寫任務名稱。";
      if ((x.trackingType === "time" || x.trackingType === "quantity") && !positive(x.target))
        e[`extra-${x.key}-target`] = "每日目標要大於 0。";
      if (x.trackingType === "quantity" && !x.unit.trim()) e[`extra-${x.key}-unit`] = "請填寫單位。";
      if (x.schedule && !scheduleValid(x.schedule)) e[`extra-${x.key}-schedule`] = "至少選一天。";
      if (x.trackingType === "checklist" && x.daily && !(x.items ?? []).some((t) => t.trim()))
        e[`extra-${x.key}-items`] = "每日清單至少寫一個小項目。";
    });
  }
  return e;
}

/* ───────── 轉成 actions.createRoom 的輸入 ───────── */

export function toCreateInput(d: RoomDraft): CreateRoomInput {
  const unit = goalUnitOf(d);
  const milestones = cleanMilestones(d);
  const main: NewTaskInput =
    d.goalType === "checklist"
      ? {
          title: d.mainTitle.trim(),
          description: "大家一起推進的里程碑。",
          trackingType: "checklist",
          targetValue: milestones.length,
          targetPeriod: "total",
          unit: "項",
          countsTowardRoom: true,
          checklist: milestones,
        }
      : {
          title: d.mainTitle.trim(),
          trackingType: d.goalType === "time" ? "time" : "quantity",
          targetValue: mainIsCheck(d) ? 1 : Number(d.mainTarget),
          targetPeriod: "daily",
          unit,
          countsTowardRoom: true,
          simpleCheck: mainIsCheck(d),
          ...scheduleToInput(d.mainSchedule ?? DEFAULT_SCHEDULE),
        };
  const extras: NewTaskInput[] = d.extras.map((x) => {
    const check = extraKind(x) === "check";
    const daily = x.trackingType === "checklist" && !!x.daily;
    const items = daily ? (x.items ?? []).map((t) => t.trim()).filter(Boolean) : undefined;
    return {
      title: x.title.trim(),
      description: daily ? "勾完所有小項目＝今天完成。" : x.trackingType === "checklist" ? "每個人可以加入自己的項目。" : "",
      trackingType: x.trackingType,
      targetValue: check ? 1 : x.trackingType === "time" || x.trackingType === "quantity" ? Number(x.target) : 0,
      targetPeriod: "daily",
      unit: check ? "次" : x.trackingType === "time" ? "分鐘" : x.trackingType === "quantity" ? x.unit.trim() : x.trackingType === "checklist" ? "項" : "",
      countsTowardRoom: false,
      simpleCheck: check,
      checklistDaily: daily,
      checklist: items,
      ...(x.trackingType === "checklist" && !daily ? { scheduleDays: [], timesPerWeek: null } : scheduleToInput(x.schedule ?? DEFAULT_SCHEDULE)),
    };
  });
  return {
    name: d.name.trim(),
    description: d.description.trim(),
    cover: d.cover,
    mission: d.mission.trim(),
    motivation: d.motivation.trim(),
    hopedChange: d.hopedChange.trim(),
    expectedOutcome: d.expectedOutcome
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .join("\n"),
    coverPhoto: null,
    startDate: d.startDate,
    endDate: draftEndDate(d),
    endsOnGoal: d.endMode === "goal" && d.goalMode !== "none",
    goalMode: d.goalMode,
    goalType: d.goalType,
    goalUnit: unit,
    goalTarget: goalTargetValue(d),
    memberLimit: Number(d.memberLimit),
    theme: d.theme ?? null,
    tasks: [main, ...extras],
  };
}
