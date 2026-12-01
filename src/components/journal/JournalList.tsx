"use client";

import { addDays, formatDateLong, todayKey } from "@/lib/dates";
import { getProfile } from "@/lib/selectors";
import type { DateKey, JournalEntry, PrototypeState } from "@/lib/types";
import { JournalEntryItem } from "./JournalEntryItem";

export function dayLabel(date: DateKey, today: DateKey = todayKey()): string {
  if (date === today) return `今天・${formatDateLong(date)}`;
  if (date === addDays(today, -1)) return `昨天・${formatDateLong(date)}`;
  return formatDateLong(date);
}

/** 依日期分組的日誌列表（新的在上） */
export function JournalList({
  state,
  entries,
  onEdit,
  onDelete,
}: {
  state: PrototypeState;
  entries: JournalEntry[];
  onEdit: (e: JournalEntry) => void;
  onDelete: (e: JournalEntry) => void;
}) {
  const groups = new Map<DateKey, JournalEntry[]>();
  for (const e of entries) groups.set(e.entryDate, [...(groups.get(e.entryDate) ?? []), e]);
  const dates = [...groups.keys()].sort((a, b) => b.localeCompare(a));
  const today = todayKey();

  return (
    <div className="space-y-4">
      {dates.map((date) => (
        <section key={date} aria-label={formatDateLong(date)}>
          <h3 className="border-b border-line pb-1.5 text-[13px] font-medium text-ink-500">{dayLabel(date, today)}</h3>
          <div className="divide-y divide-line">
            {groups.get(date)!.map((e) => (
              <JournalEntryItem
                key={e.id}
                entry={e}
                author={getProfile(state, e.userId)}
                mine={e.userId === state.currentUserId}
                onEdit={() => onEdit(e)}
                onDelete={() => onDelete(e)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
