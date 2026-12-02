"use client";

import { Check, Hash, History, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatAmount } from "@/lib/format";
import { personalTarget, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task, TaskRecord } from "@/lib/types";
import { ConfirmSheet } from "./ConfirmSheet";
import { RecordRow, RecordsToggle } from "./RecordRow";
import { RoundButton, TaskCard } from "./TaskCard";

/** 快選步進依目標大小調整 */
function quickSteps(target: number): number[] {
  if (target <= 5) return [1, 2, 3];
  if (target <= 50) return [1, 5, 10];
  if (target <= 200) return [5, 10, 20];
  return [10, 50, 100];
}

const parse = (s: string) => Number(s.trim());

/** D-3 數量型任務：步進器輸入本次數量、累積、修改或刪除錯誤紀錄 */
export function QuantityTask({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.currentUserId;
  const p = taskDayProgress(state, task, me);
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const listId = `records-${task.id}`;

  const [amount, setAmount] = useState("");
  const [listOpen, setListOpen] = useState(readOnly);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [deleting, setDeleting] = useState<TaskRecord | null>(null);

  const value = parse(amount);
  const current = Number.isFinite(value) ? value : 0;
  const valid = Number.isFinite(value) && value > 0;
  const step = (n: number) => {
    const next = Math.max(0, Math.round((current + n) * 10) / 10);
    setAmount(next === 0 ? "" : String(next));
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <TaskCard
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      personalGoal={personalTarget(state, task, me) !== task.targetValue}
    >
      {!readOnly && (
        <form onSubmit={add}>
          {/* 步進器：− 大數字 ＋ */}
          <div className="flex items-center gap-3">
            <RoundButton icon={Minus} label="減少" size={56} variant="soft" onClick={() => step(-1)} disabled={current <= 0} />
            <label htmlFor={`qty-${task.id}`} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="sr-only">這次完成多少{task.unit}</span>
              <input
                id={`qty-${task.id}`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="tabular h-14 w-full rounded-2xl bg-transparent text-center text-[40px] leading-none font-bold text-ink-900 placeholder:text-ink-300 focus:bg-sand-50 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-[12px] font-medium text-ink-500">{task.unit}</span>
            </label>
            <RoundButton icon={Plus} label="增加" size={56} variant="soft" onClick={() => step(1)} />
          </div>

          {/* 快選 + 送出 */}
          <div className="mt-3 flex items-center gap-2">
            {quickSteps(p.target).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => step(n)}
                className="tabular h-12 flex-1 rounded-full bg-sea-50 text-[15px] font-semibold text-sea-600 transition-transform active:scale-95"
              >
                +{n}
              </button>
            ))}
            <RoundButton
              icon={Check}
              type="submit"
              label={valid ? `記錄 ${formatAmount(value, task.unit)}` : "記錄"}
              size={56}
              variant={valid ? "leaf" : "soft"}
              iconSize={26}
              disabled={!valid}
            />
          </div>
        </form>
      )}

      {records.length > 0 && (
        <div className={cn(!readOnly && "mt-3")}>
          <RecordsToggle
            id={listId}
            icon={History}
            count={records.length}
            total={formatAmount(p.value, task.unit)}
            open={listOpen}
            onToggle={() => setListOpen((v) => !v)}
          />
          {listOpen && (
            <ul id={listId} className="mt-2 divide-y divide-line">
              {records.map((r) =>
                editing?.id === r.id ? (
                  <li key={r.id} className="flex min-h-12 items-center gap-2 py-1">
                    <input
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
                      className="tabular h-11 min-w-0 flex-1 rounded-full bg-sand-100 px-4 text-[17px] font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-sea-400"
                    />
                    <span className="text-[13px] text-ink-500">{task.unit}</span>
                    <RoundButton icon={Check} label="儲存" variant="leaf" onClick={saveEdit} />
                    <RoundButton icon={X} label="取消修改" variant="soft" onClick={() => setEditing(null)} />
                  </li>
                ) : (
                  <RecordRow
                    key={r.id}
                    icon={Hash}
                    createdAt={r.createdAt}
                    amount={formatAmount(r.value, task.unit)}
                    note={r.note}
                    actions={
                      !readOnly && (
                        <>
                          <RoundButton icon={Pencil} label="修改這筆" variant="ghost" iconSize={18} onClick={() => setEditing({ id: r.id, value: String(r.value) })} />
                          <RoundButton icon={Trash2} label="刪除這筆" variant="ghost" iconSize={18} onClick={() => setDeleting(r)} />
                        </>
                      )
                    }
                  />
                ),
              )}
            </ul>
          )}
        </div>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">今天沒有紀錄</p>}

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="刪除這筆紀錄？"
        body={deleting ? `${formatAmount(deleting.value, task.unit)}會從今日累積扣掉。` : undefined}
        confirmLabel="刪除"
        onConfirm={() => {
          if (!deleting) return;
          const r = actions.deleteRecord(deleting.id);
          toast(r.ok ? "已刪除紀錄" : r.error, r.ok ? "info" : "error");
        }}
      />
    </TaskCard>
  );
}
