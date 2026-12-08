"use client";

import { Mascot } from "@/components/brand/Mascot";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { getMyRooms, snapFeed } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { PostCard } from "./PostCard";

const PAGE = 20;

/** 沒有照片時：一台小相機和幾顆閃光 */
export function EmptyFeed() {
  return (
    <div className="anim-in flex flex-col items-center px-6 py-12 text-center">
      <div className="relative mb-4 h-28 w-28">
        <span className="absolute inset-0 rounded-full bg-sun-100" aria-hidden />
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <Mascot mood="wave" size={100} />
        </span>
        <span className="float absolute -top-1 right-0 text-[22px]" style={{ ["--float-delay" as string]: "-1.5s" }} aria-hidden>
          ✨
        </span>
        <span className="float absolute bottom-1 -left-2 text-[20px]" style={{ ["--float-delay" as string]: "-3s" }} aria-hidden>
          🌱
        </span>
      </div>
      <p className="text-[16px] font-semibold text-ink-700">還沒有人分享，拍第一張吧！</p>
    </div>
  );
}

/** 快門動態：像 Locket 的方形照片串。roomId 不給＝我所有房間（上方有房間篩選） */
export function SnapFeed({ roomId }: { roomId?: string }) {
  const { state } = usePrototype();
  const rooms = useMemo(() => (roomId ? [] : getMyRooms(state)), [state, roomId]);
  const [filter, setFilter] = useState<string | null>(null);
  const active = roomId ?? (filter && rooms.some((r) => r.id === filter) ? filter : undefined);
  const posts = useMemo(() => snapFeed(state, active), [state, active]);
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = posts.length > limit;

  // 滑到底附近自動多載 20 張
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setLimit((l) => l + PAGE);
    }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, limit]);

  const pick = (id: string | null) => {
    setFilter(id);
    setLimit(PAGE);
  };

  return (
    <section aria-label="大家的照片">
      {!roomId && rooms.length > 1 && (
        <div
          role="tablist"
          aria-label="看哪個房間"
          className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {[{ id: null as string | null, name: "全部" }, ...rooms.map((r) => ({ id: r.id as string | null, name: r.name }))].map((c) => {
            const on = (active ?? null) === c.id;
            return (
              <button
                key={c.id ?? "all"}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => pick(c.id)}
                className={cn(
                  "h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold whitespace-nowrap transition-[background-color,color,scale] active:scale-95",
                  on ? "bg-ink-900 text-white" : "bg-white text-ink-700 ring-1 ring-line",
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {posts.length === 0 ? (
        <EmptyFeed />
      ) : (
        <div className="space-y-9">
          {posts.slice(0, limit).map((p) => (
            <PostCard key={`${p.kind}-${p.id}`} post={p} showRoom={!active} />
          ))}
        </div>
      )}

      {hasMore && (
        <div ref={sentinel} className="flex justify-center pt-8">
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE)}
            className="h-10 rounded-full bg-white px-5 text-[14px] font-semibold text-ink-700 ring-1 ring-line active:scale-95"
          >
            看更多
          </button>
        </div>
      )}
      {!hasMore && posts.length > 3 && <p className="pt-10 pb-4 text-center text-[13px] text-ink-300">都看完了 🌊</p>}
    </section>
  );
}
