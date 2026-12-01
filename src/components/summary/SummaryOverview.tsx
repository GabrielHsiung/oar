import { Voyage } from "@/components/boat/Voyage";
import { Stat, Tag } from "@/components/ui/Layout";
import { formatDateFull } from "@/lib/dates";
import { formatAmount, formatPercent } from "@/lib/format";
import type { JourneySummary } from "./compute";

/** 總覽：名稱、期間、天數、成員數、船、完成率、全體累積（C-5） */
export function SummaryOverview({ summary }: { summary: JourneySummary }) {
  const { room, progress, totalDays, elapsedDays, members } = summary;
  const ended = room.status === "ended";
  const over = room.goalType !== "checklist" && progress.ratio > 1;
  const total =
    room.goalType === "checklist"
      ? `${progress.completed} / ${progress.target} ${progress.unit}`
      : formatAmount(progress.completed, progress.unit);

  return (
    <div>
      <p className="tabular text-[13px] text-ink-500">
        {formatDateFull(room.startDate)} – {formatDateFull(room.endDate)}
      </p>
      <h2 className="mt-1 text-2xl font-semibold text-ink-900">{room.name}</h2>

      <Voyage className="mt-4" position={progress.boatPosition} arrived={progress.finished} label={`共同目標完成率 ${formatPercent(progress.ratio)}`} />

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
        <Stat
          value={
            <span className="inline-flex items-center gap-2 text-leaf-600">
              {formatPercent(progress.ratio)}
              {over && <Tag tone="leaf">超額完成</Tag>}
            </span>
          }
          label="共同目標完成率"
        />
        <Stat value={total} label={room.goalType === "checklist" ? "完成的里程碑" : "全體累積"} />
        <Stat value={ended ? `${totalDays} 天` : `${elapsedDays} / ${totalDays} 天`} label={ended ? "一起走過" : "目前走到"} />
        <Stat value={`${members.length} 位`} label="同行夥伴" />
      </div>
    </div>
  );
}
