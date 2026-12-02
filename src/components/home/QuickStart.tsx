"use client";

import { CircleCheck, Hash, ListTodo, PenLine, Timer, type LucideIcon } from "lucide-react";
import { ActionTile, Card, IconTile, type Tone } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { getActiveSession, getRoomTasks, taskDayProgress, type TaskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { TrackingType } from "@/lib/types";
import { shortAmount, shortRatio } from "./labels";

const TYPE_ICON: Record<TrackingType, LucideIcon> = {
  time: Timer,
  quantity: Hash,
  checklist: ListTodo,
  free: PenLine,
};

/** 「8/20 分」「2/6 項」「3 則」 */
function todayText(p: TaskDayProgress): string {
  const { task } = p;
  if (task.trackingType === "checklist" && p.checklist) return `${p.checklist.completed}/${p.checklist.total} 項`;
  if (task.trackingType === "free") return p.records.length ? `${p.records.length} 則` : "記一句";
  if (p.target > 0) return shortRatio(p.value, p.target, task.unit);
  return shortAmount(p.value, task.unit);
}

/** 快速開始（C-1）：2 欄大方塊。時間型點一下就開始計時，其他類型到「任務」 */
export function QuickStart({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.currentUserId;
  const tasks = getRoomTasks(state, roomId);
  const session = getActiveSession(state);

  const start = (taskId: string, title: string) => {
    const r = actions.startTimer(roomId, taskId);
    if (r.ok) toast(`開始「${title}」，加油！`, "success");
    else toast(r.error, "error");
  };

  if (tasks.length === 0) {
    return (
      <Card className="flex items-center gap-3">
        <IconTile icon={ListTodo} tone="sand" />
        <p className="text-[15px] text-ink-500">還沒有任務</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {tasks.map((task) => {
        const p = taskDayProgress(state, task, me);
        const running = session?.taskId === task.id;
        const sub = todayText(p);
        let icon = TYPE_ICON[task.trackingType];
        let tone: Tone = "sea";
        if (running) tone = "sun";
        else if (p.done) {
          tone = "leaf";
          if (task.trackingType !== "time") icon = CircleCheck;
        }

        if (task.trackingType === "time" && !running) {
          return (
            <ActionTile
              key={task.id}
              icon={icon}
              tone={tone}
              label={task.title}
              sublabel={sub}
              onClick={() => start(task.id, task.title)}
              className="min-w-0 [&>span]:max-w-full [&>span]:truncate"
            />
          );
        }
        return (
          <ActionTile
            key={task.id}
            icon={icon}
            tone={tone}
            label={task.title}
            sublabel={running ? "計時中" : sub}
            href={`/r/${roomId}/tasks`}
            className="min-w-0 [&>span]:max-w-full [&>span]:truncate"
          />
        );
      })}
    </div>
  );
}
