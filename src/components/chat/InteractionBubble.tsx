"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { ImageIcon, Quote } from "lucide-react";
import { formatClock } from "@/lib/dates";
import { usePhotoUrl } from "@/lib/photos";
import { getProfile } from "@/lib/selectors";
import type { PrototypeState } from "@/lib/types";
import type { Interaction } from "./interactions";

function Thumb({ refValue }: { refValue: string }) {
  const url = usePhotoUrl(refValue);
  return url ? (
    <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
  ) : (
    <span className="flex h-full w-full items-center justify-center bg-sand-200 text-ink-300">
      <ImageIcon size={16} aria-hidden />
    </span>
  );
}

/** 「小華、小明」「小華、小明 等 4 人」 */
function joinNames(names: string[]) {
  if (names.length <= 2) return names.join("、");
  return `${names.slice(0, 2).join("、")} 等 ${names.length} 人`;
}

/**
 * 聊天裡的照片互動小泡泡（置中、淡黃底、比一般訊息小）：
 * 「小華 對你的照片按了 🔥」「小明 回覆了小美的照片：好棒！」＋照片縮圖（沒有照片的心得用引號圖示、說「心得」）。
 * 點一下打開那則貼文。
 */
export function InteractionBubble({ item, state, onOpen }: { item: Interaction; state: PrototypeState; onOpen: () => void }) {
  const me = state.currentUserId;
  const nameOf = (id: string) => (id === me ? "你" : (getProfile(state, id)?.displayName ?? "成員"));
  const author = item.post.userId;
  const actor = item.type === "react" ? item.reactors[item.reactors.length - 1].userId : item.userId;
  const whose =
    author === me ? "你的" : item.type === "comment" && actor === author ? "自己的" : `${getProfile(state, author)?.displayName ?? "成員"}的`;

  const who = item.type === "react" ? joinNames(item.reactors.map((r) => nameOf(r.userId))) : nameOf(item.userId);
  const emojis = item.type === "react" ? [...new Set(item.reactors.map((r) => r.emoji))].join("") : "";
  const noun = item.post.photo ? "照片" : "心得";
  const text = item.type === "react" ? `${who} 對${whose}${noun}按了 ${emojis}` : `${who} 回覆了${whose}${noun}：${item.content}`;

  return (
    <li className="mt-2.5 flex justify-center">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${text}。${formatClock(item.createdAt)}，點一下看${noun}`}
        className="press flex max-w-[84%] items-center gap-2 rounded-[14px] bg-sun-100/60 py-1 pr-2.5 pl-1 text-left ring-1 ring-sun-400/30 focus-visible:outline-2 focus-visible:outline-sea-500"
      >
        <span className="relative shrink-0">
          <span className="block h-8 w-8 overflow-hidden rounded-[9px] ring-2 ring-white">
            {item.post.photo ? (
              <Thumb refValue={item.post.photo.photo} />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-white text-sun-700">
                <Quote size={14} aria-hidden />
              </span>
            )}
          </span>
          {item.type === "react" && (
            <span className="absolute -right-1.5 -bottom-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-0.5 text-[11px] leading-none shadow-[var(--shadow-press)]" aria-hidden>
              {item.reactors[item.reactors.length - 1].emoji}
            </span>
          )}
        </span>
        <span className="min-w-0 text-[12.5px] leading-snug text-ink-700" aria-hidden>
          {item.type === "react" ? (
            <>
              <b className="font-semibold text-ink-900">{who}</b> 對{whose}{noun}按了 <span className="text-[13px]">{emojis}</span>
            </>
          ) : (
            <span className="line-clamp-2 break-words" style={{ overflowWrap: "anywhere" }}>
              <b className="font-semibold text-ink-900">{who}</b> 回覆了{whose}{noun}：{item.content}
            </span>
          )}
        </span>
        <span className="tabular shrink-0 self-end text-[10px] text-ink-500" aria-hidden>
          {formatClock(item.createdAt)}
        </span>
      </button>
    </li>
  );
}
