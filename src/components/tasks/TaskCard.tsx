"use client";

import { CalendarDays, Check, CircleCheck, Lock, Pencil, Sailboat, Target, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { IconTile, Pill, ProgressRing } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatAmount, formatMinutes, formatNumber, formatPercent } from "@/lib/format";
import { todayKey } from "@/lib/dates";
import { isAdmin, scheduleLabel, weekProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { useTaskDate } from "./celebration";
import { TYPE_ICON } from "./meta";
import { GoalSheet } from "./GoalSheet";
import { TaskMenu } from "./TaskMenu";

export { TYPE_ICON } from "./meta";

const PERIOD_SHORT = { daily: "", weekly: "每週・", total: "總計・" } as const;

/** 「8 / 20 分鐘」「1 小時 / 3 小時」「12 / 30 題」「2 / 5 項」 */
export function progressText(task: Task, value: number, target: number): string {
  if (task.trackingType === "checklist") return `${value} / ${target} 項`;
  if (task.unit === "分鐘") {
    if (value < 60 && target < 60) return `${Math.round(value)} / ${target} 分鐘`;
    return `${formatMinutes(value)} / ${formatMinutes(target)}`;
  }
  return `${formatNumber(value)} / ${formatAmount(target, task.unit)}`;
}

/** 白色半透明的圓環軌道（只在 sea 底的計時卡片上用） */
const WHITE_TRACK = "rgb(255 255 255 / 0.25)";

/**
 * 每個任務一張卡片：左類型圖示、名稱＋目標小字、右進度圓環、右上 ⋯ 選單（能改的人才有）；
 * 目標小字可點 → 設定「我的每日目標」（共同的時間型／數量型任務）。
 * active 時（計時中）整張變 sea 底白字。
 */
export function TaskCard({
  room,
  task,
  value,
  target,
  ratio,
  done,
  readOnly = false,
  active = false,
  subtitle,
  trailing,
  children,
}: {
  room: Room;
  task: Task;
  value: number;
  target: number;
  ratio: number;
  done: boolean;
  readOnly?: boolean;
  /** 計時中：sea 底白字 */
  active?: boolean;
  /** 取代預設的目標小字 */
  subtitle?: React.ReactNode;
  /** 取代右側的進度圓環（打勾型用大勾勾） */
  trailing?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { state } = usePrototype();
  const [goalOpen, setGoalOpen] = useState(false);
  const viewDate = useTaskDate();
  const me = state.currentUserId;
  const meta = task.simpleCheck && task.trackingType === "quantity" ? { icon: CircleCheck, tone: "leaf" as const } : TYPE_ICON[task.trackingType];
  const free = task.trackingType === "free";
  const personal = task.ownerId !== null;
  const hasTarget = !free && target > 0;
  const ringRatio = free ? (done ? 1 : 0) : ratio;

  /** 未來的日子是預覽（不能記錄），但還是可以編輯、複製、刪除任務（課表式排未來幾天） */
  const future = viewDate > todayKey() && room.status !== "ended";
  const canEdit = (!readOnly || future) && (personal ? task.ownerId === me : isAdmin(state, room.id, me));
  /** 一次補登多天：時間型、數量型，每個成員都可以 */
  const canBulk = !readOnly && (task.trackingType === "time" || task.trackingType === "quantity") && (!personal || task.ownerId === me);
  const goalEditable = !readOnly && !personal && !task.simpleCheck && (task.trackingType === "time" || task.trackingType === "quantity");
  const hasOwnGoal = state.personalGoals.some((g) => g.taskId === task.id && g.userId === me && g.active);
  /** 目標只顯示一個：有個人目標（或個人任務）＝「我的目標」，否則「房間預設」 */
  const goalWord = personal || hasOwnGoal ? "我的目標" : "房間預設";
  /** 只排在某天的任務就出現在那天的清單裡，不另外標日期；其他顯示「每天」「每週一、三」 */
  const schedule = task.onlyDate ? null : scheduleLabel({ ...task, scheduleDays: task.scheduleDays ?? [] });
  const isPrivate = personal && Boolean(task.isPrivate);
  /** 各自目標模式還沒設定自己的目標 → 提示 */
  const needGoal = goalEditable && room.goalMode === "individual" && !hasOwnGoal;

  const goalTarget = (task.trackingType === "time" || task.trackingType === "quantity") && hasTarget;
  const line =
    subtitle ??
    (free
      ? task.description || "寫下今天做了什麼"
      : hasTarget
        ? `${PERIOD_SHORT[task.targetPeriod]}${progressText(task, value, target)}${goalTarget ? `・${goalWord}` : ""}`
        : "還沒有目標");

  return (
    <section
      aria-labelledby={`task-${task.id}`}
      className={cn(
        "rounded-3xl p-4 transition-colors",
        active ? "bg-sea-500 text-white shadow-[var(--shadow-float)]" : "bg-white shadow-[var(--shadow-card)]",
      )}
    >
      <div className="flex items-center gap-3">
        <IconTile icon={meta.icon} tone={meta.tone} className={cn(active && "bg-white/20 text-white")} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 id={`task-${task.id}`} className={cn("truncate text-[16px] font-bold", active ? "text-white" : "text-ink-900")}>
              {task.title}
            </h2>
            {task.countsTowardRoom && (
              <Pill icon={Sailboat} tone="sea" className={cn("shrink-0 px-1.5 py-0.5", active && "bg-white/20 text-white")}>
                <span className="sr-only">計入共同船隻</span>
              </Pill>
            )}
            {free && !personal && (
              <Pill tone="sand" className="shrink-0 px-2 py-0.5 text-[11px]">
                不推動船
              </Pill>
            )}
          </div>
          {goalEditable ? (
            <button
              type="button"
              onClick={() => setGoalOpen(true)}
              aria-label={`我的每日目標：${line}，點一下修改`}
              className={cn(
                "tabular relative mt-0.5 flex max-w-full items-center gap-1 text-left text-[13px] after:absolute after:-inset-y-3 after:-inset-x-1 after:content-[''] active:opacity-70",
                active ? "text-sea-100" : needGoal ? "font-semibold text-sun-700" : "text-ink-500",
              )}
            >
              {needGoal ? (
                <>
                  <Target size={13} aria-hidden className="shrink-0" />
                  <span className="truncate">設定我的每日目標</span>
                </>
              ) : (
                <>
                  <span className="truncate">{line}</span>
                  <Pencil size={12} aria-hidden className="shrink-0 opacity-70" />
                </>
              )}
            </button>
          ) : (
            <p className={cn("tabular mt-0.5 truncate text-[13px]", active ? "text-sea-100" : "text-ink-500")}>{line}</p>
          )}
          {(schedule || isPrivate) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {schedule && (
                <Pill icon={CalendarDays} tone="sea" className={cn("px-2 py-0.5 text-[11px]", active && "bg-white/20 text-white")}>
                  {schedule}
                </Pill>
              )}
              {isPrivate && (
                <Pill icon={Lock} tone="sand" className={cn("px-2 py-0.5 text-[11px]", active && "bg-white/20 text-white")}>
                  私人
                </Pill>
              )}
            </div>
          )}
        </div>
        {trailing ?? (
        <ProgressRing
          ratio={ringRatio}
          size={56}
          stroke={5}
          tone={active ? "white" : "leaf"}
          track={active ? WHITE_TRACK : undefined}
          label={hasTarget ? `${task.title} 今日 ${formatPercent(ratio)}` : done ? `${task.title} 今天記下了` : `${task.title} 今天還沒紀錄`}
        >
          {done ? (
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full",
                active ? "bg-white text-sea-600" : "bg-leaf-500 text-white",
              )}
            >
              <Check size={18} strokeWidth={3} />
            </span>
          ) : hasTarget ? (
            <span className={cn("tabular text-[13px] font-bold", active ? "text-white" : "text-ink-900")}>
              {Math.min(999, Math.floor(ratio * 100))}
              <span className="text-[10px] font-semibold">%</span>
            </span>
          ) : (
            <span className={cn("text-[13px] font-bold", active ? "text-sea-100" : "text-ink-300")}>—</span>
          )}
        </ProgressRing>
        )}
        {(canEdit || canBulk) && <TaskMenu room={room} task={task} onDark={active} canEdit={canEdit} canBulk={canBulk} />}
      </div>
      {task.timesPerWeek ? <WeekDots task={task} onDark={active} /> : null}
      {children && <div className="mt-4">{children}</div>}
      {goalEditable && <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} room={room} task={task} />}
    </section>
  );
}

/** 卡片上的大圓形按鈕（≥48px），統一按壓回饋 */
export function RoundButton({
  icon: Icon,
  label,
  onClick,
  size = 48,
  variant = "soft",
  iconSize,
  fillIcon,
  disabled,
  type = "button",
  className,
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  size?: 48 | 56 | 64 | 72;
  variant?: "soft" | "sea" | "leaf" | "white" | "glass" | "ghost";
  iconSize?: number;
  fillIcon?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
} & Pick<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-describedby" | "aria-pressed" | "aria-expanded" | "aria-controls">) {
  const dim = { 48: "h-12 w-12", 56: "h-14 w-14", 64: "h-16 w-16", 72: "h-[72px] w-[72px]" }[size];
  const icon = iconSize ?? { 48: 20, 56: 24, 64: 26, 72: 30 }[size];
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500",
        dim,
        variant === "soft" && "bg-sand-100 text-ink-700",
        variant === "sea" && "bg-sea-500 text-white shadow-[var(--shadow-card)]",
        variant === "leaf" && "bg-leaf-500 text-white shadow-[var(--shadow-card)]",
        variant === "white" && "bg-white text-sea-600 shadow-[var(--shadow-card)]",
        variant === "glass" && "bg-white/15 text-white",
        variant === "ghost" && "text-ink-500",
        className,
      )}
      {...rest}
    >
      <Icon size={icon} strokeWidth={2.2} fill={fillIcon ? "currentColor" : "none"} />
    </button>
  );
}

const WEEK_LETTERS = ["一", "二", "三", "四", "五", "六", "日"];

/** 一週 N 天：本週 x/N＋週一到週日 7 顆點（做了＝實心、今天＝外圈） */
export function WeekDots({ task, onDark = false }: { task: Task; onDark?: boolean }) {
  const { state } = usePrototype();
  const date = useTaskDate();
  const today = todayKey();
  const wp = weekProgress(state, task, state.currentUserId, date);
  return (
    <div
      className={cn("mt-3 flex items-center gap-3 rounded-2xl px-3 py-2", onDark ? "bg-white/15" : wp.done ? "bg-leaf-50" : "bg-sand-50")}
      aria-label={`本週做了 ${wp.doneDays} 天，目標 ${wp.target} 天`}
      role="group"
    >
      <p className={cn("tabular shrink-0 text-[13px] font-semibold", onDark ? "text-white" : wp.done ? "text-leaf-600" : "text-ink-700")}>
        本週 <span className="text-[17px] font-bold">{wp.doneDays}</span>/{wp.target}
        {wp.done && <Check size={14} strokeWidth={3} className="ml-0.5 inline -translate-y-px" aria-hidden />}
      </p>
      <ol className="flex flex-1 justify-between" aria-hidden>
        {wp.days.map((d, i) => {
          const isToday = d.date === today;
          const future = d.date > today;
          return (
            <li key={d.date} className="flex flex-col items-center gap-0.5">
              <span
                className={cn(
                  "h-3.5 w-3.5 rounded-full transition-colors",
                  d.done ? (onDark ? "bg-white" : "bg-leaf-500") : onDark ? "bg-white/25" : future ? "bg-sand-200" : "bg-sand-300",
                  isToday && (onDark ? "ring-2 ring-white ring-offset-2 ring-offset-sea-500" : "ring-2 ring-sea-400 ring-offset-2 ring-offset-sand-50"),
                )}
              />
              <span className={cn("text-[10px] leading-none", onDark ? "text-sea-100" : isToday ? "font-bold text-sea-600" : "text-ink-500")}>{WEEK_LETTERS[i]}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
