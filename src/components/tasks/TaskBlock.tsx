import { CircleCheck, Sailboat } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Tag } from "@/components/ui/Layout";
import { formatAmount, formatMinutes, formatNumber, formatPercent } from "@/lib/format";
import type { Task } from "@/lib/types";

const PERIOD_LABEL = { daily: "每日目標", weekly: "每週目標", total: "總目標" } as const;

/** 「8 / 20 分鐘」「1 小時 / 3 小時」「12 / 30 題」 */
export function progressText(task: Task, value: number, target: number): string {
  if (task.trackingType === "checklist") return `完成 ${value} / ${target}`;
  if (task.unit === "分鐘") {
    if (value < 60 && target < 60) return `${Math.round(value)} / ${target} 分鐘`;
    return `${formatMinutes(value)} / ${formatMinutes(target)}`;
  }
  return `${formatNumber(value)} / ${formatAmount(target, task.unit)}`;
}

/**
 * 每個任務區塊的共用頭部：標題、標籤、說明、目標、今日進度。
 * 區塊之間由頁面用 Divider 分隔，不包卡片。
 */
export function TaskBlock({
  task,
  value,
  target,
  ratio,
  done,
  personalGoal,
  children,
}: {
  task: Task;
  value: number;
  target: number;
  ratio: number;
  done: boolean;
  /** 我的目標與房間預設不同 */
  personalGoal?: boolean;
  children: React.ReactNode;
}) {
  const hasTarget = task.trackingType !== "free" && target > 0;
  return (
    <section className="py-5" aria-labelledby={`task-${task.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={`task-${task.id}`} className="text-[17px] font-semibold text-ink-900">
          {task.title}
        </h2>
        {done && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-leaf-600">
            <CircleCheck size={18} />
            {task.trackingType === "free" ? "今天記下了" : "今天完成了"}
          </span>
        )}
      </div>
      {task.description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">{task.description}</p>}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {task.countsTowardRoom ? (
          <Tag tone="sea">
            <Sailboat size={12} />
            計入共同船隻
          </Tag>
        ) : (
          <Tag>不計入共同船隻</Tag>
        )}
        {hasTarget && task.trackingType !== "checklist" && (
          <span className="text-[13px] text-ink-500">
            {PERIOD_LABEL[task.targetPeriod]} {formatAmount(target, task.unit)}
          </span>
        )}
        {personalGoal && <Tag tone="sun">個人目標</Tag>}
      </div>

      {hasTarget && (
        <div className="mt-3">
          <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
            <span className="tabular text-ink-700">{progressText(task, value, target)}</span>
            <span className={done ? "tabular font-medium text-leaf-600" : "tabular text-ink-500"}>{formatPercent(ratio)}</span>
          </div>
          <ProgressBar ratio={ratio} label={`${task.title}進度`} />
        </div>
      )}

      <div className="mt-4">{children}</div>
    </section>
  );
}
