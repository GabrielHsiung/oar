/**
 * 「什麼時候做」：這天就好／每天／平日／指定星期／一週 N 天（和網頁 SchedulePicker 同一套轉換）。
 */
import { addDays, fromDateKey, todayKey } from "@paipai/core/dates";
import type { DateKey, Task } from "@paipai/core/types";
import { localized, tr } from "@/i18n";

export type ScheduleKind = "daily" | "weekdays" | "days" | "perWeek" | "once";

export interface ScheduleValue {
  kind: ScheduleKind;
  days: number[];
  perWeek: number;
  date?: DateKey;
}

export const DEFAULT_SCHEDULE: ScheduleValue = { kind: "daily", days: [1, 3, 5], perWeek: 3 };
export const DAY_NAMES = localized(() => [tr("common.sun"), tr("common.mon"), tr("common.tue"), tr("common.wed"), tr("common.thu"), tr("common.fri"), tr("common.sat")]);
/** 顯示順序：一二三四五六日 */
export const CHIP_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function shortDate(d: DateKey): string {
  const x = fromDateKey(d);
  return `${x.getMonth() + 1}/${x.getDate()}`;
}

/** 「今天」「明天」「12/8 週一」 */
export function dayWord(d: DateKey, today: DateKey = todayKey()): string {
  if (d === today) return tr("common.today");
  if (d === addDays(today, 1)) return tr("roomTasks.tomorrow");
  if (d === addDays(today, -1)) return tr("roomTasks.yesterday");
  return tr("roomTasks.dateWeekday", { shortDate: shortDate(d), v: DAY_NAMES[fromDateKey(d).getDay()] });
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
      return tr("roomTasks.everyDay");
    case "weekdays":
      return tr("roomTasks.weekdaysMonFri");
    case "days":
      if (!v.days.length) return tr("roomTasks.noDaysPickedYet");
      if (v.days.length === 7) return tr("roomTasks.everyDay");
      return tr("roomTasks.every", { join: CHIP_ORDER.filter((d) => v.days.includes(d))
        .map((d) => DAY_NAMES[d])
        .join(tr("common.listSeparator")) });
    case "perWeek":
      return tr("roomTasks.anyDaysAWeek", { perWeek: v.perWeek });
    case "once":
      return v.date ? (v.date === todayKey() ? tr("roomTasks.justToday") : tr("roomTasks.just2", { shortDate: shortDate(v.date) })) : tr("roomTasks.noDatePickedYet");
  }
}

export const SCHEDULE_OPTIONS: { kind: ScheduleKind; label: string; hint: string; emoji: string }[] = localized(() => [
  { kind: "once", label: tr("roomTasks.justThatDay"), hint: tr("roomTasks.doItOnce"), emoji: "📌" },
  { kind: "daily", label: tr("roomTasks.everyDay"), hint: tr("roomTasks.everyDay2"), emoji: "🔁" },
  { kind: "weekdays", label: tr("roomTasks.weekdays"), hint: tr("roomTasks.monToFri"), emoji: "💼" },
  { kind: "days", label: tr("roomTasks.pickDays"), hint: tr("roomTasks.eGMonWedFri"), emoji: "🗓️" },
  { kind: "perWeek", label: tr("roomTasks.nDaysAWeek"), hint: tr("roomTasks.anyDayWorks"), emoji: "🎯" },
]);
