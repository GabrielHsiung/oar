"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { ChevronDown, ChevronUp, ImageIcon, MessageCircle, SmilePlus } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CommentSheet } from "@/components/social/CommentThread";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { usePhotoUrl } from "@/lib/photos";
import { commentsOf, getProfile, reactionsOf, snapFeed, type FeedPost } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { HeartBurst } from "./PostCard";
import { PostSheet, type PostRef } from "./PostSheet";
import { QUICK_EMOJIS } from "./ReactionBar";
import { EmptyFeed } from "./SnapFeed";
import { haptics } from "@/lib/haptics";
import { PhotoFrame } from "@/components/frames/PhotoFrame";
import { frameOf, getFrame } from "@/lib/frames";

/** 一開始顯示幾張；「看更多」每次再多幾張 */
const FIRST = 6;
const STEP = 6;
/** 兩下之間多久算「雙擊」 */
const DOUBLE_MS = 280;
const HEART = "❤️";

function Img({ refValue, alt }: { refValue: string; alt: string }) {
  const url = usePhotoUrl(refValue);
  return url ? (
    <img src={url} alt={alt} draggable={false} loading="lazy" className="h-full w-full object-cover select-none" />
  ) : (
    <span className="flex h-full w-full items-center justify-center bg-sand-200 text-ink-300">
      <ImageIcon size={22} aria-hidden />
    </span>
  );
}

interface TileProps {
  post: FeedPost;
  /** 這格在右欄：表情面板往左對齊，不會超出畫面 */
  right: boolean;
  onOpen: (p: PostRef) => void;
  onReply: (p: FeedPost) => void;
}

/**
 * 一格：方形照片（左上小頭像、右上出發照、左下時間）＋一行字幕＋直接可按的互動列。
 * - 點照片 → 底部面板放大（PostCard）；點兩下 → ❤️（愛心爆開，只加不收回）
 * - ❤️ 鈕：點一下回應／收回；表情鈕：其他表情；💬：直接開留言
 */
const SnapTile = memo(function SnapTile({ post, right, onOpen, onReply }: TileProps) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const author = getProfile(state, post.userId);
  const mine = post.userId === state.currentUserId;
  const name = mine ? "我" : (author?.displayName ?? "成員");
  const reactions = reactionsOf(state, post.kind, post.id);
  const myEmoji = reactions.find((r) => r.mine)?.emoji ?? null;
  const hearts = reactions.find((r) => r.emoji === HEART)?.count ?? 0;
  const others = reactions.filter((r) => r.emoji !== HEART);
  const othersTotal = others.reduce((n, r) => n + r.count, 0);
  const replies = commentsOf(state, post.kind, post.id).length;
  const caption = post.caption.trim() || post.task?.title || "";
  const frame = frameOf(author);

  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [picker, setPicker] = useState(false);
  const tapTimer = useRef<number | null>(null);
  const photoRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
  }, []);

  // 點表情面板外面就收起來
  useEffect(() => {
    if (!picker) return;
    const onDown = (e: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPicker(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [picker]);

  const react = (emoji: string) => {
    const r = actions.react(post.roomId, post.kind, post.id, emoji);
    if (!r.ok) toast(r.error, "error");
    else haptics.light();
  };

  const burst = (x: number, y: number) => {
    setBursts((b) => [...b, { id: Date.now() + Math.random(), x, y }]);
    haptics.light();
  };

  const onPhotoClick = (e: React.MouseEvent) => {
    const rect = photoRef.current!.getBoundingClientRect();
    if (tapTimer.current) {
      // 第二下：❤️（已經是 ❤️ 就只放動畫，不收回）
      window.clearTimeout(tapTimer.current);
      tapTimer.current = null;
      const fromPointer = e.detail > 0;
      burst(fromPointer ? e.clientX - rect.left : rect.width / 2, fromPointer ? e.clientY - rect.top : rect.height / 2);
      if (myEmoji !== HEART) react(HEART);
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = null;
      onOpen({ roomId: post.roomId, kind: post.kind, id: post.id });
    }, DOUBLE_MS);
  };

  const heartOn = myEmoji === HEART;
  const toggleHeart = () => {
    if (!heartOn) {
      const rect = photoRef.current!.getBoundingClientRect();
      burst(rect.width / 2, rect.height / 2);
    }
    react(HEART);
  };

  const customMine = myEmoji && myEmoji !== HEART ? myEmoji : null;

  return (
    <li className="anim-in min-w-0">
      <div className="relative">
        <button
          ref={photoRef}
          type="button"
          onClick={onPhotoClick}
          aria-label={`${name} 的照片${caption ? `：${caption}` : ""}，${formatRelative(post.createdAt)}。點一下放大，點兩下按愛心`}
          className="relative block aspect-square w-full touch-manipulation overflow-hidden rounded-[22px] bg-sand-200 shadow-[var(--shadow-card)] select-none focus-visible:outline-2 focus-visible:outline-sea-500"
          style={{ WebkitTouchCallout: "none" }}
        >
          <Img refValue={post.photo} alt="" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-ink-900/40 to-transparent" aria-hidden />
          <PhotoFrame frame={frame} />
          <span className="absolute top-2 left-2" aria-hidden>
            <ProfileAvatar profile={author} size="sm" className="rounded-full ring-2 ring-white" />
          </span>
          {post.startPhoto && (
            <span className="absolute top-2 right-2 h-9 w-9 overflow-hidden rounded-[10px] shadow-[var(--shadow-float)] ring-2 ring-white" aria-hidden>
              <Img refValue={post.startPhoto} alt="" />
            </span>
          )}
          <span
            className="tabular absolute bottom-1.5 left-2.5 text-[11px] font-semibold text-white/95 drop-shadow"
            style={frame ? { bottom: `calc(${getFrame(frame)?.bottom ?? 0}% + 4px)`, left: "calc(5% + 6px)" } : undefined}
            aria-hidden
          >
            {formatRelative(post.createdAt)}
            {post.minutes != null && ` · ⏱ ${formatMinutes(post.minutes)}`}
          </span>
        </button>
        {bursts.map((b) => (
          <HeartBurst key={b.id} compact x={b.x} y={b.y} onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
        ))}
      </div>

      <p className="mt-1.5 truncate px-1 text-[13px] leading-snug text-ink-700">
        <span className="font-semibold text-ink-900">{name}</span>
        {caption && <span className="text-ink-500"> {caption}</span>}
      </p>

      <div ref={pickerRef} className="relative mt-1 flex items-center gap-1">
        <button
          type="button"
          onClick={toggleHeart}
          aria-pressed={heartOn}
          aria-label={heartOn ? `收回 ❤️（${hearts}）` : `按 ❤️${hearts ? `（${hearts}）` : ""}`}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2 transition-colors active:scale-90",
            heartOn ? "bg-coral-100 text-coral-700" : "bg-white text-ink-700 ring-1 ring-line",
          )}
        >
          <span key={heartOn ? "on" : "off"} className={cn("text-[15px] leading-none", heartOn ? "check-pop" : "opacity-70 grayscale-[0.3]")}>
            {HEART}
          </span>
          {hearts > 0 && <span className="tabular text-[12px] font-semibold">{hearts}</span>}
        </button>

        <button
          type="button"
          onClick={() => setPicker((v) => !v)}
          aria-expanded={picker}
          aria-label={othersTotal ? `其他表情（${others.map((r) => `${r.emoji}${r.count}`).join("、")}），點一下回應` : "用其他表情回應"}
          className={cn(
            "inline-flex h-8 min-w-0 items-center gap-0.5 rounded-full px-2 transition-colors active:scale-90",
            customMine ? "bg-coral-100 text-coral-700" : "bg-white text-ink-500 ring-1 ring-line",
          )}
        >
          {othersTotal > 0 ? (
            <>
              <span className="truncate text-[14px] leading-none">{others.slice(0, 2).map((r) => r.emoji).join("")}</span>
              <span className={cn("tabular text-[12px] font-semibold", !customMine && "text-ink-700")}>{othersTotal}</span>
            </>
          ) : (
            <SmilePlus size={16} aria-hidden />
          )}
        </button>

        <button
          type="button"
          onClick={() => onReply(post)}
          aria-label={replies ? `留言（${replies} 則）` : "留言"}
          className="ml-auto inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-ink-500 active:scale-90"
        >
          <MessageCircle size={17} aria-hidden />
          {replies > 0 && <span className="tabular text-[12px] font-semibold text-ink-700">{replies}</span>}
        </button>

        {picker && (
          <div
            role="group"
            aria-label="選一個表情"
            className={cn(
              "anim-in absolute bottom-full z-20 mb-1.5 flex rounded-full bg-white p-1 shadow-[var(--shadow-float)] ring-1 ring-line/60",
              right ? "right-0" : "left-0",
            )}
          >
            {QUICK_EMOJIS.map((e) => {
              const on = myEmoji === e;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    react(e);
                    setPicker(false);
                  }}
                  aria-pressed={on}
                  aria-label={on ? `收回 ${e}` : `回應 ${e}`}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full text-[19px] leading-none active:scale-75",
                    on && "bg-coral-100",
                  )}
                >
                  {e}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </li>
  );
});

/**
 * 房間首頁「大家的瞬間」：兩欄方格（新到舊），先放 6 張，「看更多」在原地展開。
 * 每格都能直接互動（❤️、其他表情、留言），不用先點進去；點照片才放大成 PostCard。
 * 直的長串留在 /snap（SnapFeed）。
 */
export function SnapGrid({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const posts = useMemo(() => snapFeed(state, roomId), [state, roomId]);
  const [limit, setLimit] = useState(FIRST);
  const [open, setOpen] = useState<PostRef | null>(null);
  const [reply, setReply] = useState<FeedPost | null>(null);
  // 關閉動畫時留言面板維持原本那張
  const [keptReply, setKeptReply] = useState<FeedPost | null>(null);
  if (reply && reply !== keptReply) setKeptReply(reply);
  const shownReply = reply ?? keptReply;
  const close = useCallback(() => setOpen(null), []);
  const onOpen = useCallback((p: PostRef) => setOpen(p), []);
  const onReply = useCallback((p: FeedPost) => setReply(p), []);
  const top = useRef<HTMLElement>(null);

  if (posts.length === 0) return <EmptyFeed />;

  const shown = posts.slice(0, limit);
  const more = posts.length - shown.length;
  const replyAuthor = shownReply ? getProfile(state, shownReply.userId) : null;

  return (
    <section ref={top} aria-label="大家的照片" className="scroll-mt-20">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4">
        {shown.map((p, i) => (
          <SnapTile key={`${p.kind}-${p.id}`} post={p} right={i % 2 === 1} onOpen={onOpen} onReply={onReply} />
        ))}
      </ul>

      {(more > 0 || limit > FIRST) && (
        <div className="mt-3 flex justify-center gap-2">
          {more > 0 && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + STEP)}
              className="press inline-flex h-10 items-center gap-1 rounded-full bg-white px-4 text-[14px] font-semibold text-sea-700 shadow-[var(--shadow-press)]"
            >
              看更多
              <span className="tabular text-ink-500">（還有 {more} 張）</span>
              <ChevronDown size={18} aria-hidden />
            </button>
          )}
          {limit > FIRST && (
            <button
              type="button"
              onClick={() => {
                setLimit(FIRST);
                top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
              className="press inline-flex h-10 items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-ink-500"
            >
              收起
              <ChevronUp size={18} aria-hidden />
            </button>
          )}
        </div>
      )}

      <PostSheet target={open} onClose={close} />
      <CommentSheet
        open={!!reply}
        onClose={() => setReply(null)}
        roomId={shownReply?.roomId ?? roomId}
        kind={shownReply?.kind ?? "record"}
        targetId={shownReply?.id ?? ""}
        header={
          shownReply && (
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-line">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                <Img refValue={shownReply.photo} alt="" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-ink-900">
                  {shownReply.userId === state.currentUserId ? "我" : (replyAuthor?.displayName ?? "成員")}
                </p>
                <p className="line-clamp-2 text-[13px] text-ink-500">{shownReply.caption || shownReply.task?.title || "一張照片"}</p>
              </div>
            </div>
          )
        }
      />
    </section>
  );
}
