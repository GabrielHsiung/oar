"use client";

import { Hand, Pencil } from "lucide-react";
import { TYPE_ICON } from "@/components/tasks/meta";
import { IconTile, Pill } from "@/components/ui/App";
import { Photo } from "@/components/ui/Photo";
import type { ID, Profile, Task, TaskRecord } from "@/lib/types";
import { PostShell } from "./PostShell";
import { recordAmount } from "./timeline";

/**
 * 日誌裡的一筆「行動紀錄」（Threads 式）：完成任務時留下的備註與照片。
 * 自己的紀錄在選單裡「到任務頁編輯」（日誌裡不編輯）。
 */
export function ActionRecordItem({
  roomId,
  record,
  task,
  author,
  mine,
}: {
  roomId: ID;
  record: TaskRecord;
  task: Task;
  author?: Profile;
  mine: boolean;
}) {
  const type = TYPE_ICON[task.trackingType];
  const amount = recordAmount(record, task);
  const note = record.note.trim();

  return (
    <PostShell
      roomId={roomId}
      kind="record"
      targetId={record.id}
      author={author}
      mine={mine}
      at={record.createdAt}
      meta={
        record.recordSource === "manual" ? (
          <Pill icon={Hand} tone="sand">
            手動補登
          </Pill>
        ) : null
      }
      menu={mine ? [{ icon: Pencil, label: "到任務頁編輯", href: `/r/${roomId}/tasks` }] : undefined}
    >
      <div className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-sand-100 py-1.5 pr-3 pl-1.5">
        <IconTile icon={type.icon} tone={type.tone} size="sm" />
        <span className="min-w-0 truncate text-[14px] font-semibold text-ink-900">{task.title}</span>
        {amount && <span className="tabular shrink-0 text-[14px] font-bold text-leaf-600">+{amount}</span>}
      </div>
      {note && <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-900">{note}</p>}
      {record.photo && (
        <Photo refValue={record.photo} alt={note || `${task.title}的照片`} className="mt-2.5 aspect-[4/3] max-h-80 w-full ring-1 ring-line" />
      )}
    </PostShell>
  );
}
