"use client";

import { Check, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatAmount, formatNumber, formatPercent } from "@/lib/format";
import { personalTarget, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task, TaskRecord } from "@/lib/types";
import { ConfirmSheet } from "./ConfirmSheet";
import { RecordRow } from "./RecordRow";
import { TaskBlock } from "./TaskBlock";

/** 快選步進依目標大小調整 */
function quickSteps(target: number): number[] {
  if (target <= 5) return [1, 2, 3];
  if (target <= 50) return [1, 5, 10];
  if (target <= 200) return [5, 10, 20];
  return [10, 50, 100];
}

const parse = (s: string) => Number(s.trim());

/** D-3 數量型任務：輸入本次數量、累積、修改或刪除錯誤紀錄 */
export function QuantityTask({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.currentUserId;
  const p = taskDayProgress(state, task, me);
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const [amount, setAmount] = useState("");
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [deleting, setDeleting] = useState<TaskRecord | null>(null);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parse(amount);
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value, source: "input" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    const reached = p.target > 0 && p.value < p.target && p.value + value >= p.target;
    toast(`已記錄 ${formatAmount(value, task.unit)}${reached ? "，今天的目標完成了" : ""}`, "success");
    setAmount("");
  };

  const saveEdit = () => {
    if (!editing) return;
    const r = actions.updateRecord(editing.id, { value: parse(editing.value) });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast("已修改紀錄", "success");
    setEditing(null);
  };

  const value = parse(amount);
  const valid = Number.isFinite(value) && value > 0;

  return (
    <TaskBlock
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      personalGoal={personalTarget(state, task, me) !== task.targetValue}
    >
      {!readOnly && (
        <form onSubmit={add} className="space-y-2">
          <label htmlFor={`qty-${task.id}`} className="block text-[13px] text-ink-500">
            這次完成多少{task.unit}？
          </label>
          <div className="flex items-center gap-2">
            <Input
              id={`qty-${task.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular h-14 flex-1 text-center text-3xl font-semibold"
            />
            <span className="w-8 text-[15px] text-ink-700">{task.unit}</span>
          </div>
          <div className="flex gap-2">
            {quickSteps(p.target).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setAmount(String((Number.isFinite(value) ? value : 0) + n))}
                className="tabular h-9 flex-1 rounded-full bg-white text-sm text-ink-700 ring-1 ring-line hover:bg-sand-100"
              >
                +{n}
              </button>
            ))}
          </div>
          <Button type="submit" block size="lg" disabled={!valid}>
            {valid ? `記錄 ${formatAmount(value, task.unit)}` : "記錄"}
          </Button>
        </form>
      )}

      <div className="mt-4">
        <h3 className="text-[13px] font-medium text-ink-500">今天的紀錄</h3>
        {records.length === 0 ? (
          <p className="py-2 text-[13px] text-ink-500">還沒有紀錄。</p>
        ) : (
          <ul className="divide-y divide-line">
            {records.map((r) =>
              editing?.id === r.id ? (
                <li key={r.id} className="flex items-center gap-2 py-1.5">
                  <Input
                    aria-label="修改數量"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    autoFocus
                    value={editing.value}
                    onChange={(e) => setEditing({ id: r.id, value: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit();
                      if (e.key === "Escape") setEditing(null);
                    }}
                    className="tabular flex-1"
                  />
                  <span className="text-[15px] text-ink-700">{task.unit}</span>
                  <IconButton label="儲存" onClick={saveEdit} className="text-leaf-600">
                    <Check size={20} />
                  </IconButton>
                  <IconButton label="取消修改" onClick={() => setEditing(null)}>
                    <X size={20} />
                  </IconButton>
                </li>
              ) : (
                <RecordRow
                  key={r.id}
                  createdAt={r.createdAt}
                  amount={formatAmount(r.value, task.unit)}
                  note={r.note}
                  actions={
                    !readOnly && (
                      <>
                        <IconButton label="修改這筆" onClick={() => setEditing({ id: r.id, value: String(r.value) })}>
                          <Pencil size={18} />
                        </IconButton>
                        <IconButton label="刪除這筆" onClick={() => setDeleting(r)} className="text-ink-500">
                          <Trash2 size={18} />
                        </IconButton>
                      </>
                    )
                  }
                />
              ),
            )}
          </ul>
        )}
        <p className="tabular mt-1 border-t border-line pt-2 text-[13px] text-ink-700">
          今日累積 <span className="font-medium text-ink-900">{formatAmount(p.value, task.unit)}</span>
          {p.target > 0 && (
            <span className={cn(p.done && "text-leaf-600")}>
              ・目標 {formatNumber(p.target)}・完成率 {formatPercent(p.ratio)}
            </span>
          )}
        </p>
      </div>

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="刪除這筆紀錄？"
        body={deleting ? `${formatAmount(deleting.value, task.unit)}的紀錄會被移除，今日累積也會跟著減少。` : undefined}
        confirmLabel="刪除"
        onConfirm={() => {
          if (!deleting) return;
          const r = actions.deleteRecord(deleting.id);
          toast(r.ok ? "已刪除紀錄" : r.error, r.ok ? "info" : "error");
        }}
      />
    </TaskBlock>
  );
}
