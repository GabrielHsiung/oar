"use client";

/* eslint-disable @next/next/no-img-element -- 照片是簽名網址／data URL，不適合 next/image */
import { Ellipsis, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, formatRelative } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { usePhotoUrl } from "@/lib/photos";
import { type FeedPost, getRoom, reactionsOf, sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID } from "@/lib/types";
import { usePoke } from "./usePoke";
import { type Friend, markSeen, readSeen, useFriends } from "./useFriends";
import "./friends.css";
import { haptics } from "@/lib/haptics";
import { PhotoFrame } from "@/components/frames/PhotoFrame";
import { SafetySheet } from "@/components/safety/SafetySheet";
import { frameOf } from "@/lib/frames";

const STORY_MS = 5000;
const TAP_MS = 250;
const CLOSE_DRAG_PX = 90;
const REACTIONS = ["❤️", "🔥", "👏", "🙏", "😂"];
const NUDGE_TEXT = "加油！";

type Card = { type: "live" } | { type: "post"; post: FeedPost } | { type: "empty" };

function cardsOf(f: Friend | undefined): Card[] {
  if (!f) return [{ type: "empty" }];
  const cards: Card[] = [];
  if (f.session) cards.push({ type: "live" });
  for (const post of f.stories) cards.push({ type: "post", post });
  return cards.length ? cards : [{ type: "empty" }];
}

/** 進到某人的動態時從哪一張開始：計時中先看現場，否則從第一張沒看過的開始 */
function startCard(f: Friend | undefined): number {
  if (!f || f.session) return 0;
  const seen = readSeen(f.userId);
  const i = f.stories.findIndex((p) => Date.parse(p.createdAt) > seen);
  return i < 0 ? 0 : i;
}

/** mm:ss，超過一小時 h:mm:ss */
function formatElapsed(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (v: number) => String(v).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/**
 * 全螢幕限時動態：上方進度條、點左右切換、按住暫停、往下滑或 ✕ 關閉、5 秒自動下一張。
 * queue 是打開時的朋友順序（之後不跟著重排）。
 */
export function StoryViewer({ queue, startIndex, onClose }: { queue: ID[]; startIndex: number; onClose: () => void }) {
  const { friends } = useFriends();
  const find = useCallback((i: number) => friends.find((f) => f.userId === queue[i]), [friends, queue]);

  const [pos, setPos] = useState(() => ({ person: startIndex, card: startCard(find(startIndex)) }));
  const friend = find(pos.person);
  const cards = cardsOf(friend);
  const cardIdx = Math.min(pos.card, cards.length - 1);
  const card = cards[cardIdx];

  const [focused, setFocused] = useState(false);
  // 「⋯」檢舉／封鎖面板開著時暫停
  const [safety, setSafety] = useState(false);
  const holdRef = useRef(false);
  const pausedRef = useRef(false);
  pausedRef.current = focused || safety;
  const elapsedRef = useRef(0);
  const barRef = useRef<HTMLSpanElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const goNext = useCallback(() => {
    setPos((p) => {
      const len = cardsOf(find(p.person)).length;
      if (p.card < len - 1) return { ...p, card: p.card + 1 };
      if (p.person < queue.length - 1) return { person: p.person + 1, card: startCard(find(p.person + 1)) };
      queueMicrotask(onClose);
      return p;
    });
  }, [find, queue.length, onClose]);

  const goPrev = useCallback(() => {
    setPos((p) => {
      if (p.card > 0) return { ...p, card: p.card - 1 };
      if (p.person > 0) return { person: p.person - 1, card: 0 };
      elapsedRef.current = 0;
      return { ...p };
    });
  }, []);

  // 看到就記成已看
  const postKey = card.type === "post" ? card.post.createdAt : null;
  const userId = friend?.userId;
  useEffect(() => {
    if (userId && postKey) markSeen(userId, postKey);
  }, [userId, postKey]);

  // 自動前進（按住、打字時暫停）
  const nextRef = useRef(goNext);
  useEffect(() => {
    nextRef.current = goNext;
  }, [goNext]);
  useEffect(() => {
    elapsedRef.current = 0;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      if (!pausedRef.current && !holdRef.current && document.visibilityState === "visible") elapsedRef.current += dt;
      const p = Math.min(1, elapsedRef.current / STORY_MS);
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      if (p >= 1) {
        nextRef.current();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pos.person, cardIdx]);

  // 鍵盤、鎖住背景捲動
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, goNext, goPrev]);

  // 點左右、按住暫停、往下滑關閉
  const gesture = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const setDrag = (dy: number) => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transform = dy > 0 ? `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 2000})` : "";
    el.style.opacity = dy > 0 ? String(1 - Math.min(dy, 400) / 800) : "";
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    gesture.current = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    holdRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    setDrag(Math.max(0, e.clientY - g.y));
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    holdRef.current = false;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (e.type === "pointerup" && dy > CLOSE_DRAG_PX && Math.abs(dy) > Math.abs(dx)) {
      onClose();
      return;
    }
    setDrag(0);
    if (e.type !== "pointerup" || Date.now() - g.t > TAP_MS || Math.hypot(dx, dy) > 12) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 3) goPrev();
    else goNext();
  };

  if (typeof document === "undefined") return null;

  const name = friend?.profile?.displayName ?? "夥伴";
  const time =
    card.type === "post" ? formatRelative(card.post.createdAt) : card.type === "live" && friend?.session ? `${formatRelative(friend.session.startTime)}出發` : "";

  return createPortal(
    <div className="fixed inset-0 z-[45] bg-ink-900" role="dialog" aria-modal="true" aria-label={`${name}的動態`}>
      <div ref={sheetRef} className="friends-viewer-in relative mx-auto flex h-dvh w-full max-w-md flex-col text-white">
        {/* 進度條 */}
        <div className="flex gap-1 px-3 pt-[max(env(safe-area-inset-top),10px)]" aria-hidden>
          {cards.map((_, i) => (
            <span key={`${pos.person}:${cardIdx}:${i}`} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                ref={i === cardIdx ? barRef : undefined}
                className="block h-full origin-left rounded-full bg-white"
                style={{ transform: `scaleX(${i < cardIdx ? 1 : 0})` }}
              />
            </span>
          ))}
        </div>

        {/* 誰、多久前 */}
        <div className="flex items-center gap-2.5 px-3 pt-3">
          <ProfileAvatar profile={friend?.profile} size="md" className="ring-2 ring-white/70 rounded-full" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[15px] font-semibold">{name}</p>
            {time && <p className="text-[12px] text-white/70">{time}</p>}
          </div>
          {friend && <PokeButton friend={friend} />}
          {friend && (
            <button
              type="button"
              onClick={() => setSafety(true)}
              aria-label="更多"
              className="friends-press flex h-11 w-9 items-center justify-center rounded-full text-white/85 hover:bg-white/10"
            >
              <Ellipsis size={22} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="friends-press flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <X size={24} />
          </button>
        </div>

        {/* 舞台：點左上一張、點右下一張、按住暫停、往下滑關閉 */}
        <div
          className="relative flex min-h-0 flex-1 touch-none flex-col justify-center px-3 select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
        >
          {card.type === "post" && <PostStory key={card.post.id} post={card.post} />}
          {card.type === "live" && friend?.session && <LiveStory friend={friend} />}
          {card.type === "empty" && <EmptyStory name={name} />}
        </div>

        {/* 底部：回應／回覆，或幫他加油 */}
        <div className="px-3 pt-2 pb-[max(env(safe-area-inset-bottom),14px)]">
          {card.type === "post" ? (
            <ReplyTray key={card.post.id} post={card.post} name={name} onFocusChange={setFocused} />
          ) : (
            friend && <NudgeButton friend={friend} />
          )}
        </div>
      </div>
      {friend && (
        <SafetySheet
          open={safety}
          onClose={() => setSafety(false)}
          onDone={onClose}
          userId={friend.userId}
          name={name}
          target={card.type === "post" ? { kind: "post", id: card.post.id, roomId: card.post.roomId } : undefined}
        />
      )}
    </div>,
    document.body,
  );
}

/* ───────── 卡片 ───────── */

function PostStory({ post }: { post: FeedPost }) {
  const { state } = usePrototype();
  const url = usePhotoUrl(post.photo);
  const startUrl = usePhotoUrl(post.startPhoto);
  const room = getRoom(state, post.roomId);
  // 點角落的出發照：大小互換（出發 ↔ 抵達），輕輕「喀」一下
  const [swapped, setSwapped] = useState(false);
  const big = swapped && startUrl ? startUrl : url;
  const small = swapped ? url : startUrl;
  const swap = () => {
    haptics.selection();
    setSwapped((v) => !v);
  };
  // 不要讓舞台的「點左右換下一張」吃掉這一下
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-ink-700">
        {big && <img src={big} alt={swapped ? "出發照" : post.caption || "照片"} className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
        <PhotoFrame frame={frameOf(state.profiles.find((p) => p.id === post.userId))} date={formatDateShort(post.date)} />
        {post.startPhoto && (
          <div
            role="button"
            tabIndex={0}
            aria-label={swapped ? "看抵達照" : "看出發照"}
            onPointerDown={stop}
            onPointerUp={stop}
            onClick={swap}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                swap();
              }
            }}
            className="friends-press absolute top-3 left-3 h-[84px] w-[84px] -rotate-3 cursor-pointer overflow-hidden rounded-[18px] bg-ink-700 shadow-float ring-[3px] ring-white"
          >
            {small && <img src={small} alt={swapped ? "抵達照" : "出發照"} className="h-full w-full object-cover" draggable={false} />}
            <span className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[11px] font-bold text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.5)]">
              {swapped ? "抵達" : "出發"}
            </span>
          </div>
        )}
        {post.minutes != null && (
          <span className="tabular absolute top-3 right-3 rounded-full bg-ink-900/50 px-3 py-1 text-[13px] font-semibold backdrop-blur-md">
            ⏱ {formatMinutes(post.minutes)}
          </span>
        )}
        {post.caption && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center px-5">
            <span className="max-w-full rounded-full bg-ink-900/50 px-4 py-2 text-center text-[16px] font-medium break-words backdrop-blur-md">
              {post.caption}
            </span>
          </div>
        )}
      </div>
      <Chip room={room?.name} task={post.task?.title} />
      {post.startCaption && <p className="-mt-1 text-center text-[13px] text-white/70">出發時說：「{post.startCaption}」</p>}
    </div>
  );
}

function Chip({ room, task }: { room?: string; task?: string }) {
  if (!room && !task) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-white/12 px-3 py-1 text-[13px] text-white/90">
      <span aria-hidden>📍</span>
      {[room, task].filter(Boolean).join(" · ")}
    </span>
  );
}

function LiveStory({ friend }: { friend: Friend }) {
  const { state } = usePrototype();
  const session = friend.session!;
  const running = session.status === "running";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const startUrl = usePhotoUrl(session.startPhoto ?? null);
  const room = getRoom(state, session.roomId);
  const task = friend.sessionTask?.title ?? "任務";

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-snap">
        {startUrl ? (
          <img src={startUrl} alt="出發照" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[96px]" aria-hidden>
            ⏱️
          </span>
        )}
        <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-coral-400 px-3 py-1 text-[12px] font-bold tracking-wide">
          <span className={cn("h-1.5 w-1.5 rounded-full bg-white", running && "friends-blink")} aria-hidden />
          {running ? "LIVE 計時中" : "暫停中"}
        </span>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-ink-900/70 to-transparent px-5 pt-20 pb-5 text-center">
          <p className="friends-shadow-text text-[15px] font-medium">
            正在 ⏱ <span className="tabular text-[30px] font-bold tracking-tight">{formatElapsed(sessionElapsedSeconds(session, new Date(now)))}</span>
          </p>
          <p className="friends-shadow-text mt-0.5 max-w-full truncate text-[15px] font-semibold">{task}</p>
          {session.startNote && <p className="friends-shadow-text mt-1 text-[13px] text-white/85">「{session.startNote}」</p>}
        </div>
      </div>
      <Chip room={room?.name} task={task} />
    </div>
  );
}

function EmptyStory({ name }: { name: string }) {
  return (
    <div className="flex aspect-square w-full flex-col items-center justify-center rounded-[28px] bg-white/8 px-8 text-center">
      <span className="text-[56px] leading-none" aria-hidden>
        🌙
      </span>
      <p className="mt-4 text-[17px] font-semibold">{name}最近 48 小時還沒拍照</p>
      <p className="mt-1 text-[13px] text-white/70">幫他加個油，說不定等等就出發了</p>
    </div>
  );
}

/* ───────── 底部 ───────── */

function ReplyTray({ post, name, onFocusChange }: { post: FeedPost; name: string; onFocusChange: (v: boolean) => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const mine = reactionsOf(state, post.kind, post.id).find((r) => r.mine)?.emoji ?? null;
  const [text, setText] = useState("");
  const [popped, setPopped] = useState<{ emoji: string; n: number } | null>(null);

  const react = (emoji: string) => {
    const r = actions.react(post.roomId, post.kind, post.id, emoji);
    if (!r.ok) return toast(r.error, "error");
    haptics.light();
    setPopped((p) => ({ emoji, n: (p?.n ?? 0) + 1 }));
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    const r = actions.addComment(post.roomId, post.kind, post.id, body);
    if (!r.ok) return toast(r.error, "error");
    setText("");
    toast(`回覆給${name}了 💬`, "success");
  };

  return (
    <div className="space-y-2.5">
      <div className="flex justify-between gap-1 px-2" role="group" aria-label="表情回應">
        {REACTIONS.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => react(e)}
            aria-pressed={mine === e}
            aria-label={`回應 ${e}`}
            className={cn(
              "friends-press flex h-12 w-12 items-center justify-center rounded-full text-[26px]",
              mine === e ? "bg-white/25 ring-2 ring-white/80" : "hover:bg-white/10",
            )}
          >
            <span key={popped?.emoji === e ? popped.n : 0} className={cn(popped?.emoji === e && "friends-pop", "inline-block")}>
              {e}
            </span>
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 200))}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          placeholder={`回覆${name}…`}
          aria-label={`回覆${name}`}
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-full border border-white/40 bg-transparent px-4 text-[16px] text-white placeholder:text-white/60 outline-none focus:border-white"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="送出回覆"
          className="friends-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-900 disabled:opacity-40"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}

/** 標頭的「敲一下」：每個人都有，可以一直敲（對方的設定可能會擋，擋下來會說原因） */
function PokeButton({ friend }: { friend: Friend }) {
  const poke = usePoke();
  const [n, setN] = useState(0);
  const name = friend.profile?.displayName ?? "夥伴";
  return (
    <button
      type="button"
      onClick={() => {
        if (poke(friend)) setN((x) => x + 1);
      }}
      aria-label={`敲${name}一下`}
      className="friends-press relative flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-bold text-ink-900 shadow-float"
    >
      <span key={n} aria-hidden className={cn("inline-block text-[18px]", n > 0 && "friends-wave")}>
        👋
      </span>
      敲一下
      {n > 0 && (
        <span key={`f${n}`} aria-hidden className="friends-float-up pointer-events-none absolute -top-1 right-2 text-[18px]">
          👋
        </span>
      )}
    </button>
  );
}

function NudgeButton({ friend }: { friend: Friend }) {
  const poke = usePoke();
  const [sent, setSent] = useState(0);

  return (
    <button
      type="button"
      onClick={() => {
        if (poke(friend, NUDGE_TEXT)) setSent((x) => x + 1);
      }}
      className="friends-press flex h-14 w-full items-center justify-center gap-2 rounded-full bg-white text-[17px] font-bold text-ink-900"
    >
      <span key={sent} aria-hidden className={cn("inline-block text-[22px]", sent > 0 && "friends-wave")}>
        🙌
      </span>
      {sent ? "再幫他加油一次" : "幫他加油"}
    </button>
  );
}
