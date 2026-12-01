"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { RecordRow } from "./RecordRow";
import { TaskBlock } from "./TaskBlock";

/** D-5 自由紀錄：寫一句今天完成的事，不推動船隻 */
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
    <TaskBlock task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done}>
      {!readOnly && (
        <form onSubmit={submit} className="space-y-2">
          <Textarea
            aria-label="今天完成了什麼？"
            placeholder="今天完成了什麼？"
            rows={2}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] leading-relaxed text-ink-500">自由紀錄不會推動船隻，但大家看得到你的努力。</p>
            <Button type="submit" variant="secondary" disabled={!note.trim()} className="shrink-0">
              記下
            </Button>
          </div>
        </form>
      )}

      {records.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {records.map((r) => (
            <RecordRow key={r.id} createdAt={r.createdAt} note={r.note} />
          ))}
        </ul>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">今天沒有自由紀錄。</p>}
    </TaskBlock>
  );
}
