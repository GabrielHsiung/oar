"use client";

import { Footprints, Trophy } from "lucide-react";
import { Card, CircleButton, IconTile } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { getRoomMembers, mainTask, recordsFor, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";
import { shortAmount } from "./labels";

/**
 * 目標模式「不設共同目標」時取代船：各自累積。
 * 今天的完成度在「今天團隊」看板，這裡只放整段旅程累積了多少（主要任務）。照加入順序，不排名。
 */
export function SoloProgress({ room }: { room: Room }) {
  const { state } = usePrototype();
  const task = mainTask(state, room.id);
  const members = getRoomMembers(state, room.id);

  return (
    <Card>
      <div className="flex items-center gap-3">
        <IconTile icon={Footprints} tone="leaf" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-bold text-ink-900">各自累積</h3>
          <p className="truncate text-[13px] text-ink-500">{task ? `${task.title} · 沒有共同終點，各走各的路` : "沒有共同終點，各走各的路"}</p>
        </div>
        <CircleButton icon={Trophy} label={room.status === "ended" ? "旅程成果" : "成果預覽"} href={`/r/${room.id}/summary`} />
      </div>
      {task && task.trackingType !== "free" && (
        <ul className="mt-2 divide-y divide-line">
          {members.map((m) => {
            const isMe = m.userId === state.currentUserId;
            const checklist = task.trackingType === "checklist";
            const total = checklist
              ? (taskDayProgress(state, task, m.userId).checklist?.completed ?? 0)
              : recordsFor(state, { roomId: room.id, taskId: task.id, userId: m.userId }).reduce((a, r) => a + r.value, 0);
            return (
              <li key={m.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={m.profile.displayName} tone={m.profile.avatarTone} photo={m.profile.avatarPhoto} size="md" />
                <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink-900">{isMe ? "我" : m.profile.displayName}</p>
                <span className="tabular shrink-0 text-[15px] font-semibold text-ink-700">{shortAmount(total, checklist ? "項" : task.unit)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
