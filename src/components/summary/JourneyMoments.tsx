import { CircleCheck, Flag, Sailboat } from "lucide-react";
import { formatDateLong, toDateKey } from "@/lib/dates";
import type { ActivityLog, ChecklistItem, JournalEntry, Profile } from "@/lib/types";

const nameOf = (profiles: Profile[], id: string | null, me: string) =>
  id === me ? "我" : (profiles.find((p) => p.id === id)?.displayName ?? "夥伴");

/** 完成的共同里程碑 */
export function CompletedChecklist({ items, profiles, me }: { items: ChecklistItem[]; profiles: Profile[]; me: string }) {
  return (
    <ul className="space-y-2">
      {items.map((c) => (
        <li key={c.id} className="flex items-start gap-2.5">
          <CircleCheck size={20} className="mt-0.5 shrink-0 text-leaf-500" />
          <div className="min-w-0">
            <p className="text-[15px] text-ink-900">{c.title}</p>
            <p className="text-[13px] text-ink-500">
              {c.completedAt ? `${formatDateLong(toDateKey(new Date(c.completedAt)))}・` : ""}
              {nameOf(profiles, c.completedBy, me)}完成
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 幾則房間共享心得（不會出現別人的私人日誌） */
export function SharedJournalList({ entries, profiles, me }: { entries: JournalEntry[]; profiles: Profile[]; me: string }) {
  return (
    <ul className="space-y-4">
      {entries.map((j) => (
        <li key={j.id}>
          <blockquote className="border-l-2 border-sand-300 pl-3 text-[15px] leading-relaxed text-ink-900">{j.content}</blockquote>
          <p className="mt-1 pl-3.5 text-[13px] text-ink-500">
            — {nameOf(profiles, j.userId, me)}，{formatDateLong(j.entryDate)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** 旅程中的重要紀錄：里程碑、結束 */
export function Highlights({ items }: { items: ActivityLog[] }) {
  return (
    <ol className="space-y-3">
      {items.map((a) => {
        const ended = a.activityType === "journey_ended";
        const Icon = ended ? Sailboat : Flag;
        return (
          <li key={a.id} className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-600" aria-hidden>
              <Icon size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] text-ink-900">{ended ? "旅程抵達終點" : `共同進度達到 ${a.metadata.percent}%`}</p>
              <p className="text-[13px] text-ink-500">{formatDateLong(toDateKey(new Date(a.createdAt)))}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
