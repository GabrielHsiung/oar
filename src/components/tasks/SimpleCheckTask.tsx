"use client";

import { Check } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { TaskCard } from "./TaskCard";
import { haptics } from "@/lib/haptics";

/**
 * 打勾型任務（simpleCheck）：卡片右側一顆大勾勾，做了就按。
 * 一週 N 天的話 TaskCard 會自動顯示本週 7 顆點。
 */
export function SimpleCheckTask({ room, task, readOnly, date = todayKey() }: { room: Room; task: Task; readOnly: boolean; date?: DateKey }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const p = taskDayProgress(state, task, state.currentUserId, date);
  const isToday = date === todayKey();
  const future = date > todayKey();
  const dayWord = isToday ? "今天" : formatDateShort(date);
  const done = p.records.length > 0;

  const toggle = () => {
    if (!done) arm();
    const r = actions.toggleSimpleCheck(task.id, date);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (done) haptics.light();
    else haptics.success();
    toast(done ? `已取消${dayWord}的「${task.title}」` : `${dayWord}的「${task.title}」打勾了`, done ? "info" : "success");
  };

  const subtitle = (
    <span className={cn("font-semibold", done ? "text-leaf-600" : "text-ink-500")}>
      {done ? `${dayWord}完成了` : future ? "到那天再打勾" : readOnly ? "沒有紀錄" : isToday ? "做了就打勾" : `${dayWord}有做的話也能勾`}
    </span>
  );

  return (
    <TaskCard
      room={room}
      task={task}
      value={p.value}
      target={p.target}
      ratio={done ? 1 : 0}
      done={done}
      readOnly={readOnly}
      subtitle={subtitle}
      trailing={
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${dayWord}${task.title}${done ? "，已完成，再按一次取消" : "，按一下打勾"}`}
          disabled={readOnly}
          onClick={toggle}
          className={cn(
            "relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition-[transform,background-color,box-shadow] duration-200 active:scale-90 disabled:cursor-default disabled:active:scale-100",
            done
              ? "bg-leaf-500 text-white shadow-[var(--shadow-card)]"
              : "bg-white text-ink-300 ring-[3px] ring-ink-300 ring-inset hover:text-leaf-500 hover:ring-leaf-300",
          )}
        >
          {done && (
            <span
              key="burst"
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full bg-leaf-300 motion-safe:animate-ping motion-reduce:hidden [animation-duration:700ms]! [animation-fill-mode:forwards]! [animation-iteration-count:1]!"
            />
          )}
          <Check
            key={done ? "on" : "off"}
            size={32}
            strokeWidth={3.2}
            aria-hidden
            className={cn("relative", done && "motion-safe:animate-[oar-check-pop_420ms_cubic-bezier(.2,.9,.3,1.4)]")}
          />
        </button>
      }
    />
  );
}
