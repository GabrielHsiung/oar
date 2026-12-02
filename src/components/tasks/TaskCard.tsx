"use client";

import { Check, Pencil, Sailboat, Target, UserRound, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { IconTile, Pill, ProgressRing } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatAmount, formatMinutes, formatNumber, formatPercent } from "@/lib/format";
import { isAdmin, personalTarget } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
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
  children?: React.ReactNode;
}) {
  const { state } = usePrototype();
  const [goalOpen, setGoalOpen] = useState(false);
  const me = state.currentUserId;
  const meta = TYPE_ICON[task.trackingType];
  const free = task.trackingType === "free";
  const personal = task.ownerId !== null;
  const hasTarget = !free && target > 0;
  const ringRatio = free ? (done ? 1 : 0) : ratio;

  const canEdit = !readOnly && (personal ? task.ownerId === me : isAdmin(state, room.id, me));
  /** 一次補登多天：時間型、數量型，每個成員都可以 */
  const canBulk = !readOnly && (task.trackingType === "time" || task.trackingType === "quantity") && (!personal || task.ownerId === me);
  const goalEditable = !readOnly && !personal && (task.trackingType === "time" || task.trackingType === "quantity");
  const hasOwnGoal = state.personalGoals.some((g) => g.taskId === task.id && g.userId === me && g.active);
  const myGoal = !personal && hasOwnGoal && personalTarget(state, task, me) !== task.targetValue;
  /** 各自目標模式還沒設定自己的目標 → 提示 */
  const needGoal = goalEditable && room.goalMode === "individual" && !hasOwnGoal;

  const line =
    subtitle ??
    (free ? (task.description || "寫下今天做了什麼") : hasTarget ? `${PERIOD_SHORT[task.targetPeriod]}${progressText(task, value, target)}` : "還沒有目標");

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
            {personal && (
              <Pill icon={UserRound} tone="coral" className={cn("shrink-0 px-1.5 py-0.5 text-[11px]", active && "bg-white/20 text-white")}>
                個人
              </Pill>
            )}
            {myGoal && (
              <Pill icon={Target} tone="sun" className={cn("shrink-0 px-1.5 py-0.5 text-[11px]", active && "bg-white/20 text-white")}>
                我的目標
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
        </div>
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
        {(canEdit || canBulk) && <TaskMenu room={room} task={task} onDark={active} canEdit={canEdit} canBulk={canBulk} />}
      </div>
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
