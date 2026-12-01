"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { RoomCover } from "@/components/room/RoomCover";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { journeyDay, journeyLength } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import { roomProgress } from "@/lib/selectors";
import type { PrototypeState, Room } from "@/lib/types";

/** 我的房間列表的一列：封面、名稱、第幾天、小進度條 */
export function RoomRow({ state, room }: { state: PrototypeState; room: Room }) {
  const ended = room.status === "ended";
  const progress = roomProgress(state, room.id);
  const total = journeyLength(room.startDate, room.endDate);
  const day = journeyDay(room.startDate, room.endDate);
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;

  return (
    <li>
      <Link href={href} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-sea-500">
        <RoomCover cover={room.cover} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium text-ink-900">{room.name}</p>
          <p className="tabular text-[13px] text-ink-500">
            {ended ? `共 ${total} 天・已結束` : `第 ${day} / ${total} 天`}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <ProgressBar ratio={progress.ratio} size="sm" label={`${room.name} 共同進度`} className="flex-1" />
            <span className="tabular w-10 text-right text-[13px] text-ink-700">{formatPercent(progress.ratio)}</span>
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
      </Link>
    </li>
  );
}
