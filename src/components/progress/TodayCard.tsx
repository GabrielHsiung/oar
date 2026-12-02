import { Check, PenLine } from "lucide-react";
import { Card, Pill, ProgressRing } from "@/components/ui/App";
import { formatAmount, formatPercent } from "@/lib/format";
import type { TaskDayProgress } from "@/lib/selectors";

/** 主卡：今日完成率大圓環＋主任務名與「8 分鐘 / 20 分鐘」 */
export function TodayCard({ p }: { p: TaskDayProgress }) {
  const { task } = p;
  const isFree = task.trackingType === "free";
  const isChecklist = task.trackingType === "checklist";
  const ratio = isFree ? (p.records.length ? 1 : 0) : p.ratio;

  const value = isChecklist ? `${p.value}` : isFree ? (p.records.length ? "已紀錄" : "還沒紀錄") : formatAmount(p.value, task.unit);
  const target = isChecklist ? `/ ${p.target} 項` : isFree ? null : `/ ${formatAmount(p.target, task.unit)}`;

  return (
    <Card className="flex items-center gap-5 p-5">
      <ProgressRing ratio={ratio} size={112} stroke={11} tone="leaf" label={`今日完成率 ${formatPercent(Math.min(ratio, 1))}`}>
        {p.done ? (
          <Check size={40} strokeWidth={3} className="text-leaf-600" aria-hidden />
        ) : isFree ? (
          <PenLine size={32} className="text-ink-300" aria-hidden />
        ) : (
          <span className="tabular text-[26px] font-bold text-ink-900">{formatPercent(Math.min(ratio, 1))}</span>
        )}
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-medium text-ink-500">今天</p>
        <p className="truncate text-[17px] font-bold text-ink-900">{task.title}</p>
        <p className="tabular mt-1 text-ink-900">
          <span className="text-[20px] font-bold">{value}</span>
          {target && <span className="ml-1 text-[13px] text-ink-500">{target}</span>}
        </p>
        {p.done && (
          <Pill icon={Check} tone="leaf" className="mt-2">
            達標
          </Pill>
        )}
      </div>
    </Card>
  );
}
