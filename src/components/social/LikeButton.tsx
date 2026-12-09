"use client";

import { Heart } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { likedByMe, likesOf } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostKind } from "@/lib/types";
import { haptics } from "@/lib/haptics";

/** 愛心：點一下按讚／取消；按下時心形彈一下 */
export function LikeButton({ roomId, kind, targetId, className }: { roomId: ID; kind: PostKind; targetId: ID; className?: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const liked = likedByMe(state, kind, targetId);
  const count = likesOf(state, kind, targetId).length;

  const toggle = () => {
    const r = actions.toggleLike(roomId, kind, targetId);
    if (!r.ok) toast(r.error, "error");
    else haptics.light();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? `收回愛心（${count}）` : `按愛心（${count}）`}
      className={cn(
        "-ml-2 inline-flex h-10 min-w-10 items-center gap-1 rounded-full px-2 transition-transform active:scale-90",
        liked ? "text-coral-400" : "text-ink-700",
        className,
      )}
    >
      {/* key 切換讓圖示重新掛載，播放 check-pop 彈跳 */}
      <Heart key={liked ? "on" : "off"} size={21} strokeWidth={2} className={cn(liked && "check-pop fill-coral-400")} aria-hidden />
      {count > 0 && <span className="tabular text-[13px] font-medium">{count}</span>}
    </button>
  );
}
