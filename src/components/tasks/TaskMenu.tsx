"use client";

import { CalendarPlus, Copy, Eye, Lock, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { removePhoto } from "@/lib/photos";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { BulkRecordSheet } from "./BulkRecordSheet";
import { useTaskDate } from "./celebration";
import { ConfirmSheet } from "./ConfirmSheet";
import { CopyToDaySheet } from "./CopyToDaySheet";
import { TaskFormSheet } from "./TaskFormSheet";

/**
 * 任務卡右上 ⋯：一次補登多天（每個成員）；編輯、切換公開／私人（自己的任務）、複製到另一天、刪除
 * （共同任務＝房主；個人任務＝本人）
 */
export function TaskMenu({
  room,
  task,
  onDark = false,
  canEdit = true,
  canBulk = false,
}: {
  room: Room;
  task: Task;
  onDark?: boolean;
  canEdit?: boolean;
  canBulk?: boolean;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [copying, setCopying] = useState(false);
  const date = useTaskDate();
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = `task-menu-${task.id}`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const personal = task.ownerId !== null;
  const records = state.records.filter((r) => r.taskId === task.id);
  const recordCount = records.length;
  const body = personal
    ? `「${task.title}」${recordCount ? `和你的 ${recordCount} 筆紀錄` : ""}會一起刪除，無法復原。`
    : `「${task.title}」${recordCount ? `和所有人的 ${recordCount} 筆紀錄` : ""}會一起刪除，船的進度也會跟著變，無法復原。`;

  const remove = () => {
    const photos = records.map((r) => r.photo).filter(Boolean);
    const r = actions.deleteTask(task.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    photos.forEach((p) => void removePhoto(p));
    toast(`已刪除「${task.title}」`, "info");
  };

  const togglePrivate = () => {
    const next = !task.isPrivate;
    const r = actions.updateTask(task.id, { isPrivate: next });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(next ? `「${task.title}」改成私人，只有你看得到` : `「${task.title}」改成公開，夥伴看得到`, "success");
  };

  const item = "flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] font-medium active:bg-sand-100";

  return (
    <div ref={wrap} className="relative -mr-3 shrink-0">
      <button
        type="button"
        aria-label={`${task.title} 的選項`}
        title="選項"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex h-12 w-12 items-center justify-center rounded-full transition-transform active:scale-95",
          onDark ? "text-white" : "text-ink-500",
        )}
      >
        <MoreHorizontal size={20} />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute top-12 right-1 z-20 w-48 overflow-hidden rounded-2xl bg-white py-1 text-ink-900 shadow-[var(--shadow-float)] ring-1 ring-line"
        >
          {canBulk && (
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                setBulk(true);
              }}
            >
              <CalendarPlus size={18} className="text-sea-600" aria-hidden />
              一次補登多天
            </button>
          )}
          {canEdit && (
            <>
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  setEditing(true);
                }}
              >
                <Pencil size={18} className="text-ink-500" aria-hidden />
                編輯
              </button>
              {personal && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    setOpen(false);
                    togglePrivate();
                  }}
                >
                  {task.isPrivate ? <Eye size={18} className="text-ink-500" aria-hidden /> : <Lock size={18} className="text-ink-500" aria-hidden />}
                  {task.isPrivate ? "改成公開" : "改成私人"}
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  setCopying(true);
                }}
              >
                <Copy size={18} className="text-ink-500" aria-hidden />
                複製到另一天
              </button>
              <button
                type="button"
                role="menuitem"
                className={cn(item, "text-coral-700")}
                onClick={() => {
                  setOpen(false);
                  setDeleting(true);
                }}
              >
                <Trash2 size={18} aria-hidden />
                刪除
              </button>
            </>
          )}
        </div>
      )}

      {canBulk && <BulkRecordSheet open={bulk} onClose={() => setBulk(false)} room={room} task={task} />}
      {canEdit && (
        <>
          <TaskFormSheet open={editing} onClose={() => setEditing(false)} room={room} task={task} personal={personal} />
          <CopyToDaySheet open={copying} onClose={() => setCopying(false)} room={room} task={task} from={date} />
          <ConfirmSheet
            open={deleting}
            onClose={() => setDeleting(false)}
            title="刪除這個任務？"
            body={body}
            confirmLabel="刪除任務"
            onConfirm={remove}
          />
        </>
      )}
    </div>
  );
}
