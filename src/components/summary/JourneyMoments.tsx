import { CircleCheck, Flag, Quote, Trophy } from "lucide-react";
import { Card, IconTile, ListRow } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatDateShort, toDateKey } from "@/lib/dates";
import type { ActivityLog, ChecklistItem, JournalEntry, Profile } from "@/lib/types";

const nameOf = (profiles: Profile[], id: string | null, me: string) =>
  id === me ? "我" : (profiles.find((p) => p.id === id)?.displayName ?? "夥伴");

/** 完成的共同里程碑 */
export function CompletedChecklist({ items, profiles, me }: { items: ChecklistItem[]; profiles: Profile[]; me: string }) {
  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {items.map((c) => (
          <li key={c.id}>
            <ListRow
              leading={<IconTile icon={CircleCheck} tone="leaf" size="sm" />}
              title={c.title}
              subtitle={`${c.completedAt ? `${formatDateShort(toDateKey(new Date(c.completedAt)))} · ` : ""}${nameOf(profiles, c.completedBy, me)}`}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** 房間共享心得：橫向滑動的卡片（不會出現別人的私人日誌） */
export function SharedJournalList({ entries, profiles, me }: { entries: JournalEntry[]; profiles: Profile[]; me: string }) {
  return (
    <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
      {entries.map((j) => {
        const p = profiles.find((x) => x.id === j.userId);
        return (
          <li key={j.id} className="w-[78%] shrink-0 snap-start">
            <Card className="flex h-full flex-col">
              <Quote size={20} className="text-coral-400" aria-hidden />
              <p className="mt-2 line-clamp-5 flex-1 text-[15px] leading-relaxed text-ink-900">{j.content}</p>
              <div className="mt-3 flex items-center gap-2">
                {p && <Avatar name={p.displayName} tone={p.avatarTone} photo={p.avatarPhoto} size="sm" />}
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-700">{nameOf(profiles, j.userId, me)}</span>
                <span className="tabular text-[12px] text-ink-500">{formatDateShort(j.entryDate)}</span>
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

/** 旅程中的重要時刻：Flag 圖示時間軸（里程碑、抵達終點） */
export function Highlights({ items }: { items: ActivityLog[] }) {
  return (
    <Card>
      <ol>
        {items.map((a, i) => {
          const ended = a.activityType === "journey_ended";
          const last = i === items.length - 1;
          return (
            <li key={a.id} className="relative flex gap-3">
              {!last && <span className="absolute top-9 bottom-0 left-4 w-0.5 -translate-x-1/2 rounded-full bg-leaf-100" aria-hidden />}
              <IconTile icon={ended ? Trophy : Flag} tone="leaf" solid={ended} size="sm" />
              <div className={cn("min-w-0 flex-1 pt-1", !last && "pb-5")}>
                <p className="text-[15px] font-semibold text-ink-900">{ended ? "抵達終點" : `共同進度 ${a.metadata.percent}%`}</p>
                <p className="tabular text-[12px] text-ink-500">{formatDateShort(toDateKey(new Date(a.createdAt)))}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
