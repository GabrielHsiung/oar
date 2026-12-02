"use client";

import { HandHeart } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { reactionsFor } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ActivityLog, ReactionType } from "@/lib/types";
import { REACTIONS } from "./labels";

/**
 * 一筆動態的鼓勵（C-2、PRD §9.2）：右側一顆 HandHeart 小按鈕，點開四個圖示（加油／很棒／繼續努力／愛心）。
 * 已送出的高亮；再按一次同一個會收回。自己的動態只顯示收到的數量。
 */
export function ReactionBar({ activity }: { activity: ActivityLog }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const mine = activity.userId === state.currentUserId;
  const all = reactionsFor(state, activity.id);

  const counts = REACTIONS.map((r) => ({
    ...r,
    count: all.filter((x) => x.reactionType === r.type).length,
    sent: all.some((x) => x.reactionType === r.type && x.senderId === state.currentUserId),
  }));
  const total = all.length;
  const sentAny = counts.some((c) => c.sent);

  const send = (type: ReactionType, wasSent: boolean) => {
    const res = actions.sendReaction({ roomId: activity.roomId, targetUserId: activity.userId, activityId: activity.id, type });
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    if (!wasSent) {
      const name = state.profiles.find((p) => p.id === activity.userId)?.displayName ?? "夥伴";
      toast(`已送出鼓勵給${name}`, "success");
      setOpen(false);
    }
  };

  if (mine) {
    if (total === 0) return null;
    return (
      <span className="inline-flex h-9 shrink-0 items-center gap-1 px-1 text-coral-400" aria-label={`收到 ${total} 個鼓勵`}>
        <HandHeart size={18} aria-hidden />
        <span className="tabular text-[13px] font-semibold">{total}</span>
      </span>
    );
  }

  return (
    <div className="relative shrink-0" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={total ? `送鼓勵（已有 ${total} 個）` : "送鼓勵"}
        className={cn(
          "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 transition-transform active:scale-95",
          sentAny ? "bg-coral-100 text-coral-700" : "bg-sand-100 text-ink-500",
        )}
      >
        <HandHeart size={18} aria-hidden />
        {total > 0 && <span className="tabular text-[13px] font-semibold">{total}</span>}
      </button>

      {open && (
        <>
          <button type="button" aria-label="收起" tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <div
            role="group"
            aria-label="選一個鼓勵"
            className="absolute top-full right-0 z-20 mt-1.5 flex gap-1 rounded-full bg-white p-1.5 shadow-[var(--shadow-float)]"
          >
            {counts.map(({ type, label, Icon, count, sent }) => (
              <button
                key={type}
                type="button"
                onClick={() => send(type, sent)}
                aria-pressed={sent}
                aria-label={count ? `${label}（${count}）` : label}
                title={label}
                className={cn(
                  "relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90",
                  sent ? "bg-coral-100 text-coral-700" : "text-ink-700 hover:bg-sand-100",
                )}
              >
                <Icon size={22} className={cn(sent && type === "heart" && "fill-current")} aria-hidden />
                {count > 0 && (
                  <span className="tabular absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-coral-400 px-1 text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
