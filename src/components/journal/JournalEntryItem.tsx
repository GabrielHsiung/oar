"use client";

import { Lock, Pencil, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton } from "@/components/ui/Button";
import { formatClock } from "@/lib/dates";
import type { JournalEntry, Profile } from "@/lib/types";

/** 一則日誌：作者、時間、內容；自己的可以編輯／刪除 */
export function JournalEntryItem({
  entry,
  author,
  mine,
  onEdit,
  onDelete,
}: {
  entry: JournalEntry;
  author?: Profile;
  mine: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const name = author?.displayName ?? "成員";
  const edited = entry.updatedAt !== entry.createdAt;
  return (
    <article className="flex gap-3 py-3">
      <Avatar name={name} tone={author?.avatarTone ?? "sand"} size="sm" className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[13px] text-ink-500">
          <span className="font-medium text-ink-700">{mine ? `${name}（我）` : name}</span>
          <span>{formatClock(entry.createdAt)}</span>
          {edited && <span>・已編輯</span>}
          {entry.visibility === "private" && (
            <span className="inline-flex items-center gap-0.5 text-ink-500" title="私人：只有你看得到">
              <Lock size={13} aria-hidden />
              <span className="sr-only">私人</span>
            </span>
          )}
        </div>
        <p className="mt-1 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-900">{entry.content}</p>
      </div>
      {mine && (
        <div className="-mr-2 flex shrink-0 items-start">
          <IconButton label="編輯這則紀錄" onClick={onEdit} className="h-9 w-9 text-ink-500">
            <Pencil size={18} />
          </IconButton>
          <IconButton label="刪除這則紀錄" onClick={onDelete} className="h-9 w-9 text-ink-500">
            <Trash2 size={18} />
          </IconButton>
        </div>
      )}
    </article>
  );
}
