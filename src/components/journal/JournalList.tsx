"use client";

import { addDays, formatDateLong, todayKey } from "@/lib/dates";
import { Card } from "@/components/ui/App";
import { getProfile, getTask } from "@/lib/selectors";
import type { DateKey, ID, JournalEntry, PrototypeState } from "@/lib/types";
import { ActionRecordItem } from "./ActionRecordItem";
import { JournalEntryItem } from "./JournalEntryItem";
import type { TimelineDay } from "./timeline";

export function dayLabel(date: DateKey, today: DateKey = todayKey()): string {
  if (date === today) return `今天・${formatDateLong(date)}`;
  if (date === addDays(today, -1)) return `昨天・${formatDateLong(date)}`;
  return formatDateLong(date);
}

/** 依日期分組的 Threads 式動態：每天一張卡，裡面是心得與行動紀錄貼文（新的在上） */
export function JournalList({
  state,
  roomId,
  days,
  onEdit,
  onDelete,
}: {
  state: PrototypeState;
  roomId: ID;
  days: TimelineDay[];
  onEdit: (e: JournalEntry) => void;
  onDelete: (e: JournalEntry) => void;
}) {
  const today = todayKey();
  const me = state.currentUserId;

  return (
    <div className="space-y-5">
      {days.map(({ date, items }) => (
        <section key={date} aria-label={formatDateLong(date)}>
          <h3 className="mb-2 px-1 text-[13px] font-semibold text-ink-500">{dayLabel(date, today)}</h3>
          <Card className="divide-y divide-line py-0.5">
            {items.map((it) =>
              it.kind === "journal" ? (
                <JournalEntryItem
                  key={`j-${it.id}`}
                  roomId={roomId}
                  entry={it.entry}
                  taskTitle={it.entry.taskId ? getTask(state, it.entry.taskId)?.title : undefined}
                  author={getProfile(state, it.userId)}
                  mine={it.userId === me}
                  onEdit={() => onEdit(it.entry)}
                  onDelete={() => onDelete(it.entry)}
                />
              ) : (
                <ActionRecordItem
                  key={`r-${it.id}`}
                  roomId={roomId}
                  record={it.record}
                  task={it.task}
                  author={getProfile(state, it.userId)}
                  mine={it.userId === me}
                />
              ),
            )}
          </Card>
        </section>
      ))}
    </div>
  );
}
