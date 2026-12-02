"use client";

import { Lock, Pencil, Timer, Trash2 } from "lucide-react";
import { Pill } from "@/components/ui/App";
import { Photo } from "@/components/ui/Photo";
import type { ID, JournalEntry, Profile } from "@/lib/types";
import { PostShell } from "./PostShell";

/** 一則心得（Threads 式）：私人的顯示「只有你看得到」，來自計時備註的顯示任務名 */
export function JournalEntryItem({
  roomId,
  entry,
  author,
  mine,
  taskTitle,
  onEdit,
  onDelete,
}: {
  roomId: ID;
  entry: JournalEntry;
  author?: Profile;
  mine: boolean;
  /** entry.taskId 對應的任務名稱 */
  taskTitle?: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const priv = entry.visibility === "private";
  const meta =
    priv || (entry.taskId && taskTitle) ? (
      <>
        {priv && (
          <Pill icon={Lock} tone="sand">
            只有你看得到
          </Pill>
        )}
        {entry.taskId && taskTitle && (
          <Pill icon={Timer} tone="sea" className="max-w-full">
            <span className="truncate">來自「{taskTitle}」的計時備註</span>
          </Pill>
        )}
      </>
    ) : null;

  return (
    <PostShell
      roomId={roomId}
      kind="journal"
      targetId={entry.id}
      author={author}
      mine={mine}
      at={entry.createdAt}
      edited={entry.updatedAt !== entry.createdAt}
      meta={meta}
      social={!priv}
      menu={
        mine
          ? [
              { icon: Pencil, label: "編輯", onClick: onEdit },
              { icon: Trash2, label: "刪除", onClick: onDelete, danger: true },
            ]
          : undefined
      }
    >
      {entry.content && <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-900">{entry.content}</p>}
      {entry.photo && (
        <Photo refValue={entry.photo} alt={entry.content || "心得照片"} className="mt-2.5 aspect-[4/3] max-h-80 w-full ring-1 ring-line" />
      )}
    </PostShell>
  );
}
