"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { ImageIcon, MessageCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { usePhotoUrl } from "@/lib/photos";
import { commentsOf, getProfile, reactionsOf, snapFeed, type FeedPost } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { PostSheet, type PostRef } from "./PostSheet";
import { EmptyFeed } from "./SnapFeed";

const PAGE = 12;

function Img({ refValue }: { refValue: string }) {
  const url = usePhotoUrl(refValue);
  return url ? (
    <img src={url} alt="" draggable={false} loading="lazy" className="anim-in h-full w-full object-cover select-none" />
  ) : (
    <span className="flex h-full w-full items-center justify-center bg-sand-200 text-ink-300">
      <ImageIcon size={26} aria-hidden />
    </span>
  );
}

/** 轉盤裡的一張：照片＋頭像／字幕疊在上面，下面一行表情與留言數；整張點了放大 */
function CarouselCard({ post, onOpen }: { post: FeedPost; onOpen: () => void }) {
  const { state } = usePrototype();
  const author = getProfile(state, post.userId);
  const mine = post.userId === state.currentUserId;
  const name = mine ? "我" : (author?.displayName ?? "成員");
  const reactions = reactionsOf(state, post.kind, post.id);
  const total = reactions.reduce((n, r) => n + r.count, 0);
  const replies = commentsOf(state, post.kind, post.id).length;
  const caption = post.caption.trim();

  return (
    <li className="w-[78%] max-w-[22rem] shrink-0 snap-start">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${name} 的照片${caption ? `：${caption}` : ""}，${formatRelative(post.createdAt)}。點一下放大`}
        className="press block w-full text-left focus-visible:outline-2 focus-visible:outline-sea-500 rounded-[28px]"
      >
        <span className="relative block aspect-square w-full overflow-hidden rounded-[28px] bg-sand-200 shadow-[var(--shadow-card)]">
          <Img refValue={post.photo} />
          <span className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-ink-900/25 to-transparent" aria-hidden />
          <span className="absolute top-2.5 left-2.5 flex max-w-[80%] items-center gap-1.5 rounded-full bg-ink-900/30 py-1 pr-3 pl-1 text-white backdrop-blur-md">
            <ProfileAvatar profile={author} size="sm" className="rounded-full ring-2 ring-white/70" />
            <span className="min-w-0 truncate text-[13px] font-semibold">{name}</span>
            <span className="tabular shrink-0 text-[11px] text-white/80">{formatRelative(post.createdAt)}</span>
          </span>
          {post.startPhoto && (
            <span className="absolute top-2.5 right-2.5 h-14 w-14 overflow-hidden rounded-xl shadow-[var(--shadow-float)] ring-[3px] ring-white" aria-hidden>
              <Img refValue={post.startPhoto} />
            </span>
          )}
          {caption && (
            <span className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
              <span className="line-clamp-2 max-w-full rounded-[18px] bg-ink-900/35 px-3.5 py-1.5 text-center text-[14px] leading-snug font-medium break-words text-white backdrop-blur-md">
                {caption}
              </span>
            </span>
          )}
        </span>
        <span className="mt-2 flex h-7 items-center gap-2 px-1.5 text-[13px] text-ink-500">
          {post.task?.title && <span className="min-w-0 truncate font-medium text-sea-700">{post.task.title}</span>}
          {post.minutes != null && <span className="tabular shrink-0">⏱ {formatMinutes(post.minutes)}</span>}
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {total > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white px-2 py-0.5 shadow-[var(--shadow-press)]">
                <span className="text-[13px] leading-none" aria-hidden>
                  {reactions.slice(0, 3).map((r) => r.emoji).join("")}
                </span>
                <span className="tabular font-semibold text-ink-700">{total}</span>
              </span>
            )}
            {replies > 0 && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-ink-700">
                <MessageCircle size={15} aria-hidden />
                <span className="tabular">{replies}</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * 房間首頁「大家的瞬間」：左右滑的照片轉盤（每張約 78% 寬，露出下一張的邊）。
 * 點一張 → 底部面板放大（PostCard：表情、回覆、刪除）。直的長串留在 /snap（SnapFeed）。
 */
export function SnapCarousel({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const posts = useMemo(() => snapFeed(state, roomId), [state, roomId]);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<PostRef | null>(null);
  const scroller = useRef<HTMLUListElement>(null);
  const sentinel = useRef<HTMLLIElement>(null);
  const hasMore = posts.length > limit;
  const close = useCallback(() => setOpen(null), []);

  // 滑到右邊快到底：再多放幾張
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setLimit((l) => l + PAGE);
      },
      { root: scroller.current, rootMargin: "0px 600px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, limit]);

  if (posts.length === 0) return <EmptyFeed />;

  return (
    <section aria-label="大家的照片（左右滑）">
      <ul
        ref={scroller}
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {posts.slice(0, limit).map((p) => (
          <CarouselCard key={`${p.kind}-${p.id}`} post={p} onOpen={() => setOpen({ roomId: p.roomId, kind: p.kind, id: p.id })} />
        ))}
        {hasMore && <li ref={sentinel} className="w-px shrink-0" aria-hidden />}
        {/* 讓最後一張也能貼齊左邊 */}
        <li className={cn("shrink-0", posts.length > 1 ? "w-[14%]" : "w-0")} aria-hidden />
      </ul>
      <PostSheet target={open} onClose={close} />
    </section>
  );
}
