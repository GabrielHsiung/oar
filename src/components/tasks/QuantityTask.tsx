"use client";

import { Check, Hash, History, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatAmount } from "@/lib/format";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { NotePhotoRow } from "./PhotoField";
import { RecordEditSheet } from "./RecordEditSheet";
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

/** D-3 數量型任務：步進器輸入本次數量（可附小備忘＋照片）、累積、修改或刪除自己的紀錄 */
export function QuantityTask({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.currentUserId;
  const p = taskDayProgress(state, task, me);
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const listId = `records-${task.id}`;

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [listOpen, setListOpen] = useState(readOnly);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? state.records.find((r) => r.id === editingId) : undefined;

  const value = parse(amount);
  const current = Number.isFinite(value) ? value : 0;
  const valid = Number.isFinite(value) && value > 0;
  const step = (n: number) => {
    const next = Math.max(0, Math.round((current + n) * 10) / 10);
    setAmount(next === 0 ? "" : String(next));
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value, note, photo, source: "input" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    const reached = p.target > 0 && p.value < p.target && p.value + value >= p.target;
    toast(`已記錄 ${formatAmount(value, task.unit)}${reached ? "，今天的目標完成了" : ""}`, "success");
    setAmount("");
    setNote("");
    setPhoto(null);
    if (note.trim() || photo) setListOpen(true);
  };

  return (
    <TaskCard room={room} task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done} readOnly={readOnly}>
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

          {/* 快選 */}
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
          </div>

          {/* 小備忘＋照片＋送出 */}
          <div className="mt-3">
            <NotePhotoRow
              note={note}
              onNote={setNote}
              photo={photo}
              onPhoto={setPhoto}
              onBusyChange={setUploading}
              roomId={room.id}
              userId={me}
              trailing={
                <RoundButton
                  icon={Check}
                  type="submit"
                  label={uploading ? "照片上傳中" : valid ? `記錄 ${formatAmount(value, task.unit)}` : "記錄"}
                  size={56}
                  variant={valid && !uploading ? "leaf" : "soft"}
                  iconSize={26}
                  disabled={!valid || uploading}
                />
              }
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
              {records.map((r) => (
                <RecordRow
                  key={r.id}
                  icon={Hash}
                  createdAt={r.createdAt}
                  source={r.recordSource}
                  amount={formatAmount(r.value, task.unit)}
                  note={r.note}
                  photo={r.photo}
                  onEdit={readOnly ? undefined : () => setEditingId(r.id)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">今天沒有紀錄</p>}

      {!readOnly && <RecordEditSheet open={editing !== undefined} onClose={() => setEditingId(null)} record={editing} task={task} />}
    </TaskCard>
  );
}
