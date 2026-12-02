"use client";

import { Check, NotebookPen, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { formatClock } from "@/lib/dates";
import { formatAmount, formatMinutes } from "@/lib/format";
import { removePhoto } from "@/lib/photos";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Task, TaskRecord } from "@/lib/types";
import { PhotoField } from "./PhotoField";

/**
 * 一筆紀錄的備忘＋照片。
 * - mode="edit"：修改自己的紀錄（數值、備忘、照片）或刪除
 * - mode="after"：計時結束後「記一下這次做了什麼？」（選填，可略過）
 */
export function RecordEditSheet({
  open,
  onClose,
  record,
  task,
  mode = "edit",
}: {
  open: boolean;
  onClose: () => void;
  record: TaskRecord | undefined;
  task: Task;
  mode?: "edit" | "after";
}) {
  const title =
    mode === "after"
      ? "記一下這次做了什麼？"
      : record
        ? `${formatClock(record.createdAt)}・${task.title}`
        : "紀錄";
  return (
    <Sheet open={open && Boolean(record)} onClose={onClose} title={title}>
      {record && <RecordForm key={record.id} record={record} task={task} mode={mode} onDone={onClose} />}
    </Sheet>
  );
}

function RecordForm({ record, task, mode, onDone }: { record: TaskRecord; task: Task; mode: "edit" | "after"; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [value, setValue] = useState(String(record.value));
  const [note, setNote] = useState(record.note);
  const [photo, setPhoto] = useState<string | null>(record.photo);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hasValue = mode === "edit" && task.trackingType !== "free";
  const num = Number(value.trim());
  const valueOk = !hasValue || (Number.isFinite(num) && num > 0);
  const freeEmpty = task.trackingType === "free" && !note.trim() && !photo;
  const unit = task.trackingType === "time" ? "分鐘" : task.unit;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !valueOk || freeEmpty) return;
    const patch: { value?: number; note: string; photo: string | null } = { note: note.trim(), photo };
    if (hasValue && num !== record.value) patch.value = num;
    const r = actions.updateRecord(record.id, patch);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (record.photo && record.photo !== photo) void removePhoto(record.photo);
    toast(mode === "after" ? "記下了" : "已修改紀錄", "success");
    onDone();
  };

  const remove = () => {
    const r = actions.deleteRecord(record.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    void removePhoto(record.photo);
    if (photo && photo !== record.photo) void removePhoto(photo);
    toast("已刪除紀錄", "info");
    onDone();
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {mode === "after" && (
        <p className="tabular text-[15px] font-semibold text-sea-600">
          {task.title}・{formatMinutes(record.value)}
        </p>
      )}

      {hasValue && (
        <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2 shadow-[var(--shadow-card)]">
          <input
            aria-label={`修改${unit}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="tabular h-12 min-w-0 flex-1 bg-transparent text-[28px] font-bold text-ink-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="text-[15px] font-medium text-ink-500">{unit}</span>
        </div>
      )}

      <div className="flex items-start gap-3">
        <PhotoField
          value={photo}
          onChange={setPhoto}
          onBusyChange={setBusy}
          roomId={record.roomId}
          userId={state.currentUserId}
          size="md"
        />
        <Textarea
          aria-label="小備忘"
          placeholder={mode === "after" ? "讀到哪、練了什麼…（選填）" : "小備忘"}
          maxLength={200}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-20 flex-1"
        />
      </div>

      {mode === "after" ? (
        <div className="flex gap-2">
          <Button variant="secondary" block size="lg" onClick={onDone}>
            略過
          </Button>
          <Button type="submit" block size="lg" disabled={busy || (!note.trim() && !photo)}>
            <NotebookPen size={20} />
            {busy ? "上傳中" : "記下"}
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          {confirmDelete ? (
            <Button variant="danger" size="lg" className="shrink-0" onClick={remove}>
              <Trash2 size={18} />
              確定刪除
            </Button>
          ) : (
            <button
              type="button"
              aria-label="刪除這筆紀錄"
              title="刪除"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-white text-coral-400 ring-1 ring-coral-100 transition-transform active:scale-95"
            >
              <Trash2 size={20} />
            </button>
          )}
          <Button type="submit" block size="lg" disabled={busy || !valueOk || freeEmpty}>
            <Check size={20} />
            {busy ? "上傳中" : "儲存"}
          </Button>
        </div>
      )}
      {confirmDelete && (
        <p className="text-[13px] text-ink-500">
          {task.trackingType === "free"
            ? "這筆紀錄會被刪除。"
            : `${task.trackingType === "time" ? formatMinutes(record.value) : formatAmount(record.value, task.unit)}會從累積扣掉。`}
        </p>
      )}
    </form>
  );
}
