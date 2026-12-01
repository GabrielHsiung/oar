"use client";

import { Heart, HandHeart } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { reactionsFor } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ActivityLog, ReactionType } from "@/lib/types";
import { REACTIONS } from "./labels";

function ReactionLabel({ type, label }: { type: ReactionType; label: string }) {
  if (type === "heart") return <Heart size={18} aria-label={label} className="fill-current" />;
  return <>{label}</>;
}

/**
 * 一筆動態下的鼓勵（C-2、PRD §9.2）：顯示已收到的反應，別人的動態可以點「送鼓勵」展開四個選項。
 * 再按一次同一個反應會收回。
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

  const received = counts.filter((c) => c.count > 0);
  if (mine && received.length === 0) return null;

  const chip = "inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[13px] transition-colors";

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {!open &&
        received.map((c) => (
          <button
            key={c.type}
            type="button"
            disabled={mine}
            onClick={() => send(c.type, c.sent)}
            aria-pressed={c.sent}
            className={cn(
              chip,
              c.sent ? "bg-coral-100 text-coral-400" : "bg-sand-100 text-ink-700",
              !mine && "hover:bg-sand-200",
              mine && "cursor-default",
            )}
          >
            <ReactionLabel type={c.type} label={c.label} />
            <span className="tabular">{c.count}</span>
          </button>
        ))}

      {!mine && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          className={cn(chip, "text-ink-500 hover:bg-sand-100 hover:text-ink-700")}
        >
          <HandHeart size={18} />
          送鼓勵
        </button>
      )}

      {!mine && open && (
        <div role="group" aria-label="選一個鼓勵" className="flex flex-wrap items-center gap-1.5">
          {counts.map((c) => (
            <button
              key={c.type}
              type="button"
              onClick={() => send(c.type, c.sent)}
              aria-pressed={c.sent}
              className={cn(
                chip,
                "ring-1",
                c.sent ? "bg-coral-100 text-coral-400 ring-coral-100" : "bg-white text-ink-700 ring-line hover:bg-sand-100",
              )}
            >
              <ReactionLabel type={c.type} label={c.label} />
              {c.count > 0 && <span className="tabular">{c.count}</span>}
            </button>
          ))}
          <button type="button" onClick={() => setOpen(false)} className={cn(chip, "text-ink-500 hover:text-ink-700")}>
            收起
          </button>
        </div>
      )}
    </div>
  );
}
