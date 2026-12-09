"use client";

import { Moon } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";
import { haptics } from "@/lib/haptics";
import { encourageText } from "@/components/encourage/Encourage";

/** D-6 今天是休息日：AppBar 右側的圓形切換鈕（開啟時 sun 色） */
export function useResting(roomId: string): boolean {
  const { state } = usePrototype();
  const member = state.members.find((m) => m.roomId === roomId && m.userId === state.currentUserId);
  return member?.restDates.includes(todayKey()) ?? false;
}

export function RestDayToggle({ roomId }: { roomId: string }) {
  const { actions, state } = usePrototype();
  const toast = useToast();
  const resting = useResting(roomId);

  const toggle = () => {
    const r = actions.setRestToday(roomId, !resting);
    if (!r.ok) toast(r.error, "error");
    else {
      haptics.light();
      toast(resting ? "已取消休息日，隨時可以出發" : (encourageText("rest", state.currentUserId ?? "") ?? "今天好好休息，明天再一起划"), "info");
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={resting}
      aria-label="今天是休息日"
      title={resting ? "休息中（點一下取消）" : "今天休息"}
      onClick={toggle}
      className={cn(
        "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-[var(--shadow-card)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500",
        resting ? "bg-sun-400 text-white" : "bg-white text-ink-700",
      )}
    >
      <Moon size={22} fill={resting ? "currentColor" : "none"} />
    </button>
  );
}
