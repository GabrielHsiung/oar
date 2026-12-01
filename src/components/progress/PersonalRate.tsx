import { ProgressBar } from "@/components/ui/ProgressBar";
import { Stat } from "@/components/ui/Layout";
import { formatAmount, formatPercent } from "@/lib/format";
import type { TaskDayProgress } from "@/lib/selectors";
import type { AchievedDays } from "./compute";

/** 個人完成率：主任務今日進度、達標天數、連續達標 */
export function PersonalRate({
  today,
  days,
  streakDays,
  seriesTitle,
}: {
  today?: TaskDayProgress;
  days: AchievedDays | null;
  streakDays: number;
  /** 達標天數依據的任務名稱 */
  seriesTitle?: string;
}) {
  return (
    <div className="space-y-5">
      {today && <TodayLine p={today} />}

      {days && (
        <div>
          <div className="grid grid-cols-2 gap-4">
            <Stat
              value={
                <>
                  {days.achieved}
                  <span className="text-[15px] font-normal text-ink-500"> / {days.counted} 天</span>
                </>
              }
              label={days.counted ? `達標天數（${formatPercent(days.achieved / days.counted)}）` : "達標天數"}
            />
            <Stat
              value={
                <>
                  {streakDays}
                  <span className="text-[15px] font-normal text-ink-500"> 天</span>
                </>
              }
              label="連續達標"
            />
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
            {seriesTitle ? `依「${seriesTitle}」計算。` : ""}
            今天還沒達標的話先不算進去{days.restDays ? `；休息日 ${days.restDays} 天不計` : ""}。
          </p>
        </div>
      )}
    </div>
  );
}

function TodayLine({ p }: { p: TaskDayProgress }) {
  const { task } = p;
  const isChecklist = task.trackingType === "checklist";
  const valueText = isChecklist
    ? `${p.value} / ${p.target} 項`
    : task.trackingType === "free"
      ? p.records.length
        ? "已紀錄"
        : "還沒紀錄"
      : `${formatAmount(p.value, task.unit)} / ${formatAmount(p.target, task.unit)}`;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[15px] text-ink-700">{isChecklist ? task.title : `今天的${task.title}`}</span>
        <span className="tabular text-[15px] font-medium text-ink-900">{valueText}</span>
      </div>
      {task.trackingType !== "free" && <ProgressBar ratio={p.ratio} label={`${task.title}進度`} />}
      {p.done && !isChecklist && <p className="mt-1.5 text-[13px] text-leaf-600">今天的目標完成了。</p>}
    </div>
  );
}
