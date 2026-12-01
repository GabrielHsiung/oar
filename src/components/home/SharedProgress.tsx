import { Voyage } from "@/components/boat/Voyage";
import { Tag } from "@/components/ui/Layout";
import { formatAmount, formatNumber, formatPercent } from "@/lib/format";
import type { RoomProgress } from "@/lib/selectors";
import type { Room } from "@/lib/types";

/** 「672 / 1,050 分鐘」「3 / 6 個里程碑」 */
export function progressAmount(room: Room, p: RoomProgress): string {
  if (room.goalType === "checklist") return `${p.completed} / ${p.target} ${p.unit}`;
  if (p.unit === "分鐘") return `${formatAmount(p.completed, p.unit)} / ${formatAmount(p.target, p.unit)}`;
  return `${formatNumber(p.completed)} / ${formatNumber(p.target)} ${p.unit}`;
}

/** 船隻與共同進度（C-1、PRD §8.1） */
export function SharedProgress({ room, progress }: { room: Room; progress: RoomProgress }) {
  const over = room.goalType !== "checklist" && progress.ratio > 1;
  const pct = formatPercent(progress.ratio);

  let note: string;
  if (over) note = `已超出目標 ${formatAmount(progress.completed - progress.target, progress.unit)}`;
  else if (progress.finished) note = "已經抵達終點";
  else if (room.goalType === "checklist") note = `還差 ${progress.remaining} ${progress.unit}`;
  else note = `還差 ${formatAmount(progress.remaining, progress.unit)}`;

  return (
    <div>
      <Voyage position={progress.boatPosition} arrived={progress.finished} label={`共同進度 ${pct}`} />
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="tabular text-[15px] text-ink-700">{progressAmount(room, progress)}</p>
          <p className="text-[13px] text-ink-500">{note}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          {over && <Tag tone="leaf">超額完成</Tag>}
          <span className="tabular text-3xl font-semibold leading-tight text-leaf-600">{pct}</span>
        </div>
      </div>
    </div>
  );
}
