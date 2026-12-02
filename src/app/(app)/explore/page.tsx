"use client";

import { Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmptyArt } from "@/components/art";
import { PublicRoomCard, PublicRoomSkeleton } from "@/components/explore/PublicRoomCard";
import { RoomDetailSheet } from "@/components/explore/RoomDetailSheet";
import { exploreStatus, matchesQuery } from "@/components/explore/meta";
import { usePublicRooms } from "@/components/explore/usePublicRooms";
import { AppBar } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { celebrate } from "@/lib/celebrate";

/** 探索公開房間：搜尋、看詳情、申請加入（房主核可） */
export default function ExplorePage() {
  const { rooms, refresh } = usePublicRooms();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // 深連結：/explore?room=xxx 直接打開那個房間
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("room");
    if (id) {
      setOpenId(id);
      setSheetOpen(true);
    }
  }, []);

  // 申請中 → 已加入：小慶祝（示範模式 4 秒後自動核可也會觸發）
  const prev = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!rooms) return;
    const next = new Map(rooms.map((r) => [r.id, exploreStatus(r)]));
    if (prev.current) {
      for (const r of rooms) {
        const before = prev.current.get(r.id);
        const now = next.get(r.id);
        if (before === "pending" && now === "member") {
          celebrate("small", `已加入「${r.name}」！`);
        } else if (before === "pending" && now === "rejected") {
          toast(`「${r.name}」這次沒有通過你的申請`, "info");
        }
      }
    }
    prev.current = next;
  }, [rooms, toast]);

  const list = rooms?.filter((r) => matchesQuery(r, query)) ?? null;
  const selected = rooms?.find((r) => r.id === openId) ?? null;

  return (
    <Page className="pb-12">
      <AppBar
        backHref="/rooms"
        title="探索房間"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            找到一起前進的夥伴
            <PrototypeBadge />
          </span>
        }
      />

      <div className="relative mt-1">
        <Search size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-300" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜尋房名、說明、使命"
          aria-label="搜尋公開房間"
          enterKeyHint="search"
          className="h-13 w-full rounded-2xl bg-white pr-12 pl-11 text-[16px] text-ink-900 shadow-[var(--shadow-card)] placeholder:text-ink-300 focus:ring-2 focus:ring-sea-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="清除搜尋"
            className="press absolute top-1/2 right-1.5 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-500"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {list === null ? (
        <ul className="mt-4 space-y-4" aria-busy="true" aria-label="載入中">
          <PublicRoomSkeleton />
          <PublicRoomSkeleton />
        </ul>
      ) : list.length === 0 ? (
        <div className="mt-6 flex flex-col items-center text-center">
          <EmptyArt kind="rooms" className="h-40" />
          {query ? (
            <>
              <p className="mt-4 text-[15px] font-semibold text-ink-900">找不到「{query.trim()}」</p>
              <p className="mt-1 text-[13px] text-ink-500">換個關鍵字試試看</p>
              <Button variant="secondary" onClick={() => setQuery("")} className="mt-4 rounded-2xl">
                清除搜尋
              </Button>
            </>
          ) : (
            <>
              <p className="mt-4 text-[15px] font-semibold text-ink-900">還沒有公開的房間</p>
              <p className="mt-1 text-[13px] text-ink-500">自己開一個，設定「公開到探索」，讓大家來找你</p>
              <Button href="/rooms/new" className="mt-4 rounded-2xl">
                <Plus size={18} aria-hidden />
                建立房間
              </Button>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="tabular mt-4 mb-2 px-1 text-[13px] text-ink-500">{query ? `找到 ${list.length} 個房間` : `${list.length} 個公開房間`}</p>
          <ul className="space-y-4">
            {list.map((r, i) => (
              <PublicRoomCard
                key={r.id}
                room={r}
                i={i}
                onOpen={() => {
                  setOpenId(r.id);
                  setSheetOpen(true);
                }}
              />
            ))}
          </ul>
        </>
      )}

      <RoomDetailSheet room={selected} open={sheetOpen && Boolean(selected)} onClose={() => setSheetOpen(false)} onChanged={() => void refresh()} />
    </Page>
  );
}
