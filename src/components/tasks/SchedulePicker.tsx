"use client";

import { CalendarDays, CalendarRange, Briefcase, Minus, Plus, Repeat, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Task } from "@/lib/types";

/**
 * 「什麼時候做」：每天／平日／指定星期／一週 N 天。
 * 任務表單與建房精靈共用；轉成 NewTaskInput 的 scheduleDays / timesPerWeek。
 */
export type ScheduleKind = "daily" | "weekdays" | "days" | "perWeek";

export interface ScheduleValue {
  kind: ScheduleKind;
  /** kind = days 時用（0＝週日） */
  days: number[];
  /** kind = perWeek 時用（1–6） */
  perWeek: number;
}

export const DEFAULT_SCHEDULE: ScheduleValue = { kind: "daily", days: [1, 3, 5], perWeek: 3 };

const WEEKDAY_SET = "1,2,3,4,5";
/** 顯示順序：一二三四五六日 */
const CHIP_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["日", "一", "二", "三", "四", "五", "六"];

export function scheduleFromTask(task: Pick<Task, "scheduleDays" | "timesPerWeek">): ScheduleValue {
  if (task.timesPerWeek) return { ...DEFAULT_SCHEDULE, kind: "perWeek", perWeek: Math.min(6, Math.max(1, task.timesPerWeek)) };
  const d = [...(task.scheduleDays ?? [])].sort();
  if (!d.length || d.length === 7) return { ...DEFAULT_SCHEDULE };
  if (d.join() === WEEKDAY_SET) return { ...DEFAULT_SCHEDULE, kind: "weekdays" };
  return { ...DEFAULT_SCHEDULE, kind: "days", days: d };
}

export function scheduleToInput(v: ScheduleValue): { scheduleDays: number[]; timesPerWeek: number | null } {
  switch (v.kind) {
    case "daily":
      return { scheduleDays: [], timesPerWeek: null };
    case "weekdays":
      return { scheduleDays: [1, 2, 3, 4, 5], timesPerWeek: null };
    case "days":
      return { scheduleDays: [...v.days].sort(), timesPerWeek: null };
    case "perWeek":
      return { scheduleDays: [], timesPerWeek: v.perWeek };
  }
}

export const scheduleValid = (v: ScheduleValue) => v.kind !== "days" || v.days.length > 0;

/** 「每天」「平日（一到五）」「每週一、三、五」「一週任選 3 天」 */
export function scheduleWords(v: ScheduleValue): string {
  switch (v.kind) {
    case "daily":
      return "每天";
    case "weekdays":
      return "平日（週一到週五）";
    case "days": {
      if (!v.days.length) return "還沒選星期";
      if (v.days.length === 7) return "每天";
      return `每週${CHIP_ORDER.filter((d) => v.days.includes(d))
        .map((d) => DAY_NAMES[d])
        .join("、")}`;
    }
    case "perWeek":
      return `一週任選 ${v.perWeek} 天`;
  }
}

/**
 * 一句話說明設定：「一週任選 3 天，做了就打勾」「平日，勾完所有小項目＝今天完成」
 * how：這個任務怎麼算完成
 */
export function scheduleSummary(v: ScheduleValue, how: string): string {
  return how ? `${scheduleWords(v)}，${how}` : scheduleWords(v);
}

const OPTIONS: { kind: ScheduleKind; icon: LucideIcon; label: string; hint: string }[] = [
  { kind: "daily", icon: Repeat, label: "每天", hint: "天天都做" },
  { kind: "weekdays", icon: Briefcase, label: "平日", hint: "週一到週五" },
  { kind: "days", icon: CalendarDays, label: "指定星期", hint: "例：一、三、五" },
  { kind: "perWeek", icon: CalendarRange, label: "一週 N 天", hint: "哪天做都可以" },
];

export function SchedulePicker({
  value,
  onChange,
  idPrefix = "sched",
  onCard = false,
}: {
  value: ScheduleValue;
  onChange: (v: ScheduleValue) => void;
  idPrefix?: string;
  /** 放在白色卡片裡：選項用沙色底、不加陰影 */
  onCard?: boolean;
}) {
  const idle = onCard ? "bg-sand-50 text-ink-700" : "bg-white text-ink-700 shadow-[var(--shadow-card)]";
  const set = (patch: Partial<ScheduleValue>) => onChange({ ...value, ...patch });
  const toggleDay = (d: number) => set({ days: value.days.includes(d) ? value.days.filter((x) => x !== d) : [...value.days, d] });

  return (
    <div>
      <div role="radiogroup" aria-label="什麼時候做" className="grid grid-cols-2 gap-2">
        {OPTIONS.map((o) => {
          const active = value.kind === o.kind;
          const Icon = o.icon;
          return (
            <button
              key={o.kind}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => set({ kind: o.kind })}
              className={cn(
                "flex min-h-14 items-center gap-2.5 rounded-2xl px-3 py-2 text-left transition-transform active:scale-95",
                active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : idle,
              )}
            >
              <Icon size={20} aria-hidden className="shrink-0" />
              <span className="min-w-0">
                <span className="block text-[14px] leading-tight font-semibold">{o.label}</span>
                <span className={cn("block text-[11px] leading-tight", active ? "text-sea-100" : "text-ink-500")}>{o.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {value.kind === "days" && (
        <div role="group" aria-label="選星期" className="mt-3 flex justify-between gap-1">
          {CHIP_ORDER.map((d) => {
            const on = value.days.includes(d);
            return (
              <button
                key={d}
                id={`${idPrefix}-day-${d}`}
                type="button"
                aria-pressed={on}
                aria-label={`星期${DAY_NAMES[d]}`}
                onClick={() => toggleDay(d)}
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold transition-transform active:scale-90",
                  on ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 ring-1 ring-line",
                )}
              >
                {DAY_NAMES[d]}
              </button>
            );
          })}
        </div>
      )}

      {value.kind === "perWeek" && (
        <div className={cn("mt-3 flex items-center justify-between gap-3 rounded-2xl px-3 py-2", onCard ? "bg-sand-50" : "bg-white shadow-[var(--shadow-card)]")}>
          <span className="text-[15px] font-semibold text-ink-700">一週做幾天</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="少一天"
              disabled={value.perWeek <= 1}
              onClick={() => set({ perWeek: Math.max(1, value.perWeek - 1) })}
              className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-700 transition-transform active:scale-90 disabled:opacity-40", onCard ? "bg-white" : "bg-sand-100")}
            >
              <Minus size={18} />
            </button>
            <span className="tabular w-14 text-center text-[20px] font-bold text-ink-900" aria-live="polite">
              {value.perWeek}
              <span className="ml-0.5 text-[13px] font-semibold text-ink-500">天</span>
            </span>
            <button
              type="button"
              aria-label="多一天"
              disabled={value.perWeek >= 6}
              onClick={() => set({ perWeek: Math.min(6, value.perWeek + 1) })}
              className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-700 transition-transform active:scale-90 disabled:opacity-40", onCard ? "bg-white" : "bg-sand-100")}
            >
              <Plus size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 開關列：圖示＋標題＋說明＋右側開關 */
export function SwitchRow({
  icon: Icon,
  title,
  hint,
  checked,
  onChange,
  disabled,
  onCard = false,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  onCard?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-transform active:scale-[0.98] disabled:opacity-50",
        onCard ? "bg-sand-50 px-3" : "bg-white shadow-[var(--shadow-card)]",
      )}
    >
      <span
        className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", checked ? "bg-sea-500 text-white" : onCard ? "bg-white text-ink-500" : "bg-sand-200 text-ink-500")}
        aria-hidden
      >
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink-900">{title}</span>
        {hint && <span className="block text-[12px] leading-snug text-ink-500">{hint}</span>}
      </span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-sea-500" : "bg-sand-300")} aria-hidden>
        <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]", checked ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

/** 設定摘要：一行人話 */
export function ScheduleSummaryLine({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 rounded-2xl bg-sea-50 px-3.5 py-2.5 text-[14px] font-semibold text-sea-700" aria-live="polite">
      <CalendarDays size={16} aria-hidden className="shrink-0" />
      {text}
    </p>
  );
}
