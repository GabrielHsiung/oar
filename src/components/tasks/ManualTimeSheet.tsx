"use client";

import { ClockPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { removePhoto } from "@/lib/photos";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { PhotoField } from "./PhotoField";

const QUICK = [15, 30, 45, 60];

/** D-2 手動補登時間：存成 recordSource = "manual" */
export function ManualTimeSheet({
  open,
  onClose,
  room,
  task,
  onSaved,
  date: initialDate,
  onBeforeSave,
}: {
  open: boolean;
  onClose: () => void;
  room: Room;
  task: Task;
  /** 補登今天的紀錄後，讓外層判斷是否剛好達標 */
  onSaved?: (minutes: number, date: string) => void;
  /** 預設日期（任務頁選到的那一天） */
  date?: string;
  /** 送出前呼叫（完成回饋用） */
  onBeforeSave?: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const today = todayKey();
  /** 不設期限（endDate = null）時最多選到今天 */
  const maxDate = room.endDate !== null && room.endDate < today ? room.endDate : today;
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const defaultDate = initialDate && initialDate >= room.startDate && initialDate <= maxDate ? initialDate : maxDate;
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const total = (Number(hours) || 0) * 60 + (Number(minutes) || 0);

  const reset = () => {
    setHours("");
    setMinutes("");
    setDate(defaultDate);
    setNote("");
    setPhoto(null);
  };

  /** 沒存就關掉：把已上傳的照片清掉 */
  const close = (saved = false) => {
    if (!saved && photo) void removePhoto(photo);
    reset();
    onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (date < room.startDate || date > maxDate) {
      toast("日期要在旅程期間內，而且不能是未來。", "error");
      return;
    }
    onBeforeSave?.();
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value: total, date, note, photo, source: "manual" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (date === today) {
      if (onSaved) onSaved(total, date);
      else toast(`已補登 ${formatMinutes(total)}`, "success");
    } else {
      toast(`已補登 ${formatDateShort(date)} 的 ${formatMinutes(total)}`, "success");
    }
    close(true);
  };

  return (
    <Sheet open={open} onClose={() => close()} title={`補登・${task.title}`}>
      <form onSubmit={submit} className="space-y-5">
        <Field label="這次做了多久？">
          <div className="flex items-center gap-2">
            <Input
              aria-label="小時"
              inputMode="numeric"
              type="number"
              min={0}
              max={24}
              placeholder="0"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="tabular w-20 text-center"
            />
            <span className="text-[15px] text-ink-700">小時</span>
            <Input
              aria-label="分鐘"
              inputMode="numeric"
              type="number"
              min={0}
              max={59}
              placeholder="0"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="tabular w-20 text-center"
            />
            <span className="text-[15px] text-ink-700">分鐘</span>
          </div>
          <div className="flex gap-2 pt-1">
            {QUICK.map((m) => {
              const active = total === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setHours(m >= 60 ? String(Math.floor(m / 60)) : "");
                    setMinutes(m % 60 ? String(m % 60) : m >= 60 ? "" : String(m));
                  }}
                  className={cn(
                    "tabular h-12 flex-1 rounded-full text-[15px] font-semibold transition-transform active:scale-95",
                    active ? "bg-sea-500 text-white" : "bg-sea-50 text-sea-600",
                  )}
                >
                  {m} 分
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="日期" htmlFor="manual-date">
          <Input
            id="manual-date"
            type="date"
            min={room.startDate}
            max={maxDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>

        <Field label="小備忘" htmlFor="manual-note">
          <div className="flex items-start gap-3">
            <PhotoField
              value={photo}
              onChange={setPhoto}
              onBusyChange={setUploading}
              roomId={room.id}
              userId={state.currentUserId}
              size="md"
            />
            <Textarea
              id="manual-note"
              placeholder="做了什麼？（選填）"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-20 flex-1"
            />
          </div>
        </Field>

        <Button type="submit" block size="lg" disabled={total <= 0 || uploading}>
          <ClockPlus size={20} />
          {uploading ? "照片上傳中" : total > 0 ? `補登 ${formatMinutes(total)}` : "補登"}
        </Button>
      </form>
    </Sheet>
  );
}
