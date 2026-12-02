"use client";

import { CircleCheck, Hand, Pencil } from "lucide-react";
import Link from "next/link";
import { TYPE_ICON } from "@/components/tasks/meta";
import { Card, IconTile, Pill } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/dates";
import type { ID, Profile, Task, TaskRecord } from "@/lib/types";
import { recordAmount } from "./timeline";

/**
 * 日誌裡的一筆「行動紀錄」：完成任務時留下的備註與照片。
 * 自己的紀錄有編輯鈕，跳到任務頁編輯（日誌裡不編輯）。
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
  const name = author?.displayName ?? "成員";
  const type = TYPE_ICON[task.trackingType];
  const amount = recordAmount(record, task);
  const note = record.note.trim();
  const photos = record.photo ? [record.photo] : [];

  return (
    <Card as="article">
      <div className="flex items-center gap-3">
        <Avatar name={name} tone={author?.avatarTone ?? "sand"} photo={author?.avatarPhoto} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink-900">{mine ? `${name}（我）` : name}</p>
          <p className="tabular flex items-center gap-1 text-[12px] text-ink-500">
            {formatClock(record.createdAt)}
            {record.recordSource === "manual" && (
              <>
                <Hand size={12} aria-hidden />
                <span className="sr-only">手動補登</span>
              </>
            )}
          </p>
        </div>
        <Pill icon={CircleCheck} tone="leaf" className="shrink-0">
          行動
        </Pill>
        {mine && (
          <Link
            href={`/r/${roomId}/tasks`}
            aria-label="到任務頁編輯這筆紀錄"
            title="編輯"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition-transform active:scale-95"
          >
            <Pencil size={18} />
          </Link>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-sand-100 px-3 py-2">
        <IconTile icon={type.icon} tone={type.tone} size="sm" />
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink-900">{task.title}</span>
        {amount && <span className="tabular shrink-0 text-[15px] font-bold text-ink-900">{amount}</span>}
      </div>

      {note && <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-ink-900">{note}</p>}

      {photos.length > 0 && (
        <div className={cn("mt-3", photos.length > 1 && "-mx-4 overflow-x-auto px-4 [scrollbar-width:none]")}>
          <div className={cn(photos.length > 1 ? "flex w-max gap-2" : "")}>
            {photos.map((p) => (
              <Photo
                key={p}
                refValue={p}
                alt={note || `${task.title}的照片`}
                className={photos.length > 1 ? "h-36 w-36 shrink-0" : "aspect-[4/3] w-full"}
              />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
