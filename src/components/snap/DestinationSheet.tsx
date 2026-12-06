"use client";

import { Check } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import type { PrototypeState } from "@/lib/types";
import { activeRooms, defaultTaskFor, type Dest, taskEmoji, todayTasks } from "./destination";
import { RoomCircle } from "./RoomBubble";

/** 選這張照片要記到哪個房間、哪個任務 */
export function DestinationSheet({
  open,
  onClose,
  state,
  dest,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  state: PrototypeState;
  dest: Dest;
  onPick: (d: Dest, close: boolean) => void;
}) {
  const rooms = activeRooms(state);
  const tasks = todayTasks(state, dest.roomId);

  return (
    <Sheet open={open} onClose={onClose} title="這張要記在哪？">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="radiogroup" aria-label="房間">
        {rooms.map((r) => {
          const on = r.id === dest.roomId;
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick({ roomId: r.id, taskId: defaultTaskFor(state, r.id) }, false)}
              className={cn(
                "snap-press flex h-11 shrink-0 items-center gap-2 rounded-full py-1 pr-4 pl-1 text-[14px] transition-colors",
                on ? "bg-ink-900 text-white" : "bg-white text-ink-700 ring-1 ring-line",
              )}
            >
              <RoomCircle room={r} className="h-9 w-9" />
              <span className="max-w-[9rem] truncate">{r.name}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-5 mb-2 px-1 text-[13px] text-ink-500">今天想記哪一件？</p>
      <ul className="flex flex-col gap-2">
        {tasks.map(({ task, scheduled, done }) => {
          const on = task.id === dest.taskId;
          return (
            <li key={task.id}>
              <button
                type="button"
                onClick={() => onPick({ roomId: dest.roomId, taskId: task.id }, true)}
                className={cn(
                  "snap-press flex w-full items-center gap-3 rounded-[22px] px-4 py-3 text-left transition-colors",
                  on ? "bg-sun-100 ring-2 ring-sun-400" : "bg-white ring-1 ring-line",
                  !scheduled && "opacity-70",
                )}
              >
                <span className="text-[22px] leading-none" aria-hidden>
                  {taskEmoji(task)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{task.title}</span>
                  <span className="block text-[12px] text-ink-500">
                    {task.trackingType === "time" ? "拍一張就開始計時" : done ? "今天完成了，再分享一張也可以" : scheduled ? "拍一張就打卡" : "今天休息日"}
                  </span>
                </span>
                {done && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-leaf-500 text-white" aria-label="今天完成">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => onPick({ roomId: dest.roomId, taskId: null }, true)}
            className={cn(
              "snap-press flex w-full items-center gap-3 rounded-[22px] px-4 py-3 text-left transition-colors",
              dest.taskId === null ? "bg-sun-100 ring-2 ring-sun-400" : "bg-white ring-1 ring-line",
            )}
          >
            <span className="text-[22px] leading-none" aria-hidden>
              📷
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">只是想分享</span>
              <span className="block text-[12px] text-ink-500">不算任務，給大家看看</span>
            </span>
          </button>
        </li>
      </ul>
    </Sheet>
  );
}
