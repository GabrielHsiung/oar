import { Flame, Hash, Hourglass, ListTodo, Moon, Target, Timer, type LucideIcon } from "lucide-react";
import { Pill, StatTile } from "@/components/ui/App";
import { formatAmount } from "@/lib/format";
import type { TrackingType } from "@/lib/types";
import type { AchievedDays, TaskTotal } from "./compute";

const TASK_ICON: Partial<Record<TrackingType, LucideIcon>> = { time: Timer, quantity: Hash, checklist: ListTodo };

/** 統計兩欄格線：連續天數、達標天數、累積貢獻、各任務累積 */
export function StatsGrid({
  days,
  streakDays,
  seriesTitle,
  contribution,
  unit,
  totals,
}: {
  days: AchievedDays | null;
  streakDays: number;
  /** 達標天數依據的任務（和主任務不同時才給） */
  seriesTitle?: string;
  contribution: number;
  unit: string;
  totals: TaskTotal[];
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {days && (
          <>
            <StatTile icon={Flame} tone="sun" value={<Unit n={streakDays} u="天" />} label="連續達標" />
            <StatTile
              icon={Target}
              tone="leaf"
              value={
                <>
                  {days.achieved}
                  <span className="text-[15px] font-medium text-ink-500"> / {days.counted}</span>
                </>
              }
              label="達標天數 / 已過天數"
            />
          </>
        )}
        <StatTile icon={Hourglass} tone="sea" value={<Amount text={formatAmount(contribution, unit)} />} label="累積貢獻" />
        {totals.map(({ task, value, total, shared }) => (
          <StatTile
            key={task.id}
            icon={TASK_ICON[task.trackingType] ?? Hash}
            tone="sand"
            value={
              task.trackingType === "checklist" ? (
                <>
                  {value}
                  <span className="text-[15px] font-medium text-ink-500"> / {total}</span>
                </>
              ) : (
                <Amount text={formatAmount(value, task.unit)} />
              )
            }
            label={task.trackingType === "checklist" && shared ? `${task.title}・我完成` : task.title}
            className="min-w-0 [&>div:last-child]:truncate"
          />
        ))}
      </div>
      {days && (seriesTitle || days.restDays > 0) && (
        <div className="mt-2 flex flex-wrap gap-1.5 px-1">
          {seriesTitle && (
            <Pill icon={Target} tone="sand">
              依「{seriesTitle}」
            </Pill>
          )}
          {days.restDays > 0 && (
            <Pill icon={Moon} tone="sand">
              休息 {days.restDays} 天不計
            </Pill>
          )}
        </div>
      )}
    </div>
  );
}

function Unit({ n, u }: { n: number; u: string }) {
  return (
    <>
      {n}
      <span className="text-[15px] font-medium text-ink-500"> {u}</span>
    </>
  );
}

/** 「12 小時 5 分」這類：數字大、單位小 */
function Amount({ text }: { text: string }) {
  const parts = text.split(/(\d[\d,.]*)/).filter(Boolean);
  return (
    <span className="break-keep">
      {parts.map((s, i) =>
        /^\d/.test(s) ? (
          <span key={i}>{s}</span>
        ) : (
          <span key={i} className="text-[15px] font-medium text-ink-500">
            {s}
          </span>
        ),
      )}
    </span>
  );
}
