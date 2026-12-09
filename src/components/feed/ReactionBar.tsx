"use client";

import { MessageCircle, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ReactorsSheet } from "@/components/social/ReactorsSheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { commentsOf, reactionsOf } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostKind } from "@/lib/types";
import { haptics } from "@/lib/haptics";

export const QUICK_EMOJIS = ["❤️", "🔥", "👏", "🙏", "😂"];

const MORE_EMOJIS = [
  "😍", "🥹", "🥰", "😮", "🤩", "😎", "🤗", "😭",
  "💪", "🙌", "👍", "✨", "🌱", "🌈", "☀️", "🌙",
  "🎉", "💯", "⭐", "💙", "💚", "🫶", "☕", "📖",
];

/** 照片下方的表情回應：已有的回應泡泡＋快速表情列＋回覆 */
export function ReactionBar({
  roomId,
  kind,
  targetId,
  onReply,
}: {
  roomId: ID;
  kind: PostKind;
  targetId: ID;
  onReply: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const reactions = reactionsOf(state, kind, targetId);
  const myEmoji = reactions.find((r) => r.mine)?.emoji ?? null;
  const replies = commentsOf(state, kind, targetId).length;
  const [moreOpen, setMoreOpen] = useState(false);
  const [who, setWho] = useState<{ open: boolean; focus: string | null }>({ open: false, focus: null });
  const moreRef = useRef<HTMLDivElement>(null);

  // 點表情面板外面就收起來
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [moreOpen]);

  const react = (emoji: string) => {
    const r = actions.react(roomId, kind, targetId, emoji);
    if (!r.ok) toast(r.error, "error");
    else haptics.light();
  };

  const customMine = myEmoji && !QUICK_EMOJIS.includes(myEmoji) ? myEmoji : null;

  return (
    <div className="space-y-2.5">
      {reactions.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="大家的回應">
          {reactions.map((r) => (
            <li
              key={r.emoji}
              className={cn(
                "inline-flex h-9 items-center overflow-hidden rounded-full transition-colors",
                r.mine ? "bg-coral-100 ring-1 ring-coral-400/50" : "bg-white ring-1 ring-line",
              )}
            >
              <button
                type="button"
                onClick={() => react(r.emoji)}
                aria-pressed={r.mine}
                aria-label={r.mine ? `收回 ${r.emoji}` : `也回應 ${r.emoji}`}
                className="flex h-full items-center pr-1 pl-2.5 text-[17px] leading-none active:scale-90"
              >
                <span key={r.mine ? "on" : "off"} className={cn(r.mine && "check-pop")}>
                  {r.emoji}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setWho({ open: true, focus: r.emoji })}
                aria-label={`看誰回應了 ${r.emoji}（${r.count}）`}
                className={cn(
                  "tabular flex h-full items-center pr-3 pl-1 text-[13px] font-semibold",
                  r.mine ? "text-coral-700" : "text-ink-700",
                )}
              >
                {r.count}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between gap-2">
        <div ref={moreRef} className="relative">
          <div className="flex items-center rounded-full bg-white p-1 shadow-card ring-1 ring-line/60" role="group" aria-label="回應這張照片">
            {QUICK_EMOJIS.map((e) => {
              const on = myEmoji === e;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => react(e)}
                  aria-pressed={on}
                  aria-label={on ? `收回 ${e}` : `回應 ${e}`}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full text-[21px] leading-none transition-transform active:scale-75",
                    on && "bg-coral-100",
                  )}
                >
                  <span key={on ? "on" : "off"} className={cn(on && "check-pop")}>
                    {e}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="更多表情"
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-75",
                (moreOpen || customMine) && "bg-sand-100",
                customMine && "bg-coral-100",
              )}
            >
              {customMine ? <span className="text-[21px] leading-none">{customMine}</span> : <Plus size={20} strokeWidth={2.4} aria-hidden />}
            </button>
          </div>

          {moreOpen && (
            <div
              role="dialog"
              aria-label="選一個表情"
              className="anim-in absolute bottom-full left-0 z-20 mb-2 grid w-max grid-cols-8 gap-0.5 rounded-3xl bg-white p-2 shadow-float ring-1 ring-line/60"
            >
              {MORE_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    react(e);
                    setMoreOpen(false);
                  }}
                  aria-label={`回應 ${e}`}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full text-[20px] leading-none active:scale-75",
                    myEmoji === e && "bg-coral-100",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onReply}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-ink-700 transition-transform active:scale-90"
          aria-label={replies ? `回覆（${replies} 則）` : "回覆"}
        >
          <MessageCircle size={20} strokeWidth={2.2} aria-hidden />
          回覆
          {replies > 0 && <span className="tabular text-ink-500">{replies}</span>}
        </button>
      </div>

      <ReactorsSheet
        open={who.open}
        onClose={() => setWho((w) => ({ ...w, open: false }))}
        kind={kind}
        targetId={targetId}
        focus={who.focus}
      />
    </div>
  );
}
