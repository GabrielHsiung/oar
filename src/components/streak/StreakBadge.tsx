"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { roomStreak } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID } from "@/lib/types";
import { Flame } from "./Flame";
import { StreakSheet } from "./StreakSheet";

/** 火焰＋數字（不可點）：用在列表與看板 */
export function StreakChip({ days, lit, className }: { days: number; lit: boolean; className?: string }) {
  return (
    <span
      className={cn("tabular inline-flex items-center gap-0.5 text-[13px] font-bold", lit ? "text-coral-700" : "text-ink-500", className)}
      role="img"
      aria-label={`連續 ${days} 天${lit ? "，今天已完成" : ""}`}
    >
      <Flame lit={lit} size={16} />
      {days}
    </span>
  );
}

/**
 * 房間首頁頂部的「🔥 連續 n 天」膠囊，點了打開規則說明。
 * 疊在封面圖上，所以是白底。
 */
export function StreakButton({ roomId, className }: { roomId: ID; className?: string }) {
  const { state } = usePrototype();
  const [open, setOpen] = useState(false);
  const days = roomStreak(state, roomId);
  const lit = todayCounted(state, roomId);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`連續 ${days} 天${lit ? "，今天已完成" : "，今天還沒完成"}。看規則`}
        className={cn(
          "tabular inline-flex h-10 items-center gap-1 rounded-full bg-white pr-4 pl-2.5 text-ink-900 shadow-[var(--shadow-float)] transition-transform active:scale-95",
          className,
        )}
      >
        <Flame lit={lit} size={24} />
        <span className="text-[14px] font-semibold">連續</span>
        <span className={cn("text-[20px] leading-none font-extrabold", lit ? "text-coral-700" : "text-ink-700")}>{days}</span>
        <span className="text-[14px] font-semibold">天</span>
      </button>
      <StreakSheet roomId={roomId} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
