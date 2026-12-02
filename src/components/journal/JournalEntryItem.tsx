"use client";

import { Lock, NotebookPen, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { Card, Pill } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { formatClock } from "@/lib/dates";
import type { JournalEntry, Profile } from "@/lib/types";

/** 一則心得卡片：頭像、名字、時間、「心得」與私人 Pill；自己的有編輯／刪除圓鈕 */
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
    <Card as="article">
      <div className="flex items-center gap-3">
        <Avatar name={name} tone={author?.avatarTone ?? "sand"} photo={author?.avatarPhoto} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink-900">{mine ? `${name}（我）` : name}</p>
          <p className="tabular text-[12px] text-ink-500">
            {formatClock(entry.createdAt)}
            {edited && "・已編輯"}
          </p>
        </div>
        <Pill icon={NotebookPen} tone="sea" className="shrink-0">
          心得
        </Pill>
        {entry.visibility === "private" && (
          <Pill icon={Lock} tone="sand" className="shrink-0 px-1.5">
            <span className="sr-only">私人</span>
          </Pill>
        )}
        {mine && (
          <div className="flex shrink-0 gap-1.5">
            <RoundIcon icon={Pencil} label="編輯這則心得" onClick={onEdit} />
            <RoundIcon icon={Trash2} label="刪除這則心得" onClick={onDelete} />
          </div>
        )}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-900">{entry.content}</p>
    </Card>
  );
}

function RoundIcon({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition-transform active:scale-95"
    >
      <Icon size={18} />
    </button>
  );
}
