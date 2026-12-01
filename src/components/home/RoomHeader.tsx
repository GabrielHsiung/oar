"use client";

import { ChevronLeft, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PrototypeBadge } from "@/components/ui/Layout";
import { formatDateShort, journeyDay, journeyLength, todayKey } from "@/lib/dates";
import type { Room } from "@/lib/types";
import { InviteSheet } from "./InviteSheet";

function dayLabel(room: Room): string {
  const total = journeyLength(room.startDate, room.endDate);
  if (room.status === "ended") return `共 ${total} 天・已結束`;
  if (todayKey() < room.startDate) return `${formatDateShort(room.startDate)} 出發・共 ${total} 天`;
  return `第 ${journeyDay(room.startDate, room.endDate)} 天／共 ${total} 天`;
}

/** 房間首頁頂部：名稱、第幾天、邀請（C-1、C-4） */
export function RoomHeader({ room }: { room: Room }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const canInvite = room.status === "active";

  return (
    <header className="flex items-center gap-2 pt-4 pb-2">
      <Link
        href="/rooms"
        aria-label="回到我的房間"
        className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-700 hover:bg-sand-100"
      >
        <ChevronLeft size={22} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-xl font-semibold">{room.name}</h1>
          <PrototypeBadge className="shrink-0" />
        </div>
        <p className="tabular text-[13px] text-ink-500">{dayLabel(room)}</p>
      </div>
      {canInvite && (
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-sea-600 ring-1 ring-sea-200 hover:bg-sea-50"
        >
          <UserPlus size={18} />
          邀請
        </button>
      )}
      <InviteSheet room={room} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </header>
  );
}
