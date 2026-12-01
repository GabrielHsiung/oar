"use client";

import { Moon } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";

/** D-6 今天是休息日 */
export function RestDayToggle({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const member = state.members.find((m) => m.roomId === roomId && m.userId === state.currentUserId);
  const resting = member?.restDates.includes(todayKey()) ?? false;

  const toggle = () => {
    const r = actions.setRestToday(roomId, !resting);
    if (!r.ok) toast(r.error, "error");
    else toast(resting ? "已取消休息日，隨時可以出發" : "今天好好休息，明天再一起划", "info");
  };

  return (
    <section className="flex items-start gap-3 py-5">
      <Moon size={20} className="mt-0.5 shrink-0 text-ink-500" aria-hidden />
      <div className="min-w-0 flex-1">
        <p id="rest-label" className="text-[15px] font-medium text-ink-900">
          今天是休息日
        </p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">
          休息也沒關係。大家會看到你在休息，不會被當成落後。
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={resting}
        aria-labelledby="rest-label"
        onClick={toggle}
        className={cn(
          "relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500",
          resting ? "bg-sea-500" : "bg-sand-300",
        )}
      >
        <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow-sm", resting ? "translate-x-6" : "translate-x-1")} />
      </button>
    </section>
  );
}
