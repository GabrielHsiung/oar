"use client";

import { ChevronLeft, Flag, Hourglass, Infinity as InfinityIcon, Sailboat, Settings, Trophy, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RoomBanner } from "@/components/art";
import { NotificationBell } from "@/components/notify/NotificationBell";
import { CircleButton, Pill } from "@/components/ui/App";
import { PrototypeBadge } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import { daysLeft, daysUntilStart, formatDateShort, journeyDay, journeyLength } from "@/lib/dates";
import type { Room } from "@/lib/types";
import { InviteSheet } from "./InviteSheet";

interface Countdown {
  Icon: LucideIcon;
  /** 大字（數字） */
  big?: string;
  text: string;
  cls: string;
  label: string;
}

/** 倒數徽章的內容：已結束／N 天後出發／還剩 N 天／第 N 天 · 不設期限 */
export function countdown(room: Room): Countdown {
  if (room.status === "ended") {
    if (room.endDate === null) return { Icon: Trophy, text: "已抵達", cls: "bg-leaf-500 text-white", label: "旅程結束" };
    const total = journeyLength(room.startDate, room.endDate);
    return { Icon: Trophy, big: String(total), text: "天 · 已抵達", cls: "bg-leaf-500 text-white", label: `旅程結束，共 ${total} 天` };
  }
  const wait = daysUntilStart(room.startDate);
  if (wait > 0) {
    return { Icon: Sailboat, big: String(wait), text: "天後出發", cls: "bg-sea-500 text-white", label: `${wait} 天後出發（${formatDateShort(room.startDate)}）` };
  }
  const left = daysLeft(room.endDate);
  if (left === null) {
    const day = journeyDay(room.startDate, null);
    return { Icon: InfinityIcon, text: `第 ${day} 天 · 不設期限`, cls: "bg-white text-ink-900", label: `第 ${day} 天，不設期限` };
  }
  if (left <= 1) return { Icon: Hourglass, text: "最後一天！", cls: "bg-sun-400 text-white", label: "今天是最後一天" };
  return { Icon: Hourglass, big: String(left), text: "天", cls: "bg-sun-400 text-white", label: `還剩 ${left} 天` };
}

/** 房間首頁頂部：大圖橫幅（封面照片或插畫）＋房名＋倒數徽章＋右上圓鈕 */
export function RoomHeader({ room, badge }: { room: Room; /** 倒數旁的額外膠囊（🔥 連續天數） */ badge?: React.ReactNode }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const canInvite = room.status === "active";
  const cd = countdown(room);
  const upcoming = room.status === "active" && daysUntilStart(room.startDate) > 0;
  const showLeftPrefix = !upcoming && room.status === "active" && cd.big !== undefined;

  return (
    <>
      <header className="relative -mx-5 mb-3 overflow-hidden rounded-b-[2rem] sm:mx-0 sm:mt-4 sm:rounded-3xl">
        <RoomBanner room={room} className="h-60 rounded-none" />
        {/* 讓文字讀得清楚的漸層 */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink-900/25 via-transparent to-ink-900/70" aria-hidden />

        <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-4 pt-4">
          <Link
            href="/rooms"
            aria-label="回到我的房間"
            className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-700 shadow-[var(--shadow-card)] transition-transform active:scale-95"
          >
            <ChevronLeft size={22} />
          </Link>
          <PrototypeBadge />
          <div className="flex-1" />
          <NotificationBell roomId={room.id} />
          {canInvite && <CircleButton icon={UserPlus} label="邀請夥伴" onClick={() => setInviteOpen(true)} />}
          <CircleButton icon={Settings} label="房間設定" href={`/r/${room.id}/settings`} />
        </div>

        <div className="absolute inset-x-0 bottom-0 px-5 pb-4">
          <h1 className="line-clamp-2 text-[28px] font-bold leading-tight text-white drop-shadow">{room.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={cn("tabular inline-flex h-10 items-center gap-1.5 rounded-full pr-4 pl-3 shadow-[var(--shadow-float)]", cd.cls)}
              role="img"
              aria-label={cd.label}
            >
              <cd.Icon size={20} strokeWidth={2.4} aria-hidden />
              {showLeftPrefix && <span className="text-[14px] font-semibold">還剩</span>}
              {cd.big && <span className="text-[22px] leading-none font-extrabold">{cd.big}</span>}
              <span className="text-[14px] font-semibold">{cd.text}</span>
            </span>
            {badge}
            {room.endsOnGoal && room.status === "active" && (
              <Pill icon={Flag} tone="leaf" className="h-8 px-3">
                達標就抵達
              </Pill>
            )}
          </div>
        </div>
      </header>
      <InviteSheet room={room} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </>
  );
}
