"use client";

import { ChevronRight, Play, Timer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { formatAmount, formatNumber } from "@/lib/format";
import { getActiveSession, getRoomTasks, mainTask, taskDayProgress, type TaskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

function todayText(p: TaskDayProgress): string {
  const { task } = p;
  if (task.trackingType === "checklist" && p.checklist) return `${p.checklist.completed}/${p.checklist.total} 項完成`;
  if (task.trackingType === "free") return p.records.length ? `今天記了 ${p.records.length} 則` : "想到就記一句";
  if (p.target > 0) return `今天 ${formatNumber(p.value)}/${formatAmount(p.target, task.unit)}`;
  return `今天 ${formatAmount(p.value, task.unit)}`;
}

/** 快速開始任務（C-1）：時間型一鍵開始，其他類型到「我的任務」 */
export function QuickStart({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.currentUserId;
  const tasks = getRoomTasks(state, roomId);
  const session = getActiveSession(state);
  const main = mainTask(state, roomId);
  const mainDone = main ? taskDayProgress(state, main, me).done : false;

  const start = (taskId: string, title: string) => {
    const r = actions.startTimer(roomId, taskId);
    if (r.ok) toast(`開始「${title}」，加油！`, "success");
    else toast(r.error, "error");
  };

  if (tasks.length === 0) {
    return <p className="text-[13px] text-ink-500">這個房間還沒有任務。</p>;
  }

  return (
    <div>
      {mainDone && (
        <p className="mb-2 rounded-xl bg-leaf-50 px-3 py-2 text-[13px] text-leaf-600">
          今天的「{main!.title}」完成了，謝謝你讓船又往前一點。
        </p>
      )}
      <ul className="divide-y divide-line">
        {tasks.map((task) => {
          const p = taskDayProgress(state, task, me);
          const running = session?.taskId === task.id;
          return (
            <li key={task.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink-900">{task.title}</p>
                <p className="tabular text-[13px] text-ink-500">
                  {todayText(p)}
                  {p.done && task.trackingType !== "free" && <span className="ml-1 text-leaf-600">・已完成</span>}
                </p>
              </div>
              {task.trackingType === "time" ? (
                running ? (
                  <Button href={`/r/${roomId}/tasks`} size="sm" variant="secondary">
                    <Timer size={18} />
                    計時中
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => start(task.id, task.title)}>
                    <Play size={18} fill="currentColor" />
                    開始
                  </Button>
                )
              ) : (
                <Link
                  href={`/r/${roomId}/tasks`}
                  className="inline-flex h-9 items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-sea-600 hover:bg-sea-50"
                >
                  記錄
                  <ChevronRight size={18} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
