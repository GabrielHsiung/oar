"use client";

import { CalendarDays, Trophy } from "lucide-react";
import Link from "next/link";
import { RoomCover } from "@/components/room/RoomCover";
import { Pill, ProgressRing } from "@/components/ui/App";
import { journeyDay, journeyLength } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import { roomProgress } from "@/lib/selectors";
import type { PrototypeState, Room } from "@/lib/types";

/** 我的旅程：一張房間卡（封面、房名、第幾天、共同進度圓環） */
export function RoomRow({ state, room }: { state: PrototypeState; room: Room }) {
  const ended = room.status === "ended";
  const progress = roomProgress(state, room.id);
  const total = journeyLength(room.startDate, room.endDate);
  const day = journeyDay(room.startDate, room.endDate);
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;
  const pct = formatPercent(progress.ratio);

  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3.5 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-sea-500"
      >
        <RoomCover cover={room.cover} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold text-ink-900">{room.name}</p>
          <div className="mt-1.5">
            {ended ? (
              <Pill icon={Trophy} tone="leaf" className="tabular">
                已完成・{total} 天
              </Pill>
            ) : (
              <Pill icon={CalendarDays} tone="sea" className="tabular">
                第 {day}/{total} 天
              </Pill>
            )}
          </div>
        </div>
        <ProgressRing ratio={progress.ratio} size={60} stroke={6} tone="leaf" label={`${room.name} 共同進度 ${pct}`}>
          <span className="tabular text-[13px] font-bold text-ink-900">{pct}</span>
        </ProgressRing>
      </Link>
    </li>
  );
}
