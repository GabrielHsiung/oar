"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { CoverArt } from "@/components/art/CoverArt";
import { cn } from "@/lib/cn";
import { usePhotoUrl } from "@/lib/photos";
import type { Room } from "@/lib/types";

/** 圓形房間泡泡：封面照片或插畫 */
export function RoomCircle({ room, className }: { room: Pick<Room, "cover" | "coverPhoto">; className?: string }) {
  const url = usePhotoUrl(room.coverPhoto);
  return (
    <span className={cn("relative block overflow-hidden rounded-full bg-sea-50", className)}>
      {room.coverPhoto && url ? (
        <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <CoverArt cover={room.cover} className="h-full w-full rounded-none" />
      )}
    </span>
  );
}

export function RoomBubble({
  room,
  active,
  live,
  onClick,
}: {
  room: Room;
  active: boolean;
  /** 我正在這個房間計時 */
  live?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="snap-press flex w-[60px] shrink-0 flex-col items-center gap-1"
    >
      <span
        className={cn(
          "relative rounded-full p-[3px] transition-colors duration-200",
          active ? "bg-sun-400" : "bg-transparent",
        )}
      >
        <RoomCircle room={room} className="h-12 w-12 ring-2 ring-white" />
        {live && (
          <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-coral-400 text-[11px] ring-2 ring-white" aria-label="計時中">
            ⏱️
          </span>
        )}
      </span>
      <span className={cn("w-full truncate text-center text-[11px]", active ? "font-semibold text-ink-900" : "text-ink-500")}>{room.name}</span>
    </button>
  );
}
