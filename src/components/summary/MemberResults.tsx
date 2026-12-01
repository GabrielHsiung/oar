import { Avatar } from "@/components/ui/Avatar";
import { formatAmount } from "@/lib/format";
import type { Room } from "@/lib/types";
import type { MemberResult } from "./compute";

/** 各成員個人成果：照加入順序，不排名 */
export function MemberResults({ room, members, currentUserId }: { room: Room; members: MemberResult[]; currentUserId: string }) {
  return (
    <ul className="divide-y divide-line">
      {members.map(({ member, contributed, activeDays }) => (
        <li key={member.id} className="flex items-center gap-3 py-3">
          <Avatar name={member.profile.displayName} tone={member.profile.avatarTone} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium text-ink-900">
              {member.profile.displayName}
              {member.userId === currentUserId && <span className="ml-1 text-[13px] font-normal text-ink-500">（我）</span>}
            </p>
            <p className="tabular text-[13px] text-ink-500">
              {room.goalType === "checklist"
                ? `完成了 ${contributed} ${room.goalUnit}`
                : `貢獻了 ${formatAmount(contributed, room.goalUnit)}`}
              ・有紀錄的日子 {activeDays} 天
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
