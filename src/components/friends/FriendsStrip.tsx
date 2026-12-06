"use client";

import { useEffect, useState } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { sessionElapsedSeconds } from "@/lib/selectors";
import type { ID } from "@/lib/types";
import { StoryViewer } from "./StoryViewer";
import { type Friend, useFriends } from "./useFriends";
import "./friends.css";

/** 「剛拍了」的門檻 */
const JUST_NOW_MS = 15 * 60_000;

/** 每 n 毫秒更新一次的現在時間 */
export function useTick(ms: number, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms, active]);
  return now;
}

/** 打開某人：有內容就接著看其他有內容的人（像限時動態），沒有內容就只看他 */
function queueFrom(friends: Friend[], i: number): { queue: ID[]; index: number } {
  const has = (f: Friend) => !!f.session || f.stories.length > 0;
  if (!has(friends[i])) return { queue: [friends[i].userId], index: 0 };
  const list = friends.filter(has);
  return { queue: list.map((f) => f.userId), index: list.indexOf(friends[i]) };
}

function statusLabel(f: Friend, now: number): string {
  if (f.session) return f.session.status === "running" ? "計時中" : "暫停中";
  if (!f.latestAt) return "還沒拍";
  if (now - Date.parse(f.latestAt) < JUST_NOW_MS) return "剛拍了";
  return formatRelative(f.latestAt, new Date(now));
}

/**
 * 朋友現在：像限時動態的一排頭像。
 * 漸層圈＝有還沒看的照片；⏱＝正在計時；灰圈＝都看過了。點一下打開全螢幕檢視。
 */
export function FriendsStrip({ className }: { className?: string }) {
  const { friends } = useFriends();
  const anyRunning = friends.some((f) => f.session?.status === "running");
  const now = useTick(anyRunning ? 15_000 : 60_000);
  const [open, setOpen] = useState<{ queue: ID[]; index: number } | null>(null);

  if (!friends.length) return null;

  return (
    <>
      <section className={cn("-mx-4", className)} aria-label="朋友現在在做什麼">
        <ul className="flex gap-2 overflow-x-auto px-3 pt-1 pb-1 [scrollbar-width:none]">
          {friends.map((f, i) => (
            <li key={f.userId} className="shrink-0">
              <FriendBubble friend={f} now={now} onOpen={() => setOpen(queueFrom(friends, i))} />
            </li>
          ))}
        </ul>
      </section>
      {open && <StoryViewer queue={open.queue} startIndex={open.index} onClose={() => setOpen(null)} />}
    </>
  );
}

function FriendBubble({ friend: f, now, onOpen }: { friend: Friend; now: number; onOpen: () => void }) {
  const name = f.profile?.displayName ?? "夥伴";
  const unseen = f.unseen > 0;
  const running = f.session?.status === "running";
  const mins = f.session ? Math.floor(sessionElapsedSeconds(f.session, new Date(now)) / 60) : 0;
  const status = statusLabel(f, now);
  const label = [
    name,
    f.session ? `${status} ${f.sessionTask?.title ?? ""} ${mins} 分鐘` : status,
    unseen ? `${f.unseen} 張新照片` : "",
  ]
    .filter(Boolean)
    .join("，");

  return (
    <button type="button" onClick={onOpen} aria-label={label} className="friends-press flex w-[68px] flex-col items-center gap-1">
      <span className="relative block h-[60px] w-[60px]">
        {/* 外圈 */}
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-full",
            unseen ? "bg-snap friends-ring-spin" : f.session ? "bg-sun-400" : "bg-ink-300/60",
          )}
        />
        <span className={cn("absolute rounded-full bg-mist", unseen || f.session ? "inset-[3px]" : "inset-[2px]")} aria-hidden />
        <ProfileAvatar profile={f.profile} size="lg" className="absolute inset-[5px] [&>span]:h-[50px] [&>span]:w-[50px] [&>span]:text-[18px]" />
        {f.session && (
          <span
            aria-hidden
            className={cn(
              "tabular absolute -bottom-1 left-1/2 flex h-[18px] -translate-x-1/2 items-center gap-0.5 rounded-full px-1.5 text-[10px] leading-none font-bold whitespace-nowrap ring-2 ring-mist",
              running ? "friends-pulse bg-coral-400 text-white" : "bg-ink-300 text-ink-900",
            )}
          >
            ⏱ {mins}
          </span>
        )}
      </span>
      <span className={cn("mt-0.5 w-full truncate text-center text-[12px] leading-tight", unseen ? "font-semibold text-ink-900" : "text-ink-700")}>
        {name}
      </span>
      <span
        className={cn(
          "-mt-1 w-full truncate text-center text-[10px] leading-tight",
          f.session ? "font-semibold text-coral-700" : unseen ? "text-pink-600" : "text-ink-500",
        )}
        aria-hidden
      >
        {status}
      </span>
    </button>
  );
}
