"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { bestStreak, getRoom } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import { usePrototype } from "@/lib/store/prototype-store";
import { Flame } from "./Flame";
import { StreakSheet } from "./StreakSheet";

/** 我的旅程頂部：所有進行中房間裡最長的連續天數（點開看規則與最近 7 天） */
export function BestStreakCard() {
  const { state } = usePrototype();
  const [open, setOpen] = useState(false);
  const best = bestStreak(state);
  const room = best.roomId ? getRoom(state, best.roomId) : undefined;
  const lit = !!room && todayCounted(state, room.id);
  const hasActive = state.rooms.some(
    (r) => r.status === "active" && state.members.some((m) => m.roomId === r.id && m.userId === state.currentUserId),
  );
  if (!hasActive) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => room && setOpen(true)}
        disabled={!room}
        className={cn(
          "anim-in flex w-full items-center gap-3.5 rounded-3xl p-4 text-left shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] disabled:active:scale-100",
          lit ? "bg-coral-100" : "bg-white",
        )}
      >
        <span className={cn("inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.4rem]", lit ? "bg-white" : "bg-sand-100")}>
          <Flame lit={lit} size={42} />
        </span>
        <span className="min-w-0 flex-1">
          {room ? (
            <>
              <span className="block text-[13px] font-medium text-ink-500">最長連續</span>
              <span className="tabular block text-[24px] leading-tight font-extrabold text-ink-900">
                {best.days} 天<span className="text-[15px] font-semibold text-ink-700"> · {room.name}</span>
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-ink-500">{lit ? "今天也點亮了，繼續保持" : "今天完成一個任務，火就會亮"}</span>
            </>
          ) : (
            <>
              <span className="block text-[17px] font-bold text-ink-900">點燃你的第一天</span>
              <span className="mt-0.5 block text-[13px] text-ink-500">在任何房間完成一個今天該做的任務</span>
            </>
          )}
        </span>
        {room && <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />}
      </button>
      <StreakSheet roomId={room?.id ?? null} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
