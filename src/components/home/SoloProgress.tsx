"use client";

import { Footprints, Hourglass, Target, Trophy } from "lucide-react";
import { Card, CircleButton, IconTile } from "@/components/ui/App";
import { useNow } from "@/lib/hooks/useNow";
import { mainTask, recordsFor, type MemberToday } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";
import { shortAmount, shortRatio } from "./labels";
import { dayRatio, RingAvatar } from "./MemberStatusList";

/**
 * 目標模式「不設共同目標」時取代船：各自前進。
 * 每位成員一列：今日完成環＋今日量＋累積量（主要任務）。照加入順序，不排名。
 */
export function SoloProgress({ room, members }: { room: Room; members: MemberToday[] }) {
  const { state } = usePrototype();
  const now = useNow(15_000);
  const task = mainTask(state, room.id);

  return (
    <Card>
      <div className="mb-2 flex items-center gap-3">
        <IconTile icon={Footprints} tone="leaf" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold text-ink-900">各自前進</h2>
          {task && <p className="truncate text-[13px] text-ink-500">{task.title}</p>}
        </div>
        <CircleButton icon={Trophy} label={room.status === "ended" ? "旅程成果" : "成果預覽"} href={`/r/${room.id}/summary`} />
      </div>
      <ul className="divide-y divide-line">
        {members.map((m) => {
          const isMe = m.member.userId === state.currentUserId;
          const main = m.main;
          const total = task
            ? task.trackingType === "checklist"
              ? (main?.checklist?.completed ?? 0)
              : recordsFor(state, { roomId: room.id, taskId: task.id, userId: m.member.userId }).reduce((a, r) => a + r.value, 0)
            : 0;
          const unit = task ? (task.trackingType === "checklist" ? "項" : task.trackingType === "free" ? "則" : task.unit) : "";
          const today = main
            ? main.target > 0
              ? shortRatio(main.value, main.target, unit)
              : shortAmount(main.task.trackingType === "free" ? main.records.length : main.value, unit)
            : "—";
          return (
            <li key={m.member.id} className="flex items-center gap-3 py-2.5">
              <RingAvatar v={{ m, ratio: dayRatio(m, now), paused: m.session?.status === "paused" }} size={56} />
              <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink-900">{isMe ? "我" : m.member.profile.displayName}</p>
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-[13px] text-ink-500">
                <span className="tabular inline-flex items-center gap-1">
                  <Target size={13} className="text-leaf-500" aria-hidden />
                  <span className="sr-only">今日</span>
                  {today}
                </span>
                {task && task.trackingType !== "free" && (
                  <span className="tabular inline-flex items-center gap-1">
                    <Hourglass size={13} className="text-sea-500" aria-hidden />
                    <span className="sr-only">累積</span>
                    {shortAmount(total, unit)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
