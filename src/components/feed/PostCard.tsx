"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { Ellipsis, ImageIcon, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CommentSheet } from "@/components/social/CommentThread";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, formatRelative } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { usePhotoUrl } from "@/lib/photos";
import { getProfile, getRoom, reactionsOf, type FeedPost } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { ReactionBar } from "./ReactionBar";
import { PhotoFrame } from "@/components/frames/PhotoFrame";
import { SafetySheet } from "@/components/safety/SafetySheet";
import { frameOf } from "@/lib/frames";
import { haptics } from "@/lib/haptics";

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 照片（不放大）：載入前是柔和色塊 */
function Img({ refValue, alt, className }: { refValue: string; alt: string; className?: string }) {
  const url = usePhotoUrl(refValue);
  return url ? (
    <img src={url} alt={alt} draggable={false} className={cn("h-full w-full object-cover select-none", className)} />
  ) : (
    <span className={cn("flex h-full w-full items-center justify-center bg-sand-200 text-ink-300", className)}>
      <ImageIcon size={28} aria-hidden />
    </span>
  );
}

/** 雙擊愛心：大愛心彈出＋幾顆小愛心散開（減少動態時只淡入淡出）；compact＝小格子用的小一號 */
export function HeartBurst({ x, y, onDone, compact = false }: { x: number; y: number; onDone: () => void; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const main = el.querySelector<HTMLElement>("[data-main]")!;
    const easing = "cubic-bezier(0.22, 0.8, 0.3, 1)";
    if (reduceMotion()) {
      const a = main.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 700, fill: "forwards" });
      a.onfinish = () => done.current();
      return () => a.cancel();
    }
    const anims = [
      main.animate(
        [
          { transform: "translate(-50%, -50%) scale(0) rotate(-12deg)", opacity: 0 },
          { transform: "translate(-50%, -50%) scale(1.25) rotate(6deg)", opacity: 1, offset: 0.3 },
          { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.55 },
          { transform: "translate(-50%, -90%) scale(0.9)", opacity: 0 },
        ],
        { duration: 900, easing, fill: "forwards" },
      ),
      ...[...el.querySelectorAll<HTMLElement>("[data-p]")].map((p, i, all) => {
        const angle = (i / all.length) * Math.PI * 2 - Math.PI / 2;
        const dist = (70 + (i % 2) * 22) * (compact ? 0.6 : 1);
        return p.animate(
          [
            { transform: "translate(-50%, -50%) scale(0.3)", opacity: 0 },
            { transform: "translate(-50%, -50%) scale(1)", opacity: 1, offset: 0.25 },
            {
              transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.6)`,
              opacity: 0,
            },
          ],
          { duration: 750, delay: 80, easing, fill: "forwards" },
        );
      }),
    ];
    anims[0].onfinish = () => done.current();
    return () => anims.forEach((a) => a.cancel());
  }, [compact]);

  return (
    <div ref={ref} className="pointer-events-none absolute z-10" style={{ left: x, top: y }} aria-hidden>
      {["💖", "✨", "❤️", "✨", "💗", "✨"].map((e, i) => (
        <span key={i} data-p className={cn("absolute top-0 left-0 opacity-0", compact ? "text-[15px]" : "text-[22px]")}>
          {e}
        </span>
      ))}
      <span
        data-main
        className={cn(
          "absolute top-0 left-0 leading-none opacity-0 drop-shadow-lg",
          compact ? "text-[60px]" : "text-[96px]",
        )}
        // 用 transform（不是 Tailwind 的 translate 屬性），動畫的 transform 才會取代它而不是疊加（以前愛心會偏左上）
        style={{ transform: "translate(-50%, -50%)" }}
      >
        ❤️
      </span>
    </div>
  );
}

/** 快門動態的一張貼文：方形大照片、疊在上面的頭像／字幕、出發照小圖、表情回應 */
export function PostCard({ post, showRoom = true }: { post: FeedPost; showRoom?: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const author = getProfile(state, post.userId);
  const room = getRoom(state, post.roomId);
  const mine = post.userId === state.currentUserId;
  const name = author?.displayName ?? "成員";

  const [swapped, setSwapped] = useState(false);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [replyOpen, setReplyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastTap = useRef(0);
  const photoRef = useRef<HTMLDivElement>(null);

  const hasStart = !!post.startPhoto;
  const isSwapped = swapped && hasStart;
  const big = isSwapped ? post.startPhoto! : post.photo;
  const small = isSwapped ? post.photo : post.startPhoto;
  const caption = (isSwapped ? post.startCaption : post.caption).trim();

  // 刪除只走「⋯」→ 確認面板；照片本身不做長按（長按很容易誤觸，大家滑動態時不該一按就跳出刪除）

  const heart = useCallback(
    (x: number, y: number) => {
      setBursts((b) => [...b, { id: Date.now() + Math.random(), x, y }]);
      haptics.light();
      // 已經是 ❤️ 就不要收回（雙擊只會加，不會取消）
      const mineNow = reactionsOf(state, post.kind, post.id).find((r) => r.mine);
      if (mineNow?.emoji === "❤️") return;
      const r = actions.react(post.roomId, post.kind, post.id, "❤️");
      if (!r.ok) toast(r.error, "error");
    },
    [state, actions, post, toast],
  );

  const onPhotoClick = (e: React.MouseEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      const rect = photoRef.current!.getBoundingClientRect();
      const fromPointer = e.detail > 0;
      heart(fromPointer ? e.clientX - rect.left : rect.width / 2, fromPointer ? e.clientY - rect.top : rect.height / 2);
    } else {
      lastTap.current = now;
    }
  };

  const remove = () => {
    const r = post.kind === "record" ? actions.deleteRecord(post.id) : actions.deleteJournal(post.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setMenuOpen(false);
    toast("刪掉了", "success");
  };

  const label = [showRoom ? room?.name : null, post.task?.title].filter(Boolean).join(" · ");

  return (
    <article className="anim-in" aria-label={`${name} 的照片`}>
      <div
        ref={photoRef}
        onClick={onPhotoClick}
        style={{ WebkitTouchCallout: "none" }}
        className="relative aspect-square w-full touch-manipulation overflow-hidden rounded-[32px] bg-sand-200 shadow-card select-none"
      >
        <Img key={big} refValue={big} alt={caption || `${name} 的照片`} className="anim-in" />

        {/* 上方淡淡的暗角，讓白字更好讀 */}
        <span className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink-900/25 to-transparent" aria-hidden />
        <PhotoFrame frame={frameOf(author)} date={formatDateShort(post.date)} />

        {/* 頭像＋名字＋時間 */}
        <div
          className={cn(
            "absolute top-3 left-3 flex items-center gap-2 rounded-full bg-ink-900/30 py-1 pr-3.5 pl-1 text-white backdrop-blur-md",
            hasStart ? "max-w-[60%]" : "max-w-[85%]",
          )}
        >
          <ProfileAvatar profile={author} size="sm" className="ring-2 ring-white/70 rounded-full" />
          <span className="min-w-0 truncate text-[14px] font-semibold">{mine ? "我" : name}</span>
          <span className="tabular shrink-0 text-[12px] text-white/80">{formatRelative(post.createdAt)}</span>
        </div>

        {/* 出發照小圖（點一下大小互換）＋花了多久 */}
        {small && (
          <div className="absolute top-3 right-3 flex w-[28%] flex-col items-end gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                haptics.selection();
                setSwapped((v) => !v);
              }}
              aria-label={isSwapped ? "看抵達照" : "看出發照"}
              className="relative aspect-square w-full rounded-2xl shadow-float ring-[3px] ring-white transition-transform active:scale-90"
            >
              <span className="block h-full w-full overflow-hidden rounded-2xl">
                <Img key={small} refValue={small} alt={isSwapped ? "抵達照" : "出發照"} />
              </span>
              <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-ink-900 shadow-card">
                {isSwapped ? "抵達" : "出發"}
              </span>
            </button>
            {post.minutes != null && (
              <span className="tabular rounded-full bg-ink-900/30 px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap text-white backdrop-blur-md">
                ⏱ {formatMinutes(post.minutes)}
              </span>
            )}
          </div>
        )}

        {/* 字幕泡泡 */}
        {caption && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
            <p className="line-clamp-3 max-w-full rounded-[20px] bg-ink-900/35 px-4 py-2 text-center text-[15px] leading-snug font-medium break-words text-white backdrop-blur-md">
              {caption}
            </p>
          </div>
        )}

        {bursts.map((b) => (
          <HeartBurst key={b.id} x={b.x} y={b.y} onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
        ))}
      </div>

      <div className="mt-3 space-y-3 px-1">
        {/* 「⋯」：自己的＝刪除；別人的＝檢舉／封鎖 */}
        <div className="flex items-center gap-2">
          {label && (
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-full bg-sea-50 px-3 py-1 text-[13px] font-medium text-sea-700">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sea-400" aria-hidden />
              <span className="truncate">{label}</span>
            </span>
          )}
          {!post.startPhoto && post.minutes != null && (
            <span className="tabular shrink-0 text-[13px] text-ink-500">⏱ {formatMinutes(post.minutes)}</span>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="更多"
            className="-my-2 ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-300 active:bg-sand-100"
          >
            <Ellipsis size={20} aria-hidden />
          </button>
        </div>

        <ReactionBar roomId={post.roomId} kind={post.kind} targetId={post.id} onReply={() => setReplyOpen(true)} />
      </div>

      <CommentSheet
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        roomId={post.roomId}
        kind={post.kind}
        targetId={post.id}
        header={
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-line">
            <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
              <Img refValue={post.photo} alt="" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink-900">{name}</p>
              <p className="line-clamp-2 text-[13px] text-ink-500">{post.caption || label || "一張照片"}</p>
            </div>
          </div>
        }
      />

      {!mine && (
        <SafetySheet
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          userId={post.userId}
          name={name}
          target={{ kind: "post", id: post.id, roomId: post.roomId }}
        />
      )}
      {mine && (
        <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="這張照片">
          <div className="flex items-center gap-3 pb-4">
            <span className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl">
              <Img refValue={post.photo} alt="" />
            </span>
            <p className="text-[14px] leading-relaxed text-ink-500">
              {post.kind === "record" ? "刪掉後，這次的紀錄和進度也會一起消失喔。" : "刪掉後就找不回來囉。"}
            </p>
          </div>
          <button
            type="button"
            onClick={remove}
            className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-coral-100 text-[15px] font-semibold text-coral-700"
          >
            <Trash2 size={18} aria-hidden />
            刪除
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="press mt-2 flex h-12 w-full items-center justify-center rounded-2xl text-[15px] font-semibold text-ink-700"
          >
            先不要
          </button>
        </Sheet>
      )}
    </article>
  );
}
