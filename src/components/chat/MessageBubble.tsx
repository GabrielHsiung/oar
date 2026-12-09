"use client";

import { useRef } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/dates";
import type { ChatMessage, Profile } from "@/lib/types";
import { splitMentions } from "./mentions";
import { haptics } from "@/lib/haptics";

const LONG_PRESS_MS = 450;

/**
 * 一則訊息。別人的靠左（頭像＋名字＋白泡泡），自己的靠右（sea 底白字）。
 * 自己的訊息：點文字泡泡或長按整則 → onRecall（開啟收回確認）。
 * 別人的頭像：長按 → onMention（在輸入框插入 @他）。
 * 內容裡的 `@成員名稱` 顯示成膠囊：提到自己用 sun 底，其他人用 sea 淺色。
 */
export function MessageBubble({
  message,
  mine,
  sender,
  first,
  last,
  onRecall,
  people,
  meId,
  onMention,
}: {
  message: ChatMessage;
  mine: boolean;
  sender: Profile | undefined;
  first: boolean;
  last: boolean;
  onRecall: (m: ChatMessage) => void;
  /** 房間成員（比對 @名字） */
  people: Profile[];
  meId: string;
  onMention?: (p: Profile) => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressed = useRef(false);
  const swallowClick = useRef(false);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // 長按：時間到先記下，放開手指時才開啟（避免放開的點擊落到彈出面板上）
  const pressHandlers = mine
    ? {
        onPointerDown: () => {
          pressed.current = false;
          clear();
          timer.current = setTimeout(() => {
            pressed.current = true;
            haptics.medium();
          }, LONG_PRESS_MS);
        },
        onPointerUp: () => {
          clear();
          if (pressed.current) {
            pressed.current = false;
            swallowClick.current = true;
            onRecall(message);
          }
        },
        onPointerLeave: clear,
        onPointerCancel: clear,
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        onClickCapture: (e: React.MouseEvent) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          e.stopPropagation();
          e.preventDefault();
        },
      }
    : {};

  const time = last && <span className="tabular shrink-0 self-end pb-0.5 text-[10px] text-ink-500">{formatClock(message.createdAt)}</span>;

  return (
    <li className={cn("flex items-start gap-2", mine ? "justify-end" : "justify-start", first ? "mt-3" : "mt-1")}>
      {!mine && (
        <span className="w-8 shrink-0">
          {first &&
            (sender && onMention ? (
              <MentionAvatar profile={sender} onMention={onMention} />
            ) : (
              <ProfileAvatar profile={sender} size="sm" className="mt-0.5" />
            ))}
        </span>
      )}
      <div className={cn("flex min-w-0 max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
        {!mine && first && (
          <span className="mb-1 max-w-full truncate px-1 text-[12px] font-medium text-ink-500">
            {sender?.displayName ?? "已離開的夥伴"}
          </span>
        )}
        <div
          {...pressHandlers}
          className={cn("flex flex-col gap-1 select-none [-webkit-touch-callout:none]", mine ? "items-end" : "items-start")}
        >
          {message.photo && (
            <div className={cn("flex items-end gap-1.5", mine && "flex-row-reverse")}>
              <Photo refValue={message.photo} alt="聊天照片" className="h-52 w-52 max-w-[60vw] shadow-[var(--shadow-card)]" />
              {!message.content && time}
            </div>
          )}
          {message.content && (
            <div className={cn("flex items-end gap-1.5", mine && "flex-row-reverse")}>
              {mine ? (
                <button
                  type="button"
                  onClick={() => onRecall(message)}
                  aria-label="訊息選項"
                  className={cn(
                    "rounded-[20px] bg-sea-500 px-3.5 py-2 text-left text-[15px] leading-snug break-words whitespace-pre-wrap text-white transition-transform active:scale-[0.98]",
                    first && "rounded-tr-md",
                  )}
                  style={{ overflowWrap: "anywhere" }}
                >
                  <Content text={message.content} people={people} meId={meId} mine />
                </button>
              ) : (
                <p
                  className={cn(
                    "rounded-[20px] bg-white px-3.5 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap text-ink-900 shadow-[var(--shadow-card)] select-text",
                    first && "rounded-tl-md",
                  )}
                  style={{ overflowWrap: "anywhere" }}
                >
                  <Content text={message.content} people={people} meId={meId} />
                </p>
              )}
              {time}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** 訊息文字：把 @成員 換成膠囊 */
function Content({ text, people, meId, mine = false }: { text: string; people: Profile[]; meId: string; mine?: boolean }) {
  return (
    <>
      {splitMentions(text, people).map((part, i) =>
        part.kind === "text" ? (
          <span key={i}>{part.text}</span>
        ) : (
          <span
            key={i}
            className={cn(
              "mx-px inline-block rounded-full px-1.5 align-baseline font-semibold leading-snug",
              part.userId === meId
                ? "bg-sun-100 text-sun-700 ring-1 ring-sun-400"
                : mine
                  ? "bg-sea-100 text-sea-700"
                  : "bg-sea-50 text-sea-700 ring-1 ring-sea-100",
            )}
          >
            {part.text}
          </span>
        ),
      )}
    </>
  );
}

/** 別人的頭像：長按插入 @他（短按不做事） */
function MentionAvatar({ profile, onMention }: { profile: Profile; onMention: (p: Profile) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      aria-label={`提到 ${profile.displayName}`}
      title={`長按提到 ${profile.displayName}`}
      onPointerDown={() => {
        clear();
        timer.current = setTimeout(() => {
          timer.current = null;
          onMention(profile);
        }, LONG_PRESS_MS);
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => e.preventDefault()}
      // 鍵盤使用者：Enter／空白鍵直接插入
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onMention(profile);
        }
      }}
      className="-mt-1.5 -ml-2 flex h-12 w-12 items-start justify-center pt-2 transition-transform select-none [-webkit-touch-callout:none] active:scale-95"
    >
      <ProfileAvatar profile={profile} size="sm" />
    </button>
  );
}
