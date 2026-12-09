/**
 * 「什麼時候做」：這天就好／每天／平日／指定星期／一週 N 天（和網頁 SchedulePicker 同一套轉換）。
 */
import { addDays, fromDateKey, todayKey } from "@paipai/core/dates";
import type { DateKey, Task } from "@paipai/core/types";

export type ScheduleKind = "daily" | "weekdays" | "days" | "perWeek" | "once";

export interface ScheduleValue {
  kind: ScheduleKind;
  days: number[];
  perWeek: number;
  date?: DateKey;
}

export const DEFAULT_SCHEDULE: ScheduleValue = { kind: "daily", days: [1, 3, 5], perWeek: 3 };
export const DAY_NAMES = ["日", "一", "二", "三", "四", "五", "六"];
/** 顯示順序：一二三四五六日 */
export const CHIP_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function shortDate(d: DateKey): string {
  const x = fromDateKey(d);
  return `${x.getMonth() + 1}/${x.getDate()}`;
}

/** 「今天」「明天」「12/8 週一」 */
export function dayWord(d: DateKey, today: DateKey = todayKey()): string {
  if (d === today) return "今天";
  if (d === addDays(today, 1)) return "明天";
  if (d === addDays(today, -1)) return "昨天";
  return `${shortDate(d)} 週${DAY_NAMES[fromDateKey(d).getDay()]}`;
}

export function scheduleFromTask(task: Pick<Task, "scheduleDays" | "timesPerWeek" | "onlyDate">): ScheduleValue {
  if (task.onlyDate) return { ...DEFAULT_SCHEDULE, kind: "once", date: task.onlyDate };
  if (task.timesPerWeek) return { ...DEFAULT_SCHEDULE, kind: "perWeek", perWeek: Math.min(6, Math.max(1, task.timesPerWeek)) };
  const d = [...(task.scheduleDays ?? [])].sort();
  if (!d.length || d.length === 7) return { ...DEFAULT_SCHEDULE };
  if (d.join() === "1,2,3,4,5") return { ...DEFAULT_SCHEDULE, kind: "weekdays" };
  return { ...DEFAULT_SCHEDULE, kind: "days", days: d };
}

export function scheduleToInput(v: ScheduleValue): { scheduleDays: number[]; timesPerWeek: number | null; onlyDate: DateKey | null } {
  switch (v.kind) {
    case "daily":
      return { scheduleDays: [], timesPerWeek: null, onlyDate: null };
    case "weekdays":
      return { scheduleDays: [1, 2, 3, 4, 5], timesPerWeek: null, onlyDate: null };
    case "days":
      return { scheduleDays: [...v.days].sort(), timesPerWeek: null, onlyDate: null };
    case "perWeek":
      return { scheduleDays: [], timesPerWeek: v.perWeek, onlyDate: null };
    case "once":
      return { scheduleDays: [], timesPerWeek: null, onlyDate: v.date ?? todayKey() };
  }
}

export const scheduleValid = (v: ScheduleValue) => (v.kind === "days" ? v.days.length > 0 : v.kind === "once" ? Boolean(v.date) : true);

export function scheduleWords(v: ScheduleValue): string {
  switch (v.kind) {
    case "daily":
      return "每天";
    case "weekdays":
      return "平日（週一到週五）";
    case "days":
      if (!v.days.length) return "還沒選星期";
      if (v.days.length === 7) return "每天";
      return `每週${CHIP_ORDER.filter((d) => v.days.includes(d))
        .map((d) => DAY_NAMES[d])
        .join("、")}`;
    case "perWeek":
      return `一週任選 ${v.perWeek} 天`;
    case "once":
      return v.date ? (v.date === todayKey() ? "今天就好" : `${shortDate(v.date)} 這天就好`) : "還沒選日期";
  }
}

export const SCHEDULE_OPTIONS: { kind: ScheduleKind; label: string; hint: string; emoji: string }[] = [
  { kind: "once", label: "這天就好", hint: "做一次就好", emoji: "📌" },
  { kind: "daily", label: "每天", hint: "天天都做", emoji: "🔁" },
  { kind: "weekdays", label: "平日", hint: "週一到週五", emoji: "💼" },
  { kind: "days", label: "指定星期", hint: "例：一、三、五", emoji: "🗓️" },
  { kind: "perWeek", label: "一週 N 天", hint: "哪天做都可以", emoji: "🎯" },
];
