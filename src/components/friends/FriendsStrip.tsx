"use client";

import { useEffect, useRef, useState } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { sessionElapsedSeconds } from "@/lib/selectors";
import type { ID } from "@/lib/types";
import { StoryViewer } from "./StoryViewer";
import { usePoke } from "./usePoke";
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
  const poke = usePoke();

  if (!friends.length) return null;

  return (
    <>
      <section className={cn("-mx-4", className)} aria-label="朋友現在在做什麼">
        <ul className="flex gap-2 overflow-x-auto px-3 pt-1 pb-1 [scrollbar-width:none]">
          {friends.map((f, i) => (
            <li key={f.userId} className="shrink-0">
              <FriendBubble friend={f} now={now} onOpen={() => setOpen(queueFrom(friends, i))} onPoke={() => poke(f)} />
            </li>
          ))}
        </ul>
      </section>
      {open && <StoryViewer queue={open.queue} startIndex={open.index} onClose={() => setOpen(null)} />}
    </>
  );
}

/** 長按多久算「敲一下」 */
const HOLD_MS = 450;

function FriendBubble({ friend: f, now, onOpen, onPoke }: { friend: Friend; now: number; onOpen: () => void; onPoke: () => boolean }) {
  const [holding, setHolding] = useState(false);
  const [poked, setPoked] = useState(0);
  const hold = useRef<{ x: number; y: number; timer: number } | null>(null);
  const fired = useRef(false);
  const cancelHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
    setHolding(false);
  };
  useEffect(() => () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
  }, []);

  const name = f.profile?.displayName ?? "夥伴";
  const unseen = f.unseen > 0;
  const running = f.session?.status === "running";
  const mins = f.session ? Math.floor(sessionElapsedSeconds(f.session, new Date(now)) / 60) : 0;
  const status = statusLabel(f, now);
  const label = [
    name,
    f.session ? `${status} ${f.sessionTask?.title ?? ""} ${mins} 分鐘` : status,
    unseen ? `${f.unseen} 張新照片` : "",
    "長按可以敲一下",
  ]
    .filter(Boolean)
    .join("，");

  return (
    <button
      type="button"
      onClick={() => {
        // 長按已經敲過了，放開時不要再打開動態
        if (fired.current) {
          fired.current = false;
          return;
        }
        onOpen();
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        fired.current = false;
        const timer = window.setTimeout(() => {
          hold.current = null;
          setHolding(false);
          fired.current = true;
          if (onPoke()) setPoked((n) => n + 1);
        }, HOLD_MS);
        hold.current = { x: e.clientX, y: e.clientY, timer };
        setHolding(true);
      }}
      onPointerMove={(e) => {
        const h = hold.current;
        if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) cancelHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        // 鍵盤：按 P 敲一下
        if (e.key === "p" || e.key === "P") {
          e.preventDefault();
          if (onPoke()) setPoked((n) => n + 1);
        }
      }}
      aria-label={label}
      className="friends-press flex w-[68px] flex-col items-center gap-1 select-none [-webkit-touch-callout:none]"
    >
      <span key={poked} className={cn("relative block h-[60px] w-[60px]", holding && "friends-holding", poked > 0 && "friends-shake")}>
        {poked > 0 && (
          <span aria-hidden className="friends-poke-pop pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-[26px]">
            👋
          </span>
        )}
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
