"use client";

import { AtSign } from "lucide-react";
import { useEffect, useRef } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import type { Profile } from "@/lib/types";

export const MENTION_MENU_ID = "chat-mention-menu";
export const mentionOptionId = (userId: string) => `chat-mention-${userId}`;

/** 輸入 @ 時浮在輸入列上方的成員選單（頭像＋名字）；鍵盤上下選、點選插入 */
export function MentionMenu({
  people,
  active,
  onPick,
  onHover,
}: {
  people: Profile[];
  active: number;
  onPick: (p: Profile) => void;
  onHover: (index: number) => void;
}) {
  const list = useRef<HTMLUListElement>(null);

  // 鍵盤移動時讓選到的那列保持在可見範圍
  useEffect(() => {
    const el = list.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div className="absolute inset-x-0 bottom-full z-30 px-3 pb-2">
      <div className="mx-auto max-w-lg overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-float)] ring-1 ring-line/60">
        <div className="flex items-center gap-1.5 px-4 pt-2.5 pb-1 text-[12px] font-semibold text-ink-500">
          <AtSign size={14} strokeWidth={2.4} aria-hidden />
          提到夥伴
        </div>
        <ul ref={list} id={MENTION_MENU_ID} role="listbox" aria-label="提到夥伴" className="max-h-[248px] overflow-y-auto px-1.5 pb-1.5">
          {people.map((p, i) => (
            <li
              key={p.id}
              id={mentionOptionId(p.id)}
              role="option"
              aria-selected={i === active}
              // 不搶走輸入框焦點（手機鍵盤不會收起）
              onPointerDown={(e) => e.preventDefault()}
              onPointerEnter={() => onHover(i)}
              onClick={() => onPick(p)}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 transition-colors active:scale-[0.99]",
                i === active ? "bg-sea-50" : "bg-white",
              )}
            >
              <ProfileAvatar profile={p} size="md" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink-900">{p.displayName}</span>
              {i === active && <AtSign size={16} className="shrink-0 text-sea-500" aria-hidden />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
