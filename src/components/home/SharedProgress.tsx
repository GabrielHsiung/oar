import { Flag, ListChecks, PartyPopper, Sparkles, Trophy, User, UserPlus, Users, type LucideIcon } from "lucide-react";
import { Voyage } from "@/components/boat/Voyage";
import { Card, CircleButton, Pill } from "@/components/ui/App";
import { formatNumber, formatPercent } from "@/lib/format";
import { journeyWeek, type RoomProgress } from "@/lib/selectors";
import type { Room } from "@/lib/types";
import { shortAmount } from "./labels";

/** 「672 / 1,050 分鐘」「3 / 6 個里程碑」 */
export function progressAmount(room: Room, p: RoomProgress): string {
  if (room.goalType === "checklist") return `${p.completed} / ${p.target} ${p.unit}`;
  return `${formatNumber(p.completed)} / ${formatNumber(p.target)} ${p.unit}`;
}

/** 目標模式的一句說明（船下方） */
export function goalModeNote(room: Room, memberCount: number): { Icon: LucideIcon; text: string } | null {
  if (room.goalMode === "none") return null;
  if (room.goalType === "checklist") return { Icon: ListChecks, text: "每完成一個共同里程碑，船就往前" };
  switch (room.goalMode) {
    case "per_member":
      return {
        Icon: UserPlus,
        text: `每人 ${shortAmount(room.goalTarget, room.goalUnit)} × ${memberCount} 人＝${shortAmount(room.goalTarget * Math.max(1, memberCount), room.goalUnit)}，大家的紀錄一起算`,
      };
    case "individual":
      return { Icon: User, text: "每個人完成自己的目標，船就往前" };
    case "total":
      return { Icon: Users, text: "大家每次的紀錄都會累積到這艘船" };
    default:
      return null;
  }
}

/** 主視覺卡片：船在上、大字百分比、還差多少（C-1、PRD §8.1） */
export function SharedProgress({ room, progress, memberCount }: { room: Room; progress: RoomProgress; memberCount: number }) {
  const week = journeyWeek(room);
  const note = goalModeNote(room, memberCount);
  const over = room.goalType !== "checklist" && progress.ratio > 1;
  const pct = formatPercent(progress.ratio);

  let pill: React.ReactNode;
  if (over)
    pill = (
      <Pill icon={Sparkles} tone="leaf">
        超額 {shortAmount(progress.completed - progress.target, progress.unit)}
      </Pill>
    );
  else if (progress.finished)
    pill = (
      <Pill icon={PartyPopper} tone="leaf">
        抵達終點
      </Pill>
    );
  else
    pill = (
      <Pill icon={Flag} tone="sea">
        還差 {shortAmount(progress.remaining, progress.unit)}
      </Pill>
    );

  return (
    <Card className="p-3">
      <Voyage position={progress.boatPosition} arrived={progress.finished} week={week} label={`共同進度 ${pct}`} />
      <div className="mt-3 flex items-end gap-3 px-1 pb-1">
        <div className="min-w-0 flex-1">
          <p className="tabular text-[40px] font-bold leading-none text-leaf-600">{pct}</p>
          <p className="tabular mt-1.5 truncate text-[13px] text-ink-500">{progressAmount(room, progress)}</p>
          {note && (
            <p className="mt-1.5 flex max-w-full items-start gap-1 text-[12px] leading-snug font-medium text-sea-600">
              <note.Icon size={13} strokeWidth={2.4} className="mt-px shrink-0" aria-hidden />
              <span>{note.text}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {pill}
          <CircleButton
            icon={Trophy}
            label={room.status === "ended" ? "旅程成果" : "成果預覽"}
            href={`/r/${room.id}/summary`}
          />
        </div>
      </div>
    </Card>
  );
}
