import { CalendarCheck, Hourglass } from "lucide-react";
import { Card, ProgressRing } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { formatNumber } from "@/lib/format";
import type { Room } from "@/lib/types";
import type { MemberResult } from "./compute";

/**
 * 各成員個人成果：頭像外圈＝有紀錄的日子／已走過的天數（個人的持續，不是比較）。
 * 照加入順序，不排名。
 */
export function MemberResults({
  room,
  members,
  currentUserId,
  elapsedDays,
}: {
  room: Room;
  members: MemberResult[];
  currentUserId: string;
  elapsedDays: number;
}) {
  const unit = room.goalUnit === "分鐘" ? "分" : room.goalUnit;
  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {members.map(({ member, contributed, activeDays }) => (
          <li key={member.id} className="flex items-center gap-3 py-2.5">
            <ProgressRing
              ratio={elapsedDays > 0 ? activeDays / elapsedDays : 0}
              size={52}
              stroke={4}
              label={`有紀錄 ${activeDays} / ${elapsedDays} 天`}
            >
              <Avatar name={member.profile.displayName} tone={member.profile.avatarTone} photo={member.profile.avatarPhoto} />
            </ProgressRing>
            <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink-900">
              {member.userId === currentUserId ? "我" : member.profile.displayName}
            </p>
            <div className="flex shrink-0 flex-col items-end gap-0.5 text-[13px] text-ink-500">
              <span className="tabular inline-flex items-center gap-1">
                <Hourglass size={13} className="text-sea-500" aria-hidden />
                <span className="sr-only">貢獻</span>
                {formatNumber(contributed)} {unit}
              </span>
              <span className="tabular inline-flex items-center gap-1">
                <CalendarCheck size={13} className="text-leaf-500" aria-hidden />
                <span className="sr-only">有紀錄的日子</span>
                {activeDays} 天
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
