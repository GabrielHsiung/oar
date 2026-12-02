"use client";

import { CalendarDays, Check, Clock, Crown, RotateCcw, Users, X } from "lucide-react";
import { CoverArt } from "@/components/art";
import { Pill } from "@/components/ui/App";
import type { PublicRoom } from "@/lib/types";
import { GOAL_TYPE_ICON, countdownText, exploreStatus, type ExploreStatus } from "./meta";

/** 狀態膠囊：已加入／申請中／未通過（可再申請）／已滿員 */
export function StatusPill({ status, className }: { status: ExploreStatus; className?: string }) {
  if (status === "member")
    return (
      <Pill icon={Check} tone="leaf" className={className}>
        已加入
      </Pill>
    );
  if (status === "pending")
    return (
      <Pill icon={Clock} tone="sun" className={className}>
        申請中
      </Pill>
    );
  if (status === "rejected")
    return (
      <Pill icon={RotateCcw} tone="coral" className={className}>
        未通過（可再申請）
      </Pill>
    );
  if (status === "full")
    return (
      <Pill icon={X} tone="sand" className={className}>
        已滿員
      </Pill>
    );
  return null;
}

/** 探索頁的一張公開房間卡：封面、名稱、說明、使命、人數、房主、期間 */
export function PublicRoomCard({ room, onOpen, i }: { room: PublicRoom; onOpen: () => void; i?: number }) {
  const status = exploreStatus(room);
  const GoalIcon = GOAL_TYPE_ICON[room.goalType];
  return (
    <li className="anim-in" style={i === undefined ? undefined : ({ "--i": i } as React.CSSProperties)}>
      <button
        type="button"
        onClick={onOpen}
        className="press block w-full overflow-hidden rounded-3xl bg-white text-left shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-sea-500"
        aria-label={`${room.name}，查看詳情`}
      >
        <div className="relative">
          <CoverArt cover={room.cover} className="h-28 w-full rounded-none" />
          <span className="absolute top-3 left-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/90 text-sea-600 shadow-sm" aria-hidden>
            <GoalIcon size={18} />
          </span>
          <StatusPill status={status} className="absolute top-3 right-3 shadow-sm" />
        </div>
        <div className="p-4 pt-3">
          <p className="truncate text-[17px] font-bold text-ink-900">{room.name}</p>
          {room.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-500">{room.description}</p>}
          {room.mission && (
            <p className="mt-2.5 line-clamp-2 rounded-2xl bg-sea-50 px-3 py-2 text-[14px] leading-snug text-sea-700">{room.mission}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Pill icon={Users} tone={status === "full" ? "sand" : "sea"} className="tabular">
              {room.memberCount}/{room.memberLimit} 人
            </Pill>
            <Pill icon={CalendarDays} tone="sand" className="tabular">
              {countdownText(room)}
            </Pill>
            {room.ownerName && (
              <span className="ml-auto inline-flex min-w-0 items-center gap-1 text-[12px] text-ink-500">
                <Crown size={13} className="shrink-0 text-sun-700" aria-hidden />
                <span className="truncate">{room.ownerName}</span>
              </span>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

/** 載入中的骨架卡 */
export function PublicRoomSkeleton() {
  return (
    <li className="overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-card)]" aria-hidden>
      <div className="h-28 animate-pulse bg-sand-100" />
      <div className="space-y-2.5 p-4">
        <div className="h-5 w-2/3 animate-pulse rounded-full bg-sand-100" />
        <div className="h-3.5 w-full animate-pulse rounded-full bg-sand-100" />
        <div className="h-10 w-full animate-pulse rounded-2xl bg-sand-100" />
        <div className="flex gap-2">
          <div className="h-6 w-20 animate-pulse rounded-full bg-sand-100" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-sand-100" />
        </div>
      </div>
    </li>
  );
}
