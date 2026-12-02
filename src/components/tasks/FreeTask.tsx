"use client";

import { Pencil, SendHorizontal } from "lucide-react";
import { useState } from "react";
import { Photo } from "@/components/ui/Photo";
import { useToast } from "@/components/ui/Toast";
import { formatClock, formatDateShort, todayKey } from "@/lib/dates";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { NotePhotoRow } from "./PhotoField";
import { RecordEditSheet } from "./RecordEditSheet";
import { RoundButton, TaskCard } from "./TaskCard";

/** D-5 自由紀錄：寫一句或拍張照記下今天完成的事；自己的紀錄可改可刪；不推動船隻 */
export function FreeTask({ room, task, readOnly, date = todayKey() }: { room: Room; task: Task; readOnly: boolean; date?: DateKey }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const me = state.currentUserId;
  const isToday = date === todayKey();
  const p = taskDayProgress(state, task, me, date);
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? state.records.find((r) => r.id === editingId) : undefined;
  const canSend = (note.trim() !== "" || photo !== null) && !uploading;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    arm();
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value: 0, date, note, photo, source: isToday ? "input" : "manual" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(isToday ? "已記下，大家看得到你的努力" : `已補記 ${formatDateShort(date)}`, "success");
    setNote("");
    setPhoto(null);
  };

  return (
    <TaskCard room={room} task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done} readOnly={readOnly}>
      {records.length > 0 && (
        <ul className="mb-3 space-y-2">
          {records.map((r) => (
            <li key={r.id} className="flex items-start gap-2 rounded-2xl bg-coral-100/60 py-2.5 pr-1 pl-3.5">
              <div className="min-w-0 flex-1">
                {r.photo && <Photo refValue={r.photo} alt={r.note || "紀錄照片"} className="mb-2 aspect-[4/3] w-full max-w-60" />}
                {r.note && <p className="text-[15px] leading-relaxed break-words text-ink-900">{r.note}</p>}
                <p className="tabular mt-0.5 text-[11px] text-ink-500">{formatClock(r.createdAt)}</p>
              </div>
              {!readOnly && (
                <RoundButton icon={Pencil} label="編輯這筆紀錄" variant="ghost" iconSize={18} onClick={() => setEditingId(r.id)} />
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <form onSubmit={submit}>
          <NotePhotoRow
            note={note}
            onNote={setNote}
            photo={photo}
            onPhoto={setPhoto}
            onBusyChange={setUploading}
            roomId={room.id}
            userId={me}
            placeholder={isToday ? "今天完成了什麼？" : `${formatDateShort(date)} 完成了什麼？`}
            trailing={
              <RoundButton
                icon={SendHorizontal}
                type="submit"
                label={uploading ? "照片上傳中" : "記下"}
                variant={canSend ? "sea" : "soft"}
                disabled={!canSend}
              />
            }
          />
        </form>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">{isToday ? "今天" : "這天"}沒有紀錄</p>}

      {!readOnly && <RecordEditSheet open={editing !== undefined} onClose={() => setEditingId(null)} record={editing} task={task} />}
    </TaskCard>
  );
}
