"use client";

import { PenLine, SendHorizontal } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { formatClock } from "@/lib/dates";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { RoundButton, TaskCard } from "./TaskCard";

/** D-5 自由紀錄：像聊天輸入框寫一句今天完成的事；不推動船隻 */
export function FreeTask({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const p = taskDayProgress(state, task, state.currentUserId);
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [note, setNote] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value: 0, note, source: "input" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast("已記下，大家看得到你的努力", "success");
    setNote("");
  };

  return (
    <TaskCard task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done}>
      {records.length > 0 && (
        <ul className="mb-3 space-y-2">
          {records.map((r) => (
            <li key={r.id} className="rounded-2xl bg-coral-100/60 px-3.5 py-2.5">
              <p className="text-[15px] leading-relaxed break-words text-ink-900">{r.note}</p>
              <p className="tabular mt-0.5 text-right text-[11px] text-ink-500">{formatClock(r.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <form onSubmit={submit} className="flex items-center gap-2 rounded-full bg-sand-100 py-1 pr-1 pl-4">
          <PenLine size={18} className="shrink-0 text-ink-500" aria-hidden />
          <input
            aria-label="今天完成了什麼？"
            placeholder="今天完成了什麼？"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink-900 placeholder:text-ink-300 focus:outline-none"
          />
          <RoundButton icon={SendHorizontal} type="submit" label="記下" variant={note.trim() ? "sea" : "soft"} disabled={!note.trim()} />
        </form>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">今天沒有紀錄</p>}
    </TaskCard>
  );
}
