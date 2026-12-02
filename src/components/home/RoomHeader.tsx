"use client";

import { Compass, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { COVERS } from "@/components/room/RoomCover";
import { AppBar, CircleButton, IconTile, type Tone } from "@/components/ui/App";
import { PrototypeBadge } from "@/components/ui/Layout";
import { formatDateShort, journeyDay, journeyLength, todayKey } from "@/lib/dates";
import type { CoverKey, Room } from "@/lib/types";
import { InviteSheet } from "./InviteSheet";

const COVER_TONE: Record<CoverKey, Tone> = {
  boat: "sea",
  book: "sun",
  run: "leaf",
  code: "sand",
  pen: "coral",
  mountain: "sea",
};

function dayLabel(room: Room): string {
  const total = journeyLength(room.startDate, room.endDate);
  if (room.status === "ended") return `共 ${total} 天 · 已結束`;
  if (todayKey() < room.startDate) return `${formatDateShort(room.startDate)} 出發 · 共 ${total} 天`;
  return `第 ${journeyDay(room.startDate, room.endDate)} 天 · 共 ${total} 天`;
}

/** 房間首頁頂部（Design v2）：封面方塊、大標題、第幾天、邀請／初衷圓形按鈕 */
export function RoomHeader({ room }: { room: Room }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const canInvite = room.status === "active";
  const cover = COVERS[room.cover] ?? COVERS.boat;

  return (
    <>
      <AppBar
        leading={
          <Link href="/rooms" aria-label="回到我的房間" className="shrink-0 transition-transform active:scale-95">
            <IconTile icon={cover.Icon} tone={COVER_TONE[room.cover] ?? "sea"} />
          </Link>
        }
        title={room.name}
        subtitle={
          <span className="tabular inline-flex items-center gap-1.5">
            {dayLabel(room)}
            <PrototypeBadge />
          </span>
        }
        actions={
          <>
            {canInvite && <CircleButton icon={UserPlus} label="邀請夥伴" onClick={() => setInviteOpen(true)} />}
            <CircleButton icon={Compass} label="共同使命" href={`/r/${room.id}/mission`} />
          </>
        }
      />
      <InviteSheet room={room} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </>
  );
}
