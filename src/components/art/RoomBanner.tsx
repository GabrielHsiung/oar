"use client";

import { ThemeArt } from "@/components/themes/ThemeArt";
import { isThemeId } from "@/components/themes/themes";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/cn";
import type { Room } from "@/lib/types";
import { CoverArt } from "./CoverArt";

/**
 * 房間橫幅：有上傳封面照片就用照片，否則用插畫；有特別主題（Plus）時用主題插畫。
 * animated：主題的輕微動態（房間首頁的大橫幅才開）。底部有淡淡的漸層，疊字也看得清楚。
 */
export function RoomBanner({
  room,
  className,
  animated = false,
}: {
  room: Pick<Room, "cover" | "coverPhoto" | "name" | "theme">;
  className?: string;
  animated?: boolean;
}) {
  const theme = isThemeId(room.theme) ? room.theme : null;
  return (
    <div className={cn("relative w-full overflow-hidden rounded-3xl bg-sea-50", className)}>
      {room.coverPhoto ? (
        <Photo refValue={room.coverPhoto} alt={room.name} zoomable={false} className="h-full w-full rounded-none" />
      ) : theme ? (
        <ThemeArt theme={theme} animated={animated} className="h-full w-full" />
      ) : (
        <CoverArt cover={room.cover} className="h-full w-full rounded-none" />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-900/15 to-transparent" />
    </div>
  );
}
