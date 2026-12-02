import { CalendarCheck, CalendarDays, Eye, Hourglass, NotebookPen, Sparkles, Target, Trophy, Users } from "lucide-react";
import { Voyage } from "@/components/boat/Voyage";
import { Card, IconTile, Pill, StatTile } from "@/components/ui/App";
import { formatNumber, formatPercent } from "@/lib/format";
import { dateRangeText, totalActiveDays, type JourneySummary } from "./compute";

/** 上方：Trophy 大圖示＋房名＋期間 */
export function SummaryHero({ summary }: { summary: JourneySummary }) {
  const { room } = summary;
  const ended = room.status === "ended";
  return (
    <div className="flex flex-col items-center pt-2 pb-5 text-center">
      <IconTile
        icon={Trophy}
        tone={ended ? "leaf" : "sun"}
        solid
        size="xl"
        className="relative shadow-[var(--shadow-float)] ring-4 ring-white"
      />
      <h2 className="mt-3 text-[24px] font-bold leading-tight text-ink-900">{room.name}</h2>
      <p className="tabular mt-1 text-[13px] text-ink-500">{dateRangeText(summary)}</p>
      {!ended && (
        <Pill icon={Eye} tone="sun" className="mt-2">
          預覽中
        </Pill>
      )}
    </div>
  );
}

/** 船卡＋統計格線（C-5） */
export function SummaryOverview({ summary }: { summary: JourneySummary }) {
  const { room, progress, totalDays, elapsedDays, members, journalCount } = summary;
  const ended = room.status === "ended";
  const over = room.goalType !== "checklist" && progress.ratio > 1;
  const unit = progress.unit === "分鐘" ? "分" : progress.unit;

  return (
    <div className="space-y-3">
      {progress.enabled && (
        <Card className="p-3">
          <Voyage position={progress.boatPosition} arrived={progress.finished} label={`共同目標完成率 ${formatPercent(progress.ratio)}`} />
          {over && (
            <div className="mt-2 flex justify-center">
              <Pill icon={Sparkles} tone="leaf">
                超額完成
              </Pill>
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <StatTile icon={Users} tone="sea" value={members.length} label="夥伴" />
        <StatTile icon={CalendarDays} tone="sun" value={ended ? totalDays : `${elapsedDays}/${totalDays}`} label="天數" />
        {progress.enabled ? (
          <StatTile
            icon={Target}
            tone="leaf"
            value={<span className="text-leaf-600">{formatPercent(progress.ratio)}</span>}
            label="完成率"
          />
        ) : (
          <StatTile
            icon={CalendarCheck}
            tone="leaf"
            value={<span className="text-leaf-600">{totalActiveDays(summary)}</span>}
            label="一起行動的人天"
          />
        )}
        <StatTile
          icon={Hourglass}
          tone="sea"
          value={
            <>
              {formatNumber(progress.completed)}
              <span className="ml-1 text-[14px] font-semibold text-ink-500">{unit}</span>
            </>
          }
          label="累積"
        />
        <StatTile icon={NotebookPen} tone="coral" value={journalCount} label="心得" className="col-span-2" />
      </div>
    </div>
  );
}
